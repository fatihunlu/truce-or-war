/**
 * Countdowns to victory (decision 0092): the side's own Great Work, and what
 * it does about another side's count, of either kind (a finished Great Work,
 * or a capital taken from its founder). It reads only what every side is
 * told: who counts, where, and for how long.
 */
import { BUILDING_KINDS, ECONOMY, GREAT_WORK_CHOICES, GREAT_WORK_KIND, RESOURCES, UNIT_KINDS, VICTORY, buildingAge } from '@truce-or-war/content';
import {
  C_CAPITAL, C_COMPLETE, C_UNIT, FX_ONE, ORDER_ATTACK, ORDER_ATTACK_MOVE, ORDER_IDLE, atWar, buildingPrice, countBuildings, entityAlive, handleOf, isBuilding, isCityCentre, isConquest, isShip, isVisible, regionAt, slotOf, stockOf, type World,
} from '@truce-or-war/sim';
import { CULTURE, FAITH, tile, type AiOptions, type Ctx, type Memory } from './context.js';
import { landRegionNear, unitRegion } from './naval.js';

const KIND = BUILDING_KINDS[GREAT_WORK_KIND]!;
const BUILD_TICKS = Math.ceil(KIND.buildTicks / ECONOMY.maxBuilders);
/** Spare time a side wants before it begins one: for the walk and for builders called away. */
const MARGIN_TICKS = 20 * 45;
/** A side answers another's count after this many of its thinks: the better the difficulty, the sooner. */
export const ANSWER_THINKS = 20;
/** Soldiers this near a target have arrived; guards stay this near to what they guard (tiles). */
export const NEAR_TILES = 10;
/** Guards stand this far from the middle of their Great Work, clear of its builders. */
const GUARD_TILES = 6;
/**
 * Armies marching on a count gather just outside the holder's land, where no
 * attrition wears them down, and every soldier leaves in time to arrive with
 * this long left: engines first, riders last. Everyone reads the same count,
 * so the sides at war with the holder storm it together, not one after another.
 */
export const STORM_TICKS = 20 * 105;
/** The way is longer than the straight line by this much, per mille: around hills, woods and other soldiers. Engines leave without it, so they never come before their escort. */
const DETOUR_MILLI = 1150;
/** A soldier on its way is not called back to the gathering place for being this much ahead of time. */
const EARLY_TICKS = 20 * 30;
/** The way back from the target is looked over from this far out, out of its defenders' sight, in steps this long; this many of them clear of others' land make a safe place. */
const CAMP_FROM_TILES = 30;
const STEP_TILES = 3;
const CLEAR_STEPS = 2;
/** Soldiers this near the gathering place have arrived. */
const CAMP_TILES = 12;
/** With this long left every soldier goes for the Great Work itself, whoever guards it. */
const LAST_PUSH_TICKS = 20 * 60;

export interface Countdown {
  readonly slot: number;
  readonly holder: number;
  /** Ticks until its side wins. */
  readonly left: number;
  /** Ticks it has run. */
  readonly run: number;
  /** A Great Work can be destroyed; a capital has to be taken back. */
  readonly work: boolean;
}

/** Every count under way, the soonest to end first. */
export function countdowns(w: World): Countdown[] {
  const c = w.cols;
  const out: Countdown[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || (c.mask[s]! & C_COMPLETE) === 0) continue;
    const work = c.greatWork[s] !== 0 && w.victories.includes('culture');
    const capital = !work && w.victories.includes('conquest') && isCityCentre(w, s) && (c.mask[s]! & C_CAPITAL) !== 0 && isConquest(w, s);
    if (!work && !capital) continue;
    const run = c.holdTicks[s]!;
    out.push({ slot: s, holder: c.owner[s]!, left: Math.max(0, (work ? VICTORY.greatWorkHoldTicks : VICTORY.capitalHoldTicks) - run), run, work });
  }
  // One that would end after the match does not matter.
  return out.filter((x) => w.tick + x.left <= VICTORY.timeLimitTicks).sort((a, b) => a.left - b.left || a.slot - b.slot);
}

/** The counts of sides this one may fight: not its own, nor a teammate's. */
export function hostileCounts(c: Pick<Ctx, 'w' | 'p' | 'options'>): Countdown[] {
  return countdowns(c.w).filter((x) => x.holder !== c.p && c.options.enemies.includes(x.holder));
}

