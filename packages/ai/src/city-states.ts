/**
 * City-states (decision 0093): a side makes friends of those far from it with
 * gifts it can spare, and takes those near it by storm once its army is a
 * match for the guards. It knows of a city-state what its window tells every
 * side that has found it: where it is, whose it is, and the guards it keeps.
 */
import { CITY_STATE, CITY_STATES, UNIT_KINDS, VICTORY, type CityStatePower } from '@truce-or-war/content';
import {
  atWar, canAfford, checkDeclareWar, checkGift, citySlots, firstStateSide, giftPrice, guardsWanted, isCityCentre, isExplored, isFreeState, isShip, isVisible, slotOf, standingWith, stateCitySlot, type World,
} from '@truce-or-war/sim';
import { tile, type Ctx } from './context.js';
import { landAround, landRegionNear, unitRegion } from './naval.js';

const MIN = 20 * 60;
/** Soldiers for each guard, per mille, and engines against the walls. Each storm that failed asks for more soldiers. */
const STORM_MILLI = 1150;
const STORM_AGAIN_MILLI = 300;
const STORM_ENGINES = 2;
/** The side prepares for a storm this long before the first it may try. */
const STORM_NOTICE_TICKS = 3 * MIN;
/** A city-state is a side's to take when no other side's start is this much nearer to it, per mille of its own distance. */
const NEIGHBOUR_MILLI = 800;
/** Wealth left after a gift, and the standing it keeps above what a friend needs. */
const GIFT_CUSHION = 150;
const FRIEND_MARGIN = 10;
/** No gifts so late in a match: they would not pay any more. */
const LAST_GIFTS_TICKS = VICTORY.timeLimitTicks - 5 * MIN;
/** Which powers it would rather have a share of. */
const WORTH: readonly CityStatePower['kind'][] = ['income', 'mercenaries', 'freePort', 'walls', 'arsenal', 'quarantine'];

type Side = Pick<Ctx, 'w' | 'p' | 'home' | 'options'>;

interface Known {
  readonly side: number;
  readonly slot: number;
  /** Tile of its middle, and the square of its distance from home. */
  readonly x: number;
  readonly y: number;
  readonly d: number;
}

/** The free city-states this side has found, nearest first. */
function known(c: Side): Known[] {
  const { w, p, home } = c;
  if (home < 0) return [];
  const cols = w.cols;
  const out: Known[] = [];
  for (let side = firstStateSide(w); side <= w.playerCount + w.stateCount; side++) {
    if (!isFreeState(w, side)) continue;
    const slot = stateCitySlot(w, side);
    const x = tile(cols.posX[slot]!);
    const y = tile(cols.posY[slot]!);
    if (!isExplored(w, p, x, y)) continue;
    const dx = x - tile(cols.posX[home]!);
    const dy = y - tile(cols.posY[home]!);
    out.push({ side, slot, x, y, d: dx * dx + dy * dy });
  }
  return out.sort((a, b) => a.d - b.d || a.side - b.side);
}

/** Whether it lies on this side's own way: no one else starts much nearer to it. */
function isNear(c: Side, k: Known): boolean {
  const { w, p } = c;
  const from = (q: number): number => {
    const s = w.terrain.starts[q]!;
    return (s.x - k.x) * (s.x - k.x) + (s.y - k.y) * (s.y - k.y);
  };
  const own = from(p);
  // Squares of distances, so the share is squared too.
  return w.terrain.starts.every((_, q) => q === p || q >= w.playerCount || from(q) * 1_000_000 >= own * NEIGHBOUR_MILLI * NEIGHBOUR_MILLI);
}

/** The city-state to take next: one it is at war with already, else the nearest that is its to take and on its own land. */
function prey(c: Side): Known | null {
  const { w, p, home } = c;
  if (w.stateCount === 0 || home < 0) return null;
  const all = known(c);
  const begun = all.find((k) => atWar(w.sides, p, k.side));
  if (begun) return begun;
  const land = landAround(w, tile(w.cols.posX[home]!), tile(w.cols.posY[home]!));
  return all.find((k) => isNear(c, k) && landAround(w, k.x, k.y) === land) ?? null;
}

/**
 * At war with a city-state, or a city it has taken is still settling: a storm
 * costs about half of an army, so the next war of its own choosing waits.
 */
