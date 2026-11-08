/**
 * M3 scripted opponent: a fixed script, not the M5 utility AI.
 *
 * It plays through the same commands as a human and reads only what its
 * own side may know: its own entities, enemy entities in its sight, and the
 * public map (start positions). It keeps no hidden memory between thinks,
 * so it needs no saved state.
 *
 * Script: citizens and a build order, research in a fixed preference order,
 * age up when allowed, then soldiers. After `warAtTick` it declares war on
 * its enemies and sends attack waves at the nearest known enemy city
 * (falling back to the nearest enemy start position). Idle soldiers defend
 * own cities against visible intruders. `createOpponents` sets up a match:
 * every opponent against every other side, with staggered declarations.
 */
import { AGES, BUILDING_KINDS, RESOURCES, STABILITY, TECHS, UNIT_KINDS } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, FX_ONE, ORDER_IDLE, atWar, checkPoliceUpgrade, stationOf, buildingKindIndex, buildingPrice, canAfford, capitalSlot, checkAdvance, checkPlacement, checkTrain,
  citySlots, countBuildings, handleOf, idleCitizens, isCitizen, isCityCentre, isVisible, agePrice, passable, popCap, popUsed, queueLength, techStatus, unitPrice, TASK_GATHER, assignedWorkers, isAlive, slotOf, stockOf,
  type World,
} from '@truce-or-war/sim';

export interface ScriptedOptions {
  /** Sides this opponent will go to war with. */
  readonly enemies: readonly number[];
  /** Tick from which it declares war and attacks. */
  readonly warAtTick: number;
  /** Ticks between attack waves. */
  readonly waveEveryTicks: number;
  /** Idle soldiers needed to launch a wave. */
  readonly waveMin: number;
  /** Ticks between thinks. */
  readonly thinkEveryTicks: number;
}

export const DEFAULT_SCRIPTED: ScriptedOptions = {
  enemies: [0],
  warAtTick: 20 * 60 * 10,
  waveEveryTicks: 20 * 60 * 3,
  waveMin: 10,
  thinkEveryTicks: 20,
};

/** Delay between one opponent's war declaration and the next one's. */
export const WAR_STAGGER_TICKS = 20 * 60 * 4;

/**
 * The match's opponents: each one is at odds with every other side (not
 * three against the player), and they go to war one after another, in the
 * given order, `WAR_STAGGER_TICKS` apart from `options.warAtTick`.
 */
export function createOpponents(sides: readonly number[], playerCount: number, options: ScriptedOptions = DEFAULT_SCRIPTED): ScriptedOpponent[] {
  return sides.map(
    (p, k) =>
      new ScriptedOpponent(p, {
        ...options,
        warAtTick: options.warAtTick + k * WAR_STAGGER_TICKS,
        enemies: Array.from({ length: playerCount }, (_, q) => q).filter((q) => q !== p),
      }),
  );
}

const B = (id: string): number => buildingKindIndex(id);
const U = (id: string): number => UNIT_KINDS.findIndex((k) => k.id === id);
const CITIZEN = U('citizen');
const CULTURE = RESOURCES.indexOf('culture');

/** Build order: [building id, how many in total]. Earlier entries come first. */
const BUILD_ORDER: readonly (readonly [string, number])[] = [
  ['farm', 2], ['woodcutter_camp', 1], ['farm', 3], ['woodcutter_camp', 2], ['farm', 4], ['farm', 5], ['farm', 6],
  ['library', 1], ['market', 1], ['mine', 1], ['woodcutter_camp', 3], ['university', 1], ['culture_center', 1], ['police_station', 1], ['barracks', 1], ['city_center', 2],
  ['mine', 2], ['stable', 1], ['mine', 3], ['tower', 1], ['barracks', 2], ['stable', 2],
];