/**
 * The count everyone else has to stop first: the soonest of all, or null when
 * it is this side's or its teammate's. Every side reads the same one, so they
 * turn on one holder together instead of on each other.
 */
export function frontRunner(c: Pick<Ctx, 'w' | 'p' | 'options'>): Countdown | null {
  const first = countdowns(c.w)[0];
  return first && c.options.enemies.includes(first.holder) ? first : null;
}

/** The sides this one may fight that have a Great Work, finished or in building: they mean to win alone. */
export function rivalBuilders(c: Pick<Ctx, 'w' | 'p' | 'options'>): number[] {
  const { w, p, options } = c;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || w.cols.greatWork[s] === 0) continue;
    const owner = w.cols.owner[s]!;
    if (owner !== p && options.enemies.includes(owner) && !out.includes(owner)) out.push(owner);
  }
  return out;
}

/** The count to march against now: the soonest of a side at war. */
export function answerTarget(c: Pick<Ctx, 'w' | 'p' | 'options'>): Countdown | null {
  return hostileCounts(c).find((x) => atWar(c.w.sides, c.p, x.holder)) ?? null;
}

/** Whether it is time to act on a count: a few thinks after it began. */
export function noticed(options: AiOptions, x: Countdown): boolean {
  return x.run >= options.thinkEveryTicks * ANSWER_THINKS;
}

/** What this side has to guard to win: its Great Work, begun or finished, or a capital it holds. A slot, or -1. */
export function ownPrize(c: Pick<Ctx, 'w' | 'p'>): number {
  const { w, p } = c;
  for (const x of countdowns(w)) if (x.holder === p) return x.slot;
  for (let s = 0; s < w.entities.highWater; s++) if (isBuilding(w, s) && w.cols.owner[s] === p && w.cols.greatWork[s] !== 0) return s;
  return -1;
}

/** The side would build a Great Work now if it could: the match is played for one, its age has come, it has none and there is time to win by it. */
export function wantsGreatWork(w: World, p: number): boolean {
  return w.victories.includes('culture') && w.sides.age[p]! >= buildingAge(GREAT_WORK_KIND) && countBuildings(w, p, GREAT_WORK_KIND) === 0
    && w.tick + BUILD_TICKS + MARGIN_TICKS + VICTORY.greatWorkHoldTicks <= VICTORY.timeLimitTicks;
}

/** It has gathered the Culture and Faith, so the materials are worth saving for. */
export function readyForGreatWork(w: World, p: number): boolean {
  const price = buildingPrice(w, p, GREAT_WORK_KIND);
  return wantsGreatWork(w, p) && [CULTURE, FAITH].every((r) => stockOf(w.sides, p, r) >= price[r]!);
}

/** What the side keeps back for its Great Work: the whole price once Culture and Faith are there and nobody else's is under way, until then those two. */
export function greatWorkReserve(w: World, p: number, rivalWork = false): number[] | null {
  if (!wantsGreatWork(w, p)) return null;
  const price = buildingPrice(w, p, GREAT_WORK_KIND);
  return !rivalWork && readyForGreatWork(w, p) ? price : RESOURCES.map((_, r) => (r === CULTURE || r === FAITH ? price[r]! : 0));
}

/** A Great Work another side has begun holds this one back for this long; a site nobody finishes must not do so for ever. */
export const SITE_WAIT_TICKS = 20 * 180;

/**
 * Whether another side's Great Work is under way, finished or in building. The
 * side keeps its own materials back then: it would only come in second, and
 * they buy the army that has to stop the first.
 */
export function rivalWorkUnderWay(w: World, p: number, memory: Pick<Memory, 'rivalSites'>): boolean {
  const { rivalSites } = memory;
  for (const h of rivalSites.keys()) if (!entityAlive(w, h)) rivalSites.delete(h);
  let found = false;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || w.cols.greatWork[s] === 0 || w.cols.owner[s] === p) continue;
    const h = handleOf(w.entities, s);
    if ((w.cols.mask[s]! & C_COMPLETE) !== 0) rivalSites.delete(h);
    else if (!rivalSites.has(h)) rivalSites.set(h, w.tick);
    found ||= w.tick - (rivalSites.get(h) ?? w.tick) < SITE_WAIT_TICKS;
  }
  return found;
}

/** Which of its nation's three: drawn from the match's seed, so it differs from match to match, and the next one after a loss is another. */
export function greatWorkPick(w: World, p: number): number {
  let h = (w.seed ^ Math.imul(p + 1, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 13), 0x297a2d39);
  return ((h ^ (h >>> 16)) >>> 0) % GREAT_WORK_CHOICES;
}

