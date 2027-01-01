/**
 * Shared state and helpers for one think of one AI side. Managers read the
 * world only through what the side may know: its own entities, enemies in
 * its sight and the public map. They act only by pushing commands.
 */
import { BUILDING_KINDS, RESOURCES, UNIT_KINDS } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import {
  C_BUILDING, C_COMPLETE, C_UNIT, FX_ONE, TASK_GATHER, assignedWorkers, buildingKindIndex, checkPlacement, handleOf, idleCitizens, isAlive, isCitizen, passable, regionAt, regionSize, slotOf, stockOf,
  type World,
} from '@truce-or-war/sim';

export interface AiOptions {
  /** Sides this AI may choose to go to war with. */
  readonly enemies: readonly number[];
  /** Tick from which it may declare war. */
  readonly warAtTick: number;
  /** Ticks between attack waves. */
  readonly waveEveryTicks: number;
  /** Idle soldiers needed to launch a wave. */
  readonly waveMin: number;
  /** Ticks between thinks. */
  readonly thinkEveryTicks: number;
  /** Scouts to keep alive. */
  readonly scouts: number;
  /** Share of the population cap to keep as soldiers in peace, and on a war footing, per mille. */
  readonly armyPeaceMilli: number;
  readonly armyWarMilli: number;
  /** Siege (decision 0072): age index from which a Siege Workshop goes up at war, how many, and engines per soldier, per mille. */
  readonly siegeFromAge: number;
  readonly siegeWorkshops: number;
  readonly siegeShareMilli: number;
  /** Trade offers (decision 0074), before the nation's pace: the first one's time, and the least wait between two. */
  readonly tradeFromTicks: number;
  readonly tradeGapTicks: number;
  /** City-states (decision 0093): from when it may take one by storm, and how many it keeps as friends with gifts. */
  readonly stateFromTicks: number;
  readonly stateFriends: number;
}

/** What an AI remembers between thinks. Saved with `AiPlayer.saveMemory`. */
export interface Memory {
  lastWave: number;
  /** Tick each zero-progress construction site was first seen, by site handle. */
  readonly siteSeen: Map<number, number>;
  /** Last answer counter seen from each side (see `lastAnswer`). */
  readonly answerSeen: Map<number, number>;
  /** By side and offer kind: offers turned down in a row, and the tick before which it will not ask again. */
  readonly offerRefusals: Map<number, number>;
  /** The side's own entries are its waits between offers to anyone: trade offers, and (under alliance) its next turn. */
  readonly offerHold: Map<number, number>;
  /** Tick each unfinished Great Work of another side was first seen, by site handle. */
  readonly rivalSites: Map<number, number>;
  /** Storms begun on each city-state, by its side: one that failed asks for a larger army (decision 0093). */
  readonly storms: Map<number, number>;
}

export interface Ctx {
  readonly w: World;
  readonly p: number;
  readonly options: AiOptions;
  readonly memory: Memory;
  readonly out: Command[];
  /** Citizens given an order during this think. */
  readonly used: Set<number>;
  /** The city centre new citizens and buildings start from. */
  readonly home: number;
  readonly cities: readonly number[];
  /** Own finished cities that are not Calm. */
  readonly unsettled: readonly number[];
  /** At war with someone, or about to be. */
  readonly warFooting: boolean;
  /** Saving resources for the next age or a Great Work: no new buildings or research. */
  readonly saving: boolean;
  /** What must stay in stock while saving: the next age's price, or a Great Work's (decision 0092); null when nothing is kept back. */
  readonly reserve: readonly number[] | null;
  /** Another side's Great Work is under way: this one waits with its own (decision 0092). */
  readonly rivalWork: boolean;
}

export const B = (id: string): number => buildingKindIndex(id);
export const U = (id: string): number => UNIT_KINDS.findIndex((k) => k.id === id);
export const CULTURE = RESOURCES.indexOf('culture');
export const FAITH = RESOURCES.indexOf('faith');

/** Tile of a Q16.16 position. */
export const tile = (fx: number): number => Math.floor(fx / FX_ONE);