/** Target share of gathering citizens per resource index (food, timber, metal, knowledge, wealth, culture), per mille: Ancient, then later ages. */
const LABOR_SHARE_MILLI: readonly (readonly number[])[] = [
  [450, 350, 100, 100, 0, 0],
  [340, 240, 140, 180, 0, 100],
];
/** A stock below this, with another above REBALANCE_HIGH, moves one worker across. */
const REBALANCE_LOW = 100;
const REBALANCE_HIGH = 700;

/** A construction site with no progress for this long is demolished (ticks). */
const SITE_TIMEOUT = 20 * 60;

/** Constructions the script keeps open at once. */
const MAX_OPEN_SITES = 2;

/** Builders sent per building (default 2). */
const BUILDERS: Readonly<Record<string, number>> = { city_center: 4 };

/** Research preference: economy and limits first, then military. */
const TECH_ORDER: readonly string[] = [
  'census', 'irrigation', 'lumber_trade', 'drill', 'writing', 'land_survey', 'bowcraft', 'oral_tradition',
  'provinces', 'coinage', 'mathematics', 'horse_breeding', 'festivals',
  'tempered_steel', 'guilds', 'charters', 'engineering', 'theatre',
  'civil_service', 'powder_drill', 'banking', 'printing', 'humanism',
].filter((id) => TECHS.some((t) => t.id === id));

/** Soldiers to train, best first, per building kind. */
const ARMY: Readonly<Record<string, readonly string[]>> = {
  barracks: ['musketeer', 'swordsman', 'spearman', 'archer'],
  stable: ['heavy_cavalry', 'light_cavalry'],
};

/** Citizens wanted: a share of the population cap (per mille), at least a floor, at most a ceiling. */
const CITIZEN_SHARE_MILLI = 700;
const MIN_CITIZENS = 24;
const MAX_CITIZENS = 48;

export class ScriptedOpponent {
  private lastWave = -1;
  private declared = false;
  /** Citizens given an order during the current think. */
  private readonly used = new Set<number>();
  /** Tick each zero-progress construction site was first seen, by site handle. */
  private readonly siteSeen = new Map<number, number>();

  constructor(
    readonly player: number,
    readonly options: ScriptedOptions = DEFAULT_SCRIPTED,
  ) {}

  /** Commands for this tick (empty on most ticks). The caller submits them. */
  think(w: World): Command[] {
    if ((w.tick + this.player * 5) % this.options.thinkEveryTicks !== 0) return [];
    const out: Command[] = [];
    this.used.clear();
    // The script assigns its own citizens.
    if (w.sides.smartCitizens[this.player] === 1) out.push({ kind: 'setSmartCitizens', units: [], enabled: false });
    const capital = capitalSlot(w, this.player);
    const cities = citySlots(w, this.player);
    if (cities.length === 0) return this.army(w, out);
    // Entering the next age comes first: once the techs are there, save for its price.
    const advance = checkAdvance(w, this.player);
    if (advance === 'ok') out.push({ kind: 'advanceAge', units: [] });
    const saving = advance === 'age.cannotAfford';
    this.economy(w, capital >= 0 ? capital : cities[0]!, out, saving);
    this.labor(w, out, this.used, saving);
    this.police(w, out);
    if (!saving) this.research(w, out);
    // While saving, soldiers only if the age price stays covered.
    this.military(w, out, saving ? agePrice(w.sides.age[this.player]! + 1) : null);
    return this.army(w, out);
  }