export function hasHandsFull(c: Pick<Ctx, 'w' | 'p'>): boolean {
  const { w, p } = c;
  for (let side = firstStateSide(w); side <= w.playerCount + w.stateCount; side++) if (atWar(w.sides, p, side)) return true;
  return citySlots(w, p).some((s) => w.cols.conquest[s]! > 0);
}

/** It is about to take a city-state, so it raises an army and engines as if for a war. */
export function preparesStorm(c: Side): boolean {
  return c.w.stateCount > 0 && c.w.tick >= c.options.stateFromTicks - STORM_NOTICE_TICKS && prey(c) !== null;
}

/** An enemy city of another player in sight: the army has work there already. */
function inBattle(w: World, p: number): boolean {
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isCityCentre(w, s) && w.cols.owner[s]! < w.playerCount && atWar(w.sides, p, w.cols.owner[s]!) && isVisible(w, p, tile(w.cols.posX[s]!), tile(w.cols.posY[s]!))) return true;
  }
  return false;
}

/** The city-state the waiting soldiers can take now, and those of them who go; null while they are too few. */
export function stormTarget(c: Ctx, ready: readonly number[]): { readonly side: number; readonly x: number; readonly y: number; readonly units: readonly number[] } | null {
  const { w, p, options, memory } = c;
  if (w.stateCount === 0 || w.tick < options.stateFromTicks) return null;
  const k = prey(c);
  if (!k || inBattle(w, p) || (!atWar(w.sides, p, k.side) && checkDeclareWar(w, p, k.side) !== 'ok')) return null;
  const land = landRegionNear(w, k.x, k.y);
  const units = ready.filter((h) => !isShip(w, slotOf(h)) && unitRegion(w, slotOf(h)) === land);
  const engines = units.filter((h) => {
    const kind = UNIT_KINDS[w.cols.kind[slotOf(h)]!]!;
    return kind.unitClass === 'siege' && kind.troopsFirst !== true;
  }).length;
  const need = guardsWanted(w, k.side) * (STORM_MILLI + (memory.storms.get(k.side) ?? 0) * STORM_AGAIN_MILLI);
  if (engines < STORM_ENGINES || (units.length - engines) * 1000 < need) return null;
  return { side: k.side, x: w.cols.posX[k.slot]!, y: w.cols.posY[k.slot]!, units };
}

/** Sends the storm: war first if there is none, then everyone at the city. */
export function storm(c: Ctx, target: NonNullable<ReturnType<typeof stormTarget>>): void {
  const { w, p, out, memory } = c;
  if (!atWar(w.sides, p, target.side)) out.push({ kind: 'declareWar', units: [], target: target.side });
  out.push({ kind: 'attackMove', units: [...target.units], x: target.x, y: target.y });
  memory.storms.set(target.side, (memory.storms.get(target.side) ?? 0) + 1);
}

/** Makes and keeps as many friends as its level seeks, with Wealth it can spare; never the city it means to take. */
export function giftManager(c: Ctx): void {
  const { w, p, options, out, reserve } = c;
  if (w.stateCount === 0 || c.saving || w.sides.age[p]! < 1 || w.tick >= LAST_GIFTS_TICKS) return;
  const taking = preparesStorm(c) ? prey(c)?.side : undefined;
  const worth = (side: number): number => WORTH.indexOf(CITY_STATES[w.sides.cityState[side]! - 1]!.power.kind);
  // Those it has begun with come first, then the powers it would rather have, then the nearest.
  const friends = known(c)
    .filter((k) => k.side !== taking && !atWar(w.sides, p, k.side))
    .sort((a, b) => Number(standingWith(w, p, b.side) > 0) - Number(standingWith(w, p, a.side) > 0) || worth(a.side) - worth(b.side) || a.d - b.d || a.side - b.side)
    .slice(0, options.stateFriends);
  for (const k of friends) {
    if (standingWith(w, p, k.side) >= CITY_STATE.friendAt + FRIEND_MARGIN || checkGift(w, p, k.side) !== 'ok') continue;
    const price = giftPrice(w, k.side).map((v, i) => (v > 0 ? v + GIFT_CUSHION + (reserve?.[i] ?? 0) : 0));
    if (!canAfford(w.sides, p, price)) continue;
    out.push({ kind: 'sendGift', units: [], target: k.side });
    return;
  }
}
