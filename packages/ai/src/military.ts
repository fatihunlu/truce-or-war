/**
 * Military manager: trains the soldier that best answers what the side has
 * seen, defends its land, and sends waves at the weakest nearby enemy city.
 */
import { BUILDING_KINDS, HERO_HALL_KIND, HERO_KIND, UNIT_KINDS, type TargetClass } from '@truce-or-war/content';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, FX_ONE, ORDER_IDLE, atWar, batchSize, isShip, slotOf, canAfford, checkTrain, handleOf, isCityCentre, isVisible, popCap, popUsed, queueBatches, queueKinds, queueLength, regionSize, unitAge, unitPrice,
} from '@truce-or-war/sim';
import { U, idleSoldiers, tile, type Ctx } from './context.js';
import { storm, stormTarget } from './city-states.js';
import { answerTarget, countdowns, guard, ownPrize, strike } from './great-work.js';
import { homecoming } from './homecoming.js';
import { fielded, leaningOf, raidManager } from './nations.js';
import { ferry, landRegionNear, overseas, unitRegion } from './naval.js';

const FIELD_GUN = UNIT_KINDS.findIndex((k) => k.troopsFirst);

/** Soldiers each building can train, by id. */
const ROSTER: Readonly<Record<string, readonly string[]>> = {
  barracks: ['musketeer', 'swordsman', 'spearman', 'archer'],
  stable: ['heavy_cavalry', 'light_cavalry'],
  harbor: ['bombard_ship', 'archer_ship'],
  siege_workshop: ['field_gun', 'siege_cannon', 'trebuchet', 'catapult', 'ram'],
};
/** A wave waits until it is this much stronger than the enemies seen at its target, per mille. */
const WAVE_ADVANTAGE_MILLI = 1200;
/** A land region at least this big is open ground, not a pocket walled in by buildings (tiles). */
const OPEN_GROUND = 64;
const NEAR_TARGET_TILES = 12;
/** Against a count to victory smaller groups march, one after another, whatever waits for them (decision 0092). */
const URGENT_WAVE_MILLI = 500;

/** Visible enemy units by class, for choosing counters. */
function enemyClasses(c: Ctx): Map<TargetClass, number> {
  const { w, p } = c;
  const cols = w.cols;
  const out = new Map<TargetClass, number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!)) continue;
    if (!isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) continue;
    const cls = UNIT_KINDS[cols.kind[s]!]?.unitClass;
    if (cls) out.set(cls, (out.get(cls) ?? 0) + 1);
  }
  return out;
}

export function ownSoldiers(c: Ctx): number {
  const { w, p } = c;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && UNIT_KINDS[w.cols.kind[s]!]?.role === 'military') n++;
  }
  return n;
}

/** Soldiers queued at the side's own buildings (each entry trains a batch). */
function inTraining(c: Ctx): number {
  const { w, p } = c;
  const cols = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_BUILDING) === 0 || cols.owner[s] !== p) continue;
    const kinds = queueKinds(w, s);
    if (kinds.length === 0) continue;
    const batches = queueBatches(w, s);
    kinds.forEach((k, i) => {
      if (UNIT_KINDS[k]?.role === 'military') n += batches[i] ?? 1;
    });
  }
  return n;
}

/** Siege engines the side has or is training, by unit kind (decision 0072). */
function engineCounts(c: Ctx): number[] {
  const { w, p } = c;
  const cols = w.cols;
  const n = new Array<number>(UNIT_KINDS.length).fill(0);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || cols.owner[s] !== p) continue;
    if ((cols.mask[s]! & C_UNIT) !== 0) {
      if (UNIT_KINDS[cols.kind[s]!]?.unitClass === 'siege') n[cols.kind[s]!]! += 1;
    } else if ((cols.mask[s]! & C_BUILDING) !== 0) {
      for (const k of queueKinds(w, s)) if (UNIT_KINDS[k]?.unitClass === 'siege') n[k]! += 1;
    }
  }
  return n;
}

