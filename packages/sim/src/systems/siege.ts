/**
 * Siege (decision 0072): the Siege Workshop's levels, engines that set up
 * before they shoot, shots in flight, and field repair.
 *
 * - Workshop levels (content BUILDING_UPGRADES.siege_workshop) take time
 *   and price off what is trained there. Field repair and heavy shot are for
 *   the whole side: the side's best Workshop counts.
 * - An engine with `deployTicks` (the Trebuchet) sets up while it stands with
 *   a target in reach, and shoots only once set up. Asked to move, it packs
 *   up first; it does not move while the `deploy` column is not 0.
 * - Shots of engines with `flightTicks` are kept in `w.shots` and land later,
 *   where the target stood when they were loosed (systems/combat.ts lands them).
 * - Field repair: every SIEGE.repairEveryTicks, idle engines on their own
 *   side's land mend a share of their full hit points.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, SIEGE, UNIT_KINDS, type BuildingUpgradeLevel } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING, C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { floorDiv } from '../math/fixed.js';
import { tileOfFx } from '../nav/grid.js';
import { batchTicks, powerOf, unitMaxHp } from '../units/stats.js';
import type { World } from '../world.js';

export const SIEGE_WORKSHOP_KIND = BUILDING_KINDS.findIndex((b) => b.id === 'siege_workshop');

/** `deploy` values from here up mean packing up, with (value - DEPLOY_PACKING) ticks left. */
export const DEPLOY_PACKING = 1000;

/**
 * A shot in flight: tick it lands, owner, attacker's unit kind, damage, the
 * landing spot (Q16.16 tiles), and the handle of what it was aimed at.
 */
export const SHOT_STRIDE = 7;
export const SHOT_LAND = 0;
export const SHOT_OWNER = 1;
export const SHOT_KIND = 2;
export const SHOT_DAMAGE = 3;
export const SHOT_X = 4;
export const SHOT_Y = 5;
export const SHOT_TARGET = 6;

const PATHS = BUILDING_KINDS.map((k) => BUILDING_UPGRADES[k.id] ?? []);

/* --------------------------------------------------------- Workshop levels */

/** The levels a building has done on its path (empty before the first). */
function levelsDone(w: World, b: number): readonly BuildingUpgradeLevel[] {
  const path = PATHS[w.cols.kind[b]!]?.[w.cols.upPath[b]! - 1];
  return path ? path.levels.slice(0, w.cols.upTier[b]!) : [];
}

type LevelField = 'trainMilli' | 'priceMilli' | 'repairMilli' | 'siegeDamageMilli';

function levelSum(w: World, b: number, field: LevelField): number {
  let sum = 0;
  for (const l of levelsDone(w, b)) sum += l[field] ?? 0;
  return sum;
}

/** Ticks one entry of `kind` takes at building `b`: its levels take some off (decision 0072). */
export function trainTicksAt(w: World, b: number, kind: number, batch: number): number {
  // Some nations train riders faster (decision 0083).
  const riders = UNIT_KINDS[kind]?.unitClass === 'cavalry' ? powerOf(w, w.cols.owner[b]!, 'cavalryTime') : 0;
  const base = Math.max(1, floorDiv(batchTicks(kind, batch) * (1000 - riders), 1000));
  const off = levelSum(w, b, 'trainMilli');
  return off > 0 ? Math.max(1, floorDiv(base * (1000 - off), 1000)) : base;
}

/** Share of training time taken off at building `b`, per mille. */
export function trainOffAt(w: World, b: number): number {
  return levelSum(w, b, 'trainMilli');
}

/** Share of the price taken off what is trained at building `b`, per mille. */
export function priceOffAt(w: World, b: number): number {
  return levelSum(w, b, 'priceMilli');
}

/** A side-wide gain of the side's best finished Workshop: the largest sum of `field` over its own levels. */
function sideBest(w: World, player: number, field: LevelField): number {
  const c = w.cols;
  let best = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || c.upTier[s] === 0) continue;
    if ((c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    best = Math.max(best, levelSum(w, s, field));
  }
  return best;
}

/** Field repair the side has: share of full hit points mended a second, per mille. */
export function sideRepairMilli(w: World, player: number): number {
  return sideBest(w, player, 'repairMilli');
}