  private economy(w: World, home: number, out: Command[], saving: boolean): void {
    const p = this.player;
    const homeHandle = handleOf(w.entities, home);
    let citizens = 0;
    for (let s = 0; s < w.entities.highWater; s++) if (isCitizen(w, s) && w.cols.owner[s] === p) citizens++;
    const cap = popCap(w, p);
    const want = Math.min(MAX_CITIZENS, cap, Math.max(MIN_CITIZENS, Math.floor((cap * CITIZEN_SHARE_MILLI) / 1000)));
    if (citizens < want && queueLength(w, home) < 2 && checkTrain(w, p, homeHandle, CITIZEN) === 'ok') {
      out.push({ kind: 'train', units: [], building: homeHandle, unit: CITIZEN, count: 1 });
    }
    if (this.tendSites(w, out)) return;
    if (saving || this.openSites(w) >= MAX_OPEN_SITES) return;
    for (const [id, n] of BUILD_ORDER) {
      const kind = B(id);
      const have = id === 'city_center' ? citySlots(w, p).length : countBuildings(w, p, kind);
      if (have >= n) continue;
      // Save up for the next step rather than skipping to cheaper ones.
      if (!canAfford(w.sides, p, buildingPrice(w, p, kind))) return;
      // Builders of a worker building stay on to work there, so send a crew.
      const builders = this.builders(w, BUILDERS[id] ?? 2);
      if (builders.length === 0) return;
      const spot = this.findSpot(w, home, kind);
      if (!spot) continue;
      out.push({ kind: 'build', building: kind, tileX: spot[0], tileY: spot[1], units: builders });
      return;
    }
  }