/** Own finished worker buildings with a free slot, per resource index. */
export function freeSlots(c: Ctx): Map<number, number[]> {
  const { w, p } = c;
  const cols = w.cols;
  const out = new Map<number, number[]>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE) || cols.owner[s] !== p) continue;
    const slots = BUILDING_KINDS[cols.kind[s]!]!.workers;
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
export function gatherers(c: Ctx): Map<number, number[]> {
  const { w, p } = c;
  const cols = w.cols;
  const out = new Map<number, number[]>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCitizen(w, s) || cols.owner[s] !== p || cols.task[s] !== TASK_GATHER || !isAlive(w.entities, cols.taskTarget[s]!)) continue;
    const res = BUILDING_KINDS[cols.kind[slotOf(cols.taskTarget[s]!)]!]?.workers?.resource;
    if (!res) continue;
    const r = RESOURCES.indexOf(res);
    const list = out.get(r) ?? [];
    list.push(handleOf(w.entities, s));
    out.set(r, list);
  }
  return out;
}

/** Builders: idle citizens first, else gatherers of the richest resource. Marks them used. */
export function takeBuilders(c: Ctx, n: number, region = -1): number[] {
  const { w, p, used } = c;
  // Only citizens who can walk there: buildings may wall a few in (decision 0069).
  const can = (h: number): boolean => !used.has(h) && (region < 0 || regionOfUnit(w, slotOf(h)) === region);
  const out = idleCitizens(w, p).filter(can).slice(0, n);
  if (out.length === 0) {
    const rich = [...gatherers(c)].sort((a, b) => stockOf(w.sides, p, b[0]) - stockOf(w.sides, p, a[0]) || a[0] - b[0]);
    for (const [, list] of rich) {
      for (const h of list) if (out.length < n && can(h)) out.push(h);
      if (out.length >= n) break;
    }
  }
  for (const h of out) used.add(h);
  return out;
}

function regionOfUnit(w: World, s: number): number {
  return regionAt(w.nav.grid, tile(w.cols.posX[s]!), tile(w.cols.posY[s]!));
}

/** The largest walkable region beside a footprint at (x0, y0), or -1 when none: not a pocket between buildings. */
export function siteRegion(w: World, x0: number, y0: number, size: number): number {
  let best = -1;
  for (let y = y0 - 1; y <= y0 + size; y++) {
    for (let x = x0 - 1; x <= x0 + size; x++) {
      if (x >= x0 && y >= y0 && x < x0 + size && y < y0 + size) continue;
      const r = regionAt(w.nav.grid, x, y);
      if (r >= 0 && r !== best && (best < 0 || regionSize(w.nav.grid, r) > regionSize(w.nav.grid, best))) best = r;
    }
  }
  return best;
}

/** Own soldiers with no orders, as handles. */
export function idleSoldiers(c: Ctx, order0: number): number[] {
  const { w, p } = c;
  const cols = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || cols.owner[s] !== p) continue;
    if (UNIT_KINDS[cols.kind[s]!]?.role !== 'military' || cols.order[s] !== order0 || cols.target[s] !== 0) continue;
    out.push(handleOf(w.entities, s));
  }
  return out;
}

/**
 * Passable tiles reachable on foot by the side's citizens, within a square of
 * `radius` tiles around a city centre (flood fill from where they stand).
 */
function reachable(c: Ctx, city: number, radius: number): Set<number> {
  const { w, p } = c;
  const width = w.map.width;
  const cx = tile(w.cols.posX[city]!);
  const cy = tile(w.cols.posY[city]!);
  const seen = new Set<number>();
  const queue: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCitizen(w, s) || w.cols.owner[s] !== p) continue;
    const x = tile(w.cols.posX[s]!);
    const y = tile(w.cols.posY[s]!);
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
export function findSpot(c: Ctx, city: number, kind: number): [number, number] | null {
  const { w, p } = c;
  const cx = tile(w.cols.posX[city]!);
  const cy = tile(w.cols.posY[city]!);
  // City centres and Harbors (which need the shore) look further out.
  const maxR = BUILDING_KINDS[kind]?.category === 'city' || BUILDING_KINDS[kind]?.placement?.kind === 'coast' ? 22 : 16;
  const size = BUILDING_KINDS[kind]!.size;
  const reach = reachable(c, city, maxR + size + 2);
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
        if (touches(x, y) && checkPlacement(w, p, kind, x, y).code === 'ok') return [x, y];
      }
    }
  }
  return null;
}