/** Heavy shot the side has: added to its engines' damage against buildings, per mille. */
export function sideSiegeDamageMilli(w: World, player: number): number {
  return sideBest(w, player, 'siegeDamageMilli');
}

/** Damage of an engine's hit on a building, with the side's heavy shot. */
export function siegeDamageOnBuilding(w: World, player: number, damage: number): number {
  const more = sideSiegeDamageMilli(w, player);
  return more > 0 ? damage + floorDiv(damage * more, 1000) : damage;
}

/* ------------------------------------------------------------------ set-up */

/** Whether the unit is a kind that must set up before it shoots. */
export function needsSetUp(kind: number): boolean {
  return (UNIT_KINDS[kind]?.deployTicks ?? 0) > 0;
}

/** Set-up state for the digest and renderer: 0 packed, 1 setting up, 2 set up, 3 packing up. */
export function deployState(w: World, s: number): number {
  const d = w.cols.deploy[s]!;
  if (d === 0) return 0;
  if (d >= DEPLOY_PACKING) return 3;
  return d >= (UNIT_KINDS[w.cols.kind[s]!]?.deployTicks ?? 0) ? 2 : 1;
}

/**
 * Packing up, once per tick before the engine fights: a packing engine counts
 * down; one that is (or is getting) set up and has been asked to move starts
 * packing. Returns true while it is busy packing and can do nothing else.
 */
export function packStep(w: World, s: number): boolean {
  const c = w.cols;
  const d = c.deploy[s]!;
  if (d === 0) return false;
  if (d >= DEPLOY_PACKING) {
    c.deploy[s] = d - 1 === DEPLOY_PACKING ? 0 : d - 1;
    return true;
  }
  if ((c.mask[s]! & C_MOVING) === 0) return false;
  const k = UNIT_KINDS[c.kind[s]!]!;
  const set = k.deployTicks ?? 1;
  const pack = k.packTicks ?? 1;
  // Half set up packs up in half the time.
  const left = Math.max(1, d >= set ? pack : Math.ceil((d * pack) / set));
  c.deploy[s] = DEPLOY_PACKING + left;
  return true;
}

/** One tick of setting up. Returns true once the engine stands set up and may shoot. */
export function setUpStep(w: World, s: number): boolean {
  const c = w.cols;
  const set = UNIT_KINDS[c.kind[s]!]?.deployTicks ?? 0;
  if (set === 0) return true;
  const d = c.deploy[s]!;
  if (d >= set && d < DEPLOY_PACKING) return true;
  c.deploy[s] = d >= DEPLOY_PACKING ? 1 : d + 1;
  return false;
}

/* ------------------------------------------------------------------- shots */

/** Looses a shot that lands after the engine's flight time where (x, y) is now. */
export function looseShot(w: World, owner: number, kind: number, damage: number, x: number, y: number, target: number): void {
  const flight = UNIT_KINDS[kind]?.flightTicks ?? 1;
  w.shots.push(w.tick + flight, owner, kind, damage, x, y, target);
}

/* ------------------------------------------------------------ field repair */

/** Field repair (Engineers' Hall): idle engines on their own side's land mend. */
export function siegeSystem(w: World): void {
  if (w.tick % SIEGE.repairEveryTicks !== 0) return;
  const c = w.cols;
  for (let p = 0; p < w.playerCount; p++) {
    const milli = sideRepairMilli(w, p);
    if (milli <= 0) continue;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || c.owner[s] !== p) continue;
      const k = UNIT_KINDS[c.kind[s]!];
      if (k?.unitClass !== 'siege' || (c.mask[s]! & C_MOVING) !== 0 || c.order[s] !== 0 || c.target[s] !== 0) continue;
      if (w.territory[tileOfFx(c.posY[s]!) * w.map.width + tileOfFx(c.posX[s]!)] !== p) continue;
      const max = unitMaxHp(w, p, c.kind[s]!);
      if (c.hp[s]! >= max) continue;
      const mend = Math.max(1, floorDiv(max * milli * SIEGE.repairEveryTicks, 1000 * TICK_RATE));
      c.hp[s] = Math.min(max, c.hp[s]! + mend);
    }
  }
}