  /** Own finished worker buildings with a free slot, per resource index. */
  private freeSlots(w: World): Map<number, number[]> {
    const c = w.cols;
    const out = new Map<number, number[]>();
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || c.owner[s] !== this.player) continue;
      const slots = BUILDING_KINDS[c.kind[s]!]!.workers;
      if (!slots) continue;
      const h = handleOf(w.entities, s);
      const free = slots.max - assignedWorkers(w, h);
      if (free <= 0) continue;
      const r = RESOURCES.indexOf(slots.resource);
      const list = out.get(r) ?? [];
      for (let i = 0; i < free; i++) list.push(h);
      out.set(r, list);
    }
    return out;
  }

  /** Gathering citizens per resource index, as handles. */
  private gatherers(w: World): Map<number, number[]> {
    const c = w.cols;
    const out = new Map<number, number[]>();
    for (let s = 0; s < w.entities.highWater; s++) {
      if (!isCitizen(w, s) || c.owner[s] !== this.player || c.task[s] !== TASK_GATHER || !isAlive(w.entities, c.taskTarget[s]!)) continue;
      const res = BUILDING_KINDS[c.kind[slotOf(c.taskTarget[s]!)]!]?.workers?.resource;
      if (!res) continue;
      const r = RESOURCES.indexOf(res);
      const list = out.get(r) ?? [];
      list.push(handleOf(w.entities, s));
      out.set(r, list);
    }
    return out;
  }

  /**
   * Sends idle citizens to the resource furthest below its target share
   * of workers. When one stock is far above another, moves one worker.
   */
  private labor(w: World, out: Command[], used: Set<number>, saving: boolean): void {
    const p = this.player;
    const free = this.freeSlots(w);
    const gath = this.gatherers(w);
    const idle = idleCitizens(w, p).filter((h) => !used.has(h));
    let total = 0;
    for (const list of gath.values()) total += list.length;
    for (const h of idle) {
      let best = -1;
      let bestGap = 0;
      for (const [r, list] of free) {
        if (list.length === 0) continue;
        const have = gath.get(r)?.length ?? 0;
        const shares = LABOR_SHARE_MILLI[Math.min(w.sides.age[p]!, LABOR_SHARE_MILLI.length - 1)]!;
        const gap = (shares[r] ?? 0) * (total + 1) - have * 1000;
        if (best < 0 || gap > bestGap) {
          best = r;
          bestGap = gap;
        }
      }
      if (best < 0) return;
      out.push({ kind: 'work', units: [h], target: free.get(best)!.shift()! });
      gath.set(best, [...(gath.get(best) ?? []), h]);
      total++;
      used.add(h);
    }
    // Extreme imbalance: one worker from the richest stock to the poorest one with room.
    // While saving for an age, only what its price still lacks counts as poor. Culture is
    // not spent on prices, so it never pulls workers away on its own.
    const price = saving ? agePrice(w.sides.age[p]! + 1) : null;
    let low = -1;
    for (const [r, list] of free) {
      if (list.length === 0 || r === CULTURE || (price && stockOf(w.sides, p, r) >= price[r]!)) continue;
      if (low < 0 || stockOf(w.sides, p, r) < stockOf(w.sides, p, low)) low = r;
    }
    if (low < 0 || (!price && stockOf(w.sides, p, low) > REBALANCE_LOW)) return;
    for (const [r, list] of gath) {
      if (r === low || list.length < 3 || stockOf(w.sides, p, r) < REBALANCE_HIGH) continue;
      const h = list.find((x) => !used.has(x));
      if (h === undefined) continue;
      out.push({ kind: 'work', units: [h], target: free.get(low)![0]! });
      used.add(h);
      return;
    }
  }

  /** Builders: idle citizens first, else gatherers of the richest resource (never other builders). */
  private builders(w: World, n: number): number[] {
    const out = idleCitizens(w, this.player).filter((h) => !this.used.has(h)).slice(0, n);
    if (out.length === 0) {
      const gath = [...this.gatherers(w)].sort((a, b) => stockOf(w.sides, this.player, b[0]) - stockOf(w.sides, this.player, a[0]) || a[0] - b[0]);
      for (const [, list] of gath) {
        for (const h of list) if (out.length < n && !this.used.has(h)) out.push(h);
        if (out.length >= n) break;
      }
    }
    for (const h of out) this.used.add(h);
    return out;
  }

  /**
   * Construction sites: sends builders back to one nobody works on, and
   * demolishes (refunded) one that has made no progress for SITE_TIMEOUT
   * ticks, since its builders cannot reach it. Returns true when it issued
   * a command.
   */
  private tendSites(w: World, out: Command[]): boolean {
    const c = w.cols;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== C_BUILDING || c.owner[s] !== this.player) continue;
      const h = handleOf(w.entities, s);
      if (c.progress[s]! > 0) {
        this.siteSeen.delete(h);
      } else {
        const seen = this.siteSeen.get(h) ?? w.tick;
        this.siteSeen.set(h, seen);
        if (w.tick - seen >= SITE_TIMEOUT) {
          out.push({ kind: 'demolish', units: [], target: h });
          this.siteSeen.delete(h);
          return true;
        }
      }
      let builders = 0;
      for (let u = 0; u < w.entities.highWater; u++) if (isCitizen(w, u) && c.taskTarget[u] === h) builders++;
      if (builders > 0) continue;
      const crew = this.builders(w, 2);
      if (crew.length === 0) return false;
      out.push({ kind: 'work', units: crew, target: h });
      return true;
    }
    return false;
  }

  /** Own buildings still under construction. */
  private openSites(w: World): number {
    const c = w.cols;
    let n = 0;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && (c.mask[s]! & (C_BUILDING | C_COMPLETE)) === C_BUILDING && c.owner[s] === this.player) n++;
    }
    return n;
  }

  /**
   * Passable tiles reachable on foot by the side's citizens, within a square
   * of `radius` tiles around a city centre (flood fill from where citizens
   * stand, 4-neighbour), as a set of tile indices.
   */
  private reachable(w: World, city: number, radius: number): Set<number> {
    const width = w.map.width;
    const cx = Math.floor(w.cols.posX[city]! / FX_ONE);
    const cy = Math.floor(w.cols.posY[city]! / FX_ONE);
    const seen = new Set<number>();
    const queue: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) {
      if (!isCitizen(w, s) || w.cols.owner[s] !== this.player) continue;
      const x = Math.floor(w.cols.posX[s]! / FX_ONE);
      const y = Math.floor(w.cols.posY[s]! / FX_ONE);
      if (Math.abs(x - cx) > radius || Math.abs(y - cy) > radius || !passable(w.nav.grid, x, y) || seen.has(y * width + x)) continue;
      seen.add(y * width + x);
      queue.push(y * width + x);
    }
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i]!;
      const x = t % width;
      const y = (t - x) / width;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (Math.abs(nx - cx) > radius || Math.abs(ny - cy) > radius) continue;
        const n = ny * width + nx;
        if (seen.has(n) || !passable(w.nav.grid, nx, ny)) continue;
        seen.add(n);
        queue.push(n);
      }
    }
    return seen;
  }

  /** First valid footprint origin in rings around a city whose edge touches reachable ground, or null. */
  private findSpot(w: World, city: number, kind: number): [number, number] | null {
    const cx = Math.floor(w.cols.posX[city]! / FX_ONE);
    const cy = Math.floor(w.cols.posY[city]! / FX_ONE);
    const maxR = BUILDING_KINDS[kind]?.category === 'city' ? 22 : 16;
    const size = BUILDING_KINDS[kind]!.size;
    const reach = this.reachable(w, city, maxR + size + 2);
    const width = w.map.width;
    const touches = (x0: number, y0: number): boolean => {
      for (let y = y0 - 1; y <= y0 + size; y++) {
        for (let x = x0 - 1; x <= x0 + size; x++) {
          const edge = x < x0 || y < y0 || x >= x0 + size || y >= y0 + size;
          if (edge && reach.has(y * width + x)) return true;
        }
      }
      return false;
    };
    for (let r = 3; r <= maxR; r++) {
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
          if (touches(x, y) && checkPlacement(w, this.player, kind, x, y).code === 'ok') return [x, y];
        }
      }
    }
    return null;
  }

  /** Raises a Police Station a tier when its city is not Calm. */
  private police(w: World, out: Command[]): void {
    const p = this.player;
    for (const city of citySlots(w, p)) {
      if (w.cols.stability[city]! >= STABILITY.calmAt) continue;
      const station = stationOf(w, w.cols.city[city]!);
      if (station < 0) continue;
      const handle = handleOf(w.entities, station);
      if (checkPoliceUpgrade(w, p, handle) === 'ok') {
        out.push({ kind: 'upgradePolice', units: [], building: handle });
        return;
      }
    }
  }

  private research(w: World, out: Command[]): void {
    const p = this.player;
    if (w.sides.research[p] !== 0) return;
    const library = this.ownBuilding(w, B('library'));
    if (library < 0) return;
    // The first affordable tech in preference order, current-age techs first (they unlock the next age).
    const age = AGES[w.sides.age[p]!]!.id;
    for (const current of [true, false]) {
      for (const id of TECH_ORDER) {
        const tech = TECHS.findIndex((t) => t.id === id);
        if ((TECHS[tech]!.age === age) !== current || techStatus(w, p, tech) !== 'ok') continue;
        out.push({ kind: 'research', units: [], building: handleOf(w.entities, library), tech });
        return;
      }
    }
  }

  private ownBuilding(w: World, kind: number): number {
    const c = w.cols;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && (c.mask[s]! & (C_BUILDING | C_COMPLETE)) === (C_BUILDING | C_COMPLETE) && c.owner[s] === this.player && c.kind[s] === kind) return s;
    }
    return -1;
  }

  private military(w: World, out: Command[], reserve: readonly number[] | null): void {
    const p = this.player;
    // Keep some room for citizens: soldiers only once the economy has started.
    if (popUsed(w, p) + 2 > popCap(w, p)) return;
    const c = w.cols;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || c.owner[s] !== p) continue;
      const roster = ARMY[BUILDING_KINDS[c.kind[s]!]!.id];
      if (!roster || queueLength(w, s) >= 2) continue;
      const h = handleOf(w.entities, s);
      for (const id of roster) {
        const unit = U(id);
        if (checkTrain(w, p, h, unit) === 'ok' && (!reserve || canAfford(w.sides, p, unitPrice(w, p, unit).map((v, i) => v + reserve[i]!)))) {
          out.push({ kind: 'train', units: [], building: h, unit, count: 1 });
          break;
        }
      }
    }
  }

  private army(w: World, out: Command[]): Command[] {
    const p = this.player;
    const o = this.options;
    if (w.tick >= o.warAtTick && !this.declared) {
      for (const e of o.enemies) if (e !== p && e < w.playerCount && !atWar(w.sides, p, e)) out.push({ kind: 'declareWar', units: [], target: e });
      this.declared = true;
    }
    const idle = this.idleSoldiers(w);
    // Defend: idle soldiers go after intruders seen on own territory.
    const intruder = this.intruder(w);
    if (intruder && idle.length > 0) {
      out.push({ kind: 'attackMove', units: idle, x: intruder[0], y: intruder[1] });
      return out;
    }
    if (w.tick < o.warAtTick || idle.length < o.waveMin) return out;
    if (this.lastWave >= 0 && w.tick - this.lastWave < o.waveEveryTicks) return out;
    const goal = this.waveTarget(w);
    if (!goal) return out;
    out.push({ kind: 'attackMove', units: idle, x: goal[0], y: goal[1] });
    this.lastWave = w.tick;
    return out;
  }

  private idleSoldiers(w: World): number[] {
    const c = w.cols;
    const out: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || c.owner[s] !== this.player) continue;
      if (UNIT_KINDS[c.kind[s]!]?.role !== 'military' || c.order[s] !== ORDER_IDLE || c.target[s] !== 0) continue;
      out.push(handleOf(w.entities, s));
    }
    return out;
  }

  /** A visible enemy unit standing on own territory, as a point, or null. */
  private intruder(w: World): [number, number] | null {
    const c = w.cols;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, this.player, c.owner[s]!)) continue;
      const tx = Math.floor(c.posX[s]! / FX_ONE);
      const ty = Math.floor(c.posY[s]! / FX_ONE);
      if (w.territory[ty * w.map.width + tx] !== this.player || !isVisible(w, this.player, tx, ty)) continue;
      return [c.posX[s]!, c.posY[s]!];
    }
    return null;
  }

  /** Nearest visible enemy city centre to the own capital, else the first enemy start not already held. */
  private waveTarget(w: World): [number, number] | null {
    const c = w.cols;
    const home = capitalSlot(w, this.player);
    const hx = home >= 0 ? c.posX[home]! : 0;
    const hy = home >= 0 ? c.posY[home]! : 0;
    let best: [number, number] | null = null;
    let bestD = 0;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (!isCityCentre(w, s) || !atWar(w.sides, this.player, c.owner[s]!)) continue;
      if (!isVisible(w, this.player, Math.floor(c.posX[s]! / FX_ONE), Math.floor(c.posY[s]! / FX_ONE))) continue;
      const dx = c.posX[s]! - hx;
      const dy = c.posY[s]! - hy;
      const d = dx * dx + dy * dy;
      if (!best || d < bestD) {
        best = [c.posX[s]!, c.posY[s]!];
        bestD = d;
      }
    }
    if (best) return best;
    // Else the nearest enemy start (from the own start) not already held.
    const own = w.terrain.starts[this.player];
    let goal: [number, number] | null = null;
    let goalD = 0;
    for (const e of this.options.enemies) {
      const start = w.terrain.starts[e];
      if (!start || e >= w.playerCount) continue;
      const land = w.territory[start.y * w.map.width + start.x];
      if (land === this.player) continue;
      const d = own ? (start.x - own.x) * (start.x - own.x) + (start.y - own.y) * (start.y - own.y) : 0;
      if (!goal || d < goalD) {
        goal = [start.x * FX_ONE + FX_ONE / 2, (start.y + 2) * FX_ONE + FX_ONE / 2];
        goalD = d;
      }
    }
    return goal;
  }
}