/** The city to build it in: the calm one furthest from every enemy's start, the capital when equal. */
export function safestCity(c: Ctx): number {
  const { w, options, cities, unsettled } = c;
  const cols = w.cols;
  let best = -1;
  let bestD = -1;
  for (const city of cities) {
    if (unsettled.includes(city)) continue;
    let near = Number.MAX_SAFE_INTEGER;
    for (const e of options.enemies) {
      const s = e < w.playerCount ? w.terrain.starts[e] : undefined;
      if (!s) continue;
      const dx = tile(cols.posX[city]!) - s.x;
      const dy = tile(cols.posY[city]!) - s.y;
      near = Math.min(near, dx * dx + dy * dy);
    }
    if (near > bestD || (near === bestD && (cols.mask[city]! & C_CAPITAL) !== 0)) {
      best = city;
      bestD = near;
    }
  }
  return best;
}

function soldiersOf(c: Ctx): number[] {
  const { w, p } = c;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && w.cols.carrier[s] === 0 && UNIT_KINDS[w.cols.kind[s]!]?.role === 'military') out.push(s);
  }
  return out;
}

function tilesApart(w: World, a: number, x: number, y: number): number {
  const dx = tile(w.cols.posX[a]!) - tile(x);
  const dy = tile(w.cols.posY[a]!) - tile(y);
  return dx * dx + dy * dy;
}

/** Enemy soldiers in sight near a place, of any side at war. */
function defendersNear(c: Ctx, x: number, y: number, tiles: number): boolean {
  const { w, p } = c;
  const cols = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (cols.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, p, cols.owner[s]!) || UNIT_KINDS[cols.kind[s]!]?.role !== 'military') continue;
    if (tilesApart(w, s, x, y) <= tiles * tiles && isVisible(w, p, tile(cols.posX[s]!), tile(cols.posY[s]!))) return true;
  }
  return false;
}

/** Where to gather for a march on (x, y): the nearest place outside others' land on the straight way home, or null when there is none. */
export function gatheringPlace(c: Pick<Ctx, 'w' | 'p'>, x: number, y: number): readonly [number, number] | null {
  const { w, p } = c;
  const home = w.terrain.starts[p];
  if (!home) return null;
  const tx = tile(x);
  const ty = tile(y);
  const region = landRegionNear(w, tx, ty);
  const way = Math.max(Math.abs(home.x - tx), Math.abs(home.y - ty));
  let clear = 0;
  for (let d = CAMP_FROM_TILES; d < way; d += STEP_TILES) {
    const gx = tx + Math.floor(((home.x - tx) * d) / way);
    const gy = ty + Math.floor(((home.y - ty) * d) / way);
    const owner = w.territory[gy * w.map.width + gx]!;
    if (owner < w.playerCount && owner !== p) clear = 0;
    else if (regionAt(w.nav.grid, gx, gy) === region && ++clear >= CLEAR_STEPS) return [gx * FX_ONE + FX_ONE / 2, gy * FX_ONE + FX_ONE / 2];
  }
  return null;
}

/**
 * Turns the army on a count that must be stopped. While there is time it
 * gathers at the edge of the holder's land, each soldier until its own time to
 * leave. Then the engines make straight
 * for the Great Work while the others fight their way to it; when no defender
 * is left there, or hardly any time, they turn on it too. Returns the
 * soldiers it has placed: the wave leaves them alone.
 */