/**
 * The engine to train next (decision 0072): the newest the side can build,
 * and within an age the kind it has fewer of, so rams and catapults go
 * together. None while the side has its share of engines for its soldiers.
 * Field Guns are for troops and the rest for walls, so they take turns
 * (decision 0086).
 */
function siegeChoice(c: Ctx, options: readonly number[]): number | undefined {
  if (!c.warFooting || options.length === 0) return undefined;
  const counts = engineCounts(c);
  const engines = counts.reduce((a, b) => a + b, 0);
  const soldiers = ownSoldiers(c) - engines;
  if (engines >= Math.floor((soldiers * c.options.siegeShareMilli) / 1000)) return undefined;
  const guns = counts[FIELD_GUN]!;
  if (options.includes(FIELD_GUN) && guns <= engines - guns) return FIELD_GUN;
  return options.filter((u) => u !== FIELD_GUN).sort((a, b) => unitAge(b) - unitAge(a) || counts[a]! - counts[b]! || a - b)[0];
}

/** Later-age units are worth more, and the nation's own special unit more than the common one (decision 0083); each enemy of a class the unit counters adds to that. */
function unitScore(c: Ctx, unit: number, seen: Map<TargetClass, number>): number {
  const k = fielded(c.w, c.p, unit);
  let score = 100 + unitAge(unit) * 60 + k.extra;
  for (const [cls, n] of seen) score += Math.floor((((k.bonus[cls] ?? 1000) - 1000) * n) / 100);
  return score;
}

/**
 * A side without a hero trains one as soon as its Hall stands and it can pay
 * (decision 0076), whatever the army's share: one hero helps every soldier
 * around it. It marches with the waves like any other soldier.
 */
function trainHero(c: Ctx, reserve: readonly number[] | null): void {
  const { w, p, out } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p || cols.kind[s] !== HERO_HALL_KIND) continue;
    const h = handleOf(w.entities, s);
    if (checkTrain(w, p, h, HERO_KIND) !== 'ok') return;
    if (reserve && !canAfford(w.sides, p, unitPrice(w, p, HERO_KIND).map((v, i) => v + reserve[i]!))) return;
    out.push({ kind: 'train', units: [], building: h, unit: HERO_KIND, count: 1 });
    return;
  }
}

export function trainManager(c: Ctx, reserve: readonly number[] | null): void {
  const { w, p, out } = c;
  const cols = w.cols;
  if (popUsed(w, p) + 2 > popCap(w, p)) return;
  trainHero(c, reserve);
  // The share of the population cap kept as soldiers follows the difficulty (decision 0071).
  const share = c.warFooting ? c.options.armyWarMilli : c.options.armyPeaceMilli;
  // Soldiers already in training count too, so the army does not overshoot its share.
  let room = Math.floor((popCap(w, p) * share) / 1000) - ownSoldiers(c) - inTraining(c);
  if (room <= 0) return;
  const seen = enemyClasses(c);
  // Warships when the war is over the sea or enemy ships have been seen.
  const fleet = overseas(c) || (seen.get('naval') ?? 0) > 0;
  for (let s = 0; s < w.entities.highWater && room > 0; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p) continue;
    const id = BUILDING_KINDS[cols.kind[s]!]!.id;
    const roster = ROSTER[id];
    if (!roster || queueLength(w, s) >= 2 || (id === 'harbor' && !fleet)) continue;
    const h = handleOf(w.entities, s);
    const options = roster
      .map(U)
      .filter((u) => checkTrain(w, p, h, u) === 'ok' && (!reserve || canAfford(w.sides, p, unitPrice(w, p, u).map((v, i) => v + reserve[i]!))))
      .sort((a, b) => unitScore(c, b, seen) - unitScore(c, a, seen) || a - b);
    const unit = id === 'siege_workshop' ? siegeChoice(c, options) : options[0];
    if (unit === undefined) continue;
    out.push({ kind: 'train', units: [], building: h, unit, count: 1 });
    room -= batchSize(w, p, unit);
  }
}

function isEngine(w: Ctx['w'], s: number): boolean {
  return UNIT_KINDS[w.cols.kind[s]!]?.unitClass === 'siege';
}

/** A visible enemy unit standing on own land, as a point, or null. Enemy siege engines come first: riders must reach them (decision 0072). */
export function intruder(c: Ctx): [number, number] | null {
  const { w, p } = c;
  const cols = w.cols;
  let first: [number, number] | null = null;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!)) continue;
    const tx = tile(cols.posX[s]!);
    const ty = tile(cols.posY[s]!);
    if (w.territory[ty * w.map.width + tx] !== p || !isVisible(w, p, tx, ty)) continue;
    if (isEngine(w, s)) return [cols.posX[s]!, cols.posY[s]!];
    first ??= [cols.posX[s]!, cols.posY[s]!];
  }
  return first;
}

interface Target {
  readonly x: number;
  readonly y: number;
  /** Enemy soldiers seen around it. */
  readonly guards: number;
}

function guardsNear(c: Ctx, city: number): number {
  const { w, p } = c;
  const cols = w.cols;
  const r = NEAR_TARGET_TILES;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!) || UNIT_KINDS[cols.kind[s]!]?.role !== 'military') continue;
    const dx = tile(cols.posX[s]!) - tile(cols.posX[city]!);
    const dy = tile(cols.posY[s]!) - tile(cols.posY[city]!);
    if (dx * dx + dy * dy <= r * r && isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) n++;
  }
  return n;
}

/** The best enemy city in sight (near and lightly held), else the nearest enemy start not already held. */
function waveTarget(c: Ctx): Target | null {
  const { w, p, home, options } = c;
  const cols = w.cols;
  const hx = tile(cols.posX[home]!);
  const hy = tile(cols.posY[home]!);
  let best: Target | null = null;
  let bestScore = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || !atWar(w.sides, p, cols.owner[s]!)) continue;
    const tx = tile(cols.posX[s]!);
    const ty = tile(cols.posY[s]!);
    if (!isVisible(w, p, tx, ty)) continue;
    const guards = guardsNear(c, s);
    const score = (tx - hx) * (tx - hx) + (ty - hy) * (ty - hy) + guards * guards * 16;
    if (!best || score < bestScore) {
      best = { x: cols.posX[s]!, y: cols.posY[s]!, guards };
      bestScore = score;
    }
  }
  if (best) return best;
  const own = w.terrain.starts[p];
  let goalD = 0;
  for (const e of options.enemies) {
    const start = w.terrain.starts[e];
    if (!start || e >= w.playerCount || !atWar(w.sides, p, e) || w.territory[start.y * w.map.width + start.x] === p) continue;
    const d = own ? (start.x - own.x) * (start.x - own.x) + (start.y - own.y) * (start.y - own.y) : 0;
    if (!best || d < goalD) {
      best = { x: start.x * FX_ONE + FX_ONE / 2, y: (start.y + 2) * FX_ONE + FX_ONE / 2, guards: 0 };
      goalD = d;
    }
  }
  return best;
}