export function strike(c: Ctx, x: Countdown): Set<number> {
  const { w, out } = c;
  const cols = w.cols;
  const gx = cols.posX[x.slot]!;
  const gy = cols.posY[x.slot]!;
  const target = handleOf(w.entities, x.slot);
  const guarded = defendersNear(c, gx, gy, NEAR_TILES);
  const camp = x.left > STORM_TICKS ? gatheringPlace(c, gx, gy) : null;
  const region = landRegionNear(w, tile(gx), tile(gy));
  const hit: number[] = [];
  const turn: number[] = [];
  const join: number[] = [];
  const sent = new Set<number>();
  for (const s of soldiersOf(c)) {
    const h = handleOf(w.entities, s);
    const order = cols.order[s]!;
    if (isShip(w, s) || unitRegion(w, s) !== region) {
      if (order === ORDER_ATTACK_MOVE && tilesFrom(cols.destX[s]!, cols.destY[s]!, gx, gy) > NEAR_TILES) turn.push(h);
      continue;
    }
    if (order !== ORDER_IDLE && order !== ORDER_ATTACK_MOVE && order !== ORDER_ATTACK) continue;
    sent.add(h);
    const heading = order === ORDER_ATTACK_MOVE && tilesFrom(cols.destX[s]!, cols.destY[s]!, gx, gy) <= NEAR_TILES;
    const onWay = heading || (order === ORDER_ATTACK && cols.target[s] === target);
    if (camp && x.left > STORM_TICKS + marchTicks(w, s, gx, gy) + (onWay ? EARLY_TICKS : 0)) {
      // Those already fighting at the work itself go on.
      if (tilesApart(w, s, gx, gy) <= NEAR_TILES * NEAR_TILES || cols.target[s] !== 0) continue;
      const there = order === ORDER_IDLE ? tilesApart(w, s, camp[0], camp[1]) <= CAMP_TILES * CAMP_TILES : tilesFrom(cols.destX[s]!, cols.destY[s]!, camp[0], camp[1]) <= CAMP_TILES;
      if (!there) join.push(h);
      continue;
    }
    if (x.work && !(order === ORDER_ATTACK && cols.target[s] === target)) {
      const near = tilesApart(w, s, gx, gy) <= NEAR_TILES * NEAR_TILES;
      const unit = UNIT_KINDS[cols.kind[s]!]?.unitClass;
      if (x.left <= LAST_PUSH_TICKS || unit === 'siege' || (near && !guarded)) {
        hit.push(h);
        continue;
      }
    }
    if (!heading && order !== ORDER_ATTACK) turn.push(h);
  }
  if (hit.length > 0) out.push({ kind: 'attack', units: hit, target });
  if (turn.length > 0) out.push({ kind: 'attackMove', units: turn, x: gx, y: gy });
  if (join.length > 0 && camp) out.push({ kind: 'attackMove', units: join, x: camp[0], y: camp[1] });
  for (const h of turn) sent.add(h);
  return sent;
}

/** Ticks this soldier needs to walk to (x, y), at its own pace. */
export function marchTicks(w: World, s: number, x: number, y: number): number {
  const dx = Math.abs(tile(w.cols.posX[s]!) - tile(x));
  const dy = Math.abs(tile(w.cols.posY[s]!) - tile(y));
  // A diagonal step is 1.4 tiles long.
  const milli = Math.max(dx, dy) * 1000 + Math.min(dx, dy) * 414;
  const way = Math.floor((milli * (UNIT_KINDS[w.cols.kind[s]!]?.unitClass === 'siege' ? 1000 : DETOUR_MILLI)) / 1_000_000);
  return Math.floor((way * FX_ONE) / Math.max(1, w.cols.speed[s]!));
}

function tilesFrom(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(tile(ax) - tile(bx)), Math.abs(tile(ay) - tile(by)));
}

/** Keeps the idle army by what wins the match: on the side of it that looks to the nearest enemy. */
export function guard(c: Ctx, slot: number, idle: readonly number[]): void {
  const { w, out, options } = c;
  const cols = w.cols;
  const x = tile(cols.posX[slot]!);
  const y = tile(cols.posY[slot]!);
  let dx = 0;
  let dy = 1;
  let near = Number.MAX_SAFE_INTEGER;
  for (const e of options.enemies) {
    const s = e < w.playerCount ? w.terrain.starts[e] : undefined;
    if (!s) continue;
    const d = Math.max(Math.abs(s.x - x), Math.abs(s.y - y));
    if (d === 0 || d >= near) continue;
    near = d;
    dx = Math.round(((s.x - x) * GUARD_TILES) / d);
    dy = Math.round(((s.y - y) * GUARD_TILES) / d);
  }
  const gx = Math.min(w.map.width - 1, Math.max(0, x + dx)) * FX_ONE + FX_ONE / 2;
  const gy = Math.min(w.map.height - 1, Math.max(0, y + dy)) * FX_ONE + FX_ONE / 2;
  const far = idle.filter((h) => {
    const s = slotOf(h);
    return cols.order[s] === ORDER_IDLE && tilesApart(w, s, gx, gy) > NEAR_TILES * NEAR_TILES;
  });
  if (far.length > 0) out.push({ kind: 'attackMove', units: far, x: gx, y: gy });
}