export function armyManager(c: Ctx): void {
  const { w, out, options, memory } = c;
  // Soldiers left on a peaceful side's land go home first (decision 0071).
  const back = homecoming(c);
  let idle = idleSoldiers(c, ORDER_IDLE).filter((h) => !back.sent.has(h));
  const threat = intruder(c);
  // A count that would end the match comes before everything but a sooner one of its own (decision 0092).
  const prize = ownPrize(c);
  const mine = countdowns(w).find((x) => x.slot === prize)?.left ?? Number.MAX_SAFE_INTEGER;
  const count = answerTarget(c);
  const urgent = count !== null && count.left < mine;
  if (urgent) {
    const sent = strike(c, count);
    idle = idle.filter((h) => !sent.has(h));
  }
  if (threat && !urgent && idle.length > 0) {
    // Soldiers on the land the intruder stands on, and the warships; others cannot get there on foot.
    // Siege engines stay back: they are no use against troops (decision 0072). Field Guns are made for them (decision 0086).
    const region = landRegionNear(w, tile(threat[0]), tile(threat[1]));
    const go = idle.filter((h) => (!isEngine(w, slotOf(h)) || w.cols.kind[slotOf(h)] === FIELD_GUN) && (isShip(w, slotOf(h)) || unitRegion(w, slotOf(h)) === region));
    if (go.length > 0) {
      out.push({ kind: 'attackMove', units: go, x: threat[0], y: threat[1] });
      return;
    }
  }
  if (prize >= 0 && !urgent) {
    guard(c, prize, idle);
    return;
  }
  // Raiders burn what is near for the loot before they ride on (decision 0083).
  const raiders = urgent ? new Set<number>() : raidManager(c, idle);
  const ready = idle.filter((h) => !raiders.has(h));
  const lean = leaningOf(w, c.p);
  const waveMin = Math.max(1, Math.floor((options.waveMin * (urgent ? URGENT_WAVE_MILLI : lean.waveMinMilli)) / 1000));
  const due = urgent || memory.lastWave < 0 || w.tick - memory.lastWave >= Math.floor((options.waveEveryTicks * lean.waveEveryMilli) / 1000);
  const sea = overseas(c);
  // The transports are bringing soldiers home: the next wave waits for them.
  if (sea && back.ferried) return;
  if (!sea && (ready.length < waveMin || !due)) return;
  // A city-state near home falls to an army that is a match for its guards, before the wave marches on a player (decision 0093).
  const siege = urgent ? null : stormTarget(c, ready);
  if (siege && due) {
    storm(c, siege);
    memory.lastWave = w.tick;
    return;
  }
  const goal = urgent ? { x: w.cols.posX[count.slot]!, y: w.cols.posY[count.slot]!, guards: 0 } : waveTarget(c);
  if (!goal) return;
  if (!sea) {
    if (ready.length * 1000 < goal.guards * WAVE_ADVANTAGE_MILLI) return;
    out.push({ kind: 'attackMove', units: ready, x: goal.x, y: goal.y });
    memory.lastWave = w.tick;
    return;
  }
  // Over the sea (decision 0069): soldiers already ashore at the goal march on; the rest go by ship with the warships.
  const region = landRegionNear(w, tile(goal.x), tile(goal.y));
  const ships = ready.filter((h) => isShip(w, slotOf(h)));
  const land = ready.filter((h) => !isShip(w, slotOf(h)));
  const ashore = land.filter((h) => unitRegion(w, slotOf(h)) === region);
  if (ashore.length > 0) out.push({ kind: 'attackMove', units: ashore, x: goal.x, y: goal.y });
  // Only soldiers on open ground board: one walled in between buildings would keep a transport waiting.
  const home = land.filter((h) => {
    const r = unitRegion(w, slotOf(h));
    return r !== region && r >= 0 && regionSize(w.nav.grid, r) >= OPEN_GROUND;
  }).map(slotOf);
  const strength = home.length + ships.length + aboard(c);
  const launch = due && strength >= waveMin && strength * 1000 >= goal.guards * WAVE_ADVANTAGE_MILLI;
  if (ferry(c, home, goal.x, goal.y, launch) || (launch && ships.length >= waveMin)) {
    if (ships.length > 0) out.push({ kind: 'attackMove', units: ships, x: goal.x, y: goal.y });
    memory.lastWave = w.tick;
  }
}

/** Soldiers aboard the side's transports. */
function aboard(c: Ctx): number {
  const { w, p } = c;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.carrier[s] !== 0 && w.cols.owner[s] === p) n++;
  return n;
}
