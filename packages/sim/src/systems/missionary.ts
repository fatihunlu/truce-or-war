/**
 * Missionaries (decision 0084). Two skills, opened by the side's best temple:
 *
 * - Gather intelligence: the missionary leaves the map for another side and,
 *   after a time set by the temple, comes back with that side's soldiers and
 *   their strength, or is caught. The chance to come back is fixed when it
 *   leaves, from the temple, the lead in ages and the size of the target's
 *   army, and drawn when it is due from the `religion` stream. A caught
 *   missionary is lost; the side that caught it is told, and the two sides'
 *   relation score drops.
 * - Win over: at war, the missionary walks up to an enemy soldier and stands
 *   near it; if neither falls nor walks away for long enough, the soldier
 *   changes sides. Enemy clergy close to the soldier slow it.
 */
import { CLERGY, CLERGY_KIND, MISSIONARY, MISSIONARY_KIND, UNIT_KINDS, canBeWonOver } from '@truce-or-war/content';
import { C_BUILDING, C_CARRIED, C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv } from '../math/fixed.js';
import { rngChance } from '../math/rng.js';
import { spiralPassable, tileCenter } from '../nav/grid.js';
import { citySlots } from '../buildings/cities.js';
import { MISSION_SLOTS, RELATION_WIDTH, atWar } from '../sides.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { despawn, spawnUnit, type World } from '../world.js';
import { clearOrders, commandMove, stopMoving } from './combat.js';
import { adjust, allied } from './diplomacy.js';
import { TEMPLE_KIND, bestTempleLevel } from './religion.js';
import { TASK_WIN_OVER, clearTask, setTask } from './tasks.js';

export const FAITH_CODES = ['ok', 'faith.notMissionary', 'faith.templeLevel', 'faith.target', 'faith.away', 'faith.notAtWar', 'faith.cannotWinOver', 'faith.wait'] as const;
export type FaithCode = (typeof FAITH_CODES)[number];

/** A missionary walking up to its soldier re-aims at it this often. */
const CHASE_TICKS = 10;
/** Progress per tick of winning over, unguarded; enemy clergy near the soldier make it MISSIONARY.guardedMilli of this. */
const STEP = 10;

/** Missionaries the side may have, those away and in training included: one per finished temple. */
export function missionaryLimit(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || c.kind[s] !== TEMPLE_KIND) continue;
    if ((c.mask[s]! & (C_BUILDING | C_COMPLETE)) === (C_BUILDING | C_COMPLETE)) n += MISSIONARY.perTemple;
  }
  return n;
}

/** Missionaries the side has away on a mission. */
export function missionsAway(w: World, player: number): number {
  let n = 0;
  for (let i = 0; i < MISSION_SLOTS; i++) if (w.sides.mission[player * MISSION_SLOTS + i] !== 0) n++;
  return n;
}

/** Slot of an own missionary on the map, or -1. */
function missionarySlot(w: World, player: number, unit: number): number {
  if (!Number.isInteger(unit) || !isAlive(w.entities, unit)) return -1;
  const s = slotOf(unit);
  const c = w.cols;
  return (c.mask[s]! & C_UNIT) !== 0 && c.owner[s] === player && c.kind[s] === MISSIONARY_KIND ? s : -1;
}

/** Whether a side still stands: it holds a city. */
function stands(w: World, player: number): boolean {
  return player >= 0 && player < w.playerCount && citySlots(w, player).length > 0;
}

/** The target's soldiers (on the map and aboard) and their strength, the sum of their prices. */
export function armyOf(w: World, player: number): { soldiers: number; strength: number } {
  const c = w.cols;
  let soldiers = 0;
  let strength = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || (c.mask[s]! & (C_UNIT | C_CARRIED)) === 0) continue;
    const k = UNIT_KINDS[c.kind[s]!];
    if (k?.role !== 'military') continue;
    soldiers++;
    for (const v of Object.values(k.cost)) strength += v ?? 0;
  }
  return { soldiers, strength };
}

/** The chance, per mille, that a missionary of `player` sent now to `target` comes back. */
export function returnOdds(w: World, player: number, target: number): number {
  const b = MISSIONARY.back;
  const level = bestTempleLevel(w, player);
  const lead = Math.min(2, Math.max(-2, w.sides.age[player]! - w.sides.age[target]!));
  const crowd = Math.min(b.soldiersMax, Math.max(0, armyOf(w, target).soldiers - b.freeSoldiers) * b.perSoldier);
  const odds = b.base + b.perLevel * Math.max(0, level - MISSIONARY.intelLevel) + b.perAgeLead * lead - crowd;
  return Math.min(b.max, Math.max(b.min, odds));
}

/** Why the missionary `unit` cannot go to gather intelligence on side `target`, or 'ok'. */
export function checkGatherIntel(w: World, player: number, unit: number, target: number): FaithCode {
  if (missionarySlot(w, player, unit) < 0) return 'faith.notMissionary';
  return intelCode(w, player, target);
}

/** The same without a missionary in mind: whether the side could send one to `target` now. */
export function intelCode(w: World, player: number, target: number): FaithCode {
  if (bestTempleLevel(w, player) < MISSIONARY.intelLevel) return 'faith.templeLevel';
  if (!Number.isInteger(target) || target === player || !stands(w, target) || allied(w.sides, player, target)) return 'faith.target';
  if (missionsAway(w, player) >= MISSION_SLOTS) return 'faith.away';
  return 'ok';
}

/** Sends each missionary in `units` that can go to gather intelligence on `target`: it leaves the map. */
export function gatherIntel(w: World, player: number, units: readonly number[], target: number): void {
  for (const h of units) {
    if (checkGatherIntel(w, player, h, target) !== 'ok') continue;
    const sides = w.sides;
    let i = 0;
    while (sides.mission[player * MISSION_SLOTS + i] !== 0) i++;
    const at = player * MISSION_SLOTS + i;
    sides.mission[at] = target + 1;
    sides.missionBack[at] = w.tick + MISSIONARY.intelTicks[bestTempleLevel(w, player)]!;
    sides.missionOdds[at] = returnOdds(w, player, target);
    despawn(w, h);
  }
}

/** Why the missionary `unit` cannot set out to win over the unit `target`, or 'ok'. */
export function checkWinOver(w: World, player: number, unit: number, target: number): FaithCode {
  const s = missionarySlot(w, player, unit);
  if (s < 0) return 'faith.notMissionary';
  if (bestTempleLevel(w, player) < MISSIONARY.winOverLevel) return 'faith.templeLevel';
  if (!Number.isInteger(target) || !isAlive(w.entities, target) || (w.cols.mask[slotOf(target)]! & C_UNIT) === 0) return 'faith.cannotWinOver';
  const t = slotOf(target);
  if (!atWar(w.sides, player, w.cols.owner[t]!)) return 'faith.notAtWar';
  if (!canBeWonOver(w.cols.kind[t]!)) return 'faith.cannotWinOver';
  if (w.cols.cooldown[s]! > 0) return 'faith.wait';
  return 'ok';
}

/** Sets each missionary in `units` that can go to win over `target`: it walks up to it, then works on it. */
export function winOver(w: World, player: number, units: readonly number[], target: number): void {
  const c = w.cols;
  for (const h of units) {
    if (checkWinOver(w, player, h, target) !== 'ok') continue;
    const s = slotOf(h);
    clearOrders(w, s);
    setTask(w, s, TASK_WIN_OVER, target);
    commandMove(w, [s], c.posX[slotOf(target)]!, c.posY[slotOf(target)]!, false, false);
  }
}

const near = (w: World, a: number, b: number, reach: number): boolean => {
  const dx = w.cols.posX[a]! - w.cols.posX[b]!;
  const dy = w.cols.posY[a]! - w.cols.posY[b]!;
  return dx * dx + dy * dy <= reach * reach;
};

/** Whether a clergy of the soldier's own side stands close to it. */
function guarded(w: World, t: number): boolean {
  const c = w.cols;
  const reach = CLERGY.reachTiles * FX_ONE;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0 && c.kind[s] === CLERGY_KIND && c.owner[s] === c.owner[t] && near(w, s, t, reach)) return true;
  }
  return false;
}

/** The soldier at `t` goes over to `player`: it stops what it was doing and keeps its wounds, within its new side's full health. */
function changeSides(w: World, player: number, t: number): void {
  const c = w.cols;
  const from = c.owner[t]!;
  stopMoving(w, t);
  clearOrders(w, t);
  clearTask(w, t);
  c.owner[t] = player;
  c.hp[t] = Math.min(c.hp[t]!, unitMaxHp(w, player, c.kind[t]!));
  w.sides.wonOver[player] = (w.sides.wonOver[player]! + 1) & 0xffff;
  w.sides.wonAway[from] = (w.sides.wonAway[from]! + 1) & 0xffff;
}

function winOverStep(w: World, s: number): void {
  const c = w.cols;
  const player = c.owner[s]!;
  const target = c.taskTarget[s]!;
  const level = bestTempleLevel(w, player);
  const t = isAlive(w.entities, target) ? slotOf(target) : -1;
  if (t < 0 || (c.mask[t]! & C_UNIT) === 0 || !atWar(w.sides, player, c.owner[t]!) || !canBeWonOver(c.kind[t]!) || level < MISSIONARY.winOverLevel) {
    clearTask(w, s);
    return;
  }
  if (!near(w, s, t, floorDiv(MISSIONARY.winOverMilli * FX_ONE, 1000))) {
    // Once begun, the soldier walking off breaks it; before, the missionary walks up.
    if (c.idleTicks[s]! > 0) {
      clearTask(w, s);
      return;
    }
    if ((c.mask[s]! & C_MOVING) === 0 || w.tick % CHASE_TICKS === 0) commandMove(w, [s], c.posX[t]!, c.posY[t]!, false, false);
    return;
  }
  stopMoving(w, s);
  const step = guarded(w, t) ? floorDiv(STEP * MISSIONARY.guardedMilli, 1000) : STEP;
  const done = MISSIONARY.winOverTicks[level]! * STEP;
  c.idleTicks[s] = Math.min(done, c.idleTicks[s]! + Math.max(1, step));
  if (c.idleTicks[s]! < done) return;
  changeSides(w, player, t);
  clearTask(w, s);
  c.cooldown[s] = MISSIONARY.waitTicks;
}

/** A missionary back from its mission walks out of its capital (or its first city); with no city left it is lost. */
function comeBack(w: World, player: number): void {
  const cities = citySlots(w, player);
  const city = cities[0];
  if (city === undefined) return;
  const c = w.cols;
  const t = spiralPassable(w.nav.grid, c.tileX[city]! + 2, c.tileY[city]! + 5, 1, 10)[0];
  if (t === undefined) return;
  const x = t % w.map.width;
  spawnUnit(w, { kind: MISSIONARY_KIND, owner: player, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: unitSpeed(w, player, MISSIONARY_KIND) });
}

function missionsDue(w: World): void {
  const sides = w.sides;
  for (let p = 0; p < w.playerCount; p++) {
    for (let i = 0; i < MISSION_SLOTS; i++) {
      const at = p * MISSION_SLOTS + i;
      if (sides.mission[at] === 0 || w.tick < sides.missionBack[at]!) continue;
      const target = sides.mission[at]! - 1;
      sides.mission[at] = 0;
      if (rngChance(w.rng, 'religion', sides.missionOdds[at]!, 1000)) {
        const army = armyOf(w, target);
        const r = p * RELATION_WIDTH + target;
        sides.intelAt[r] = w.tick + 1;
        sides.intelSoldiers[r] = Math.min(0xffff, army.soldiers);
        sides.intelStrength[r] = army.strength;
        sides.intelAge[r] = sides.age[target]!;
        comeBack(w, p);
        continue;
      }
      sides.caughtFrom[target] = p + 1;
      sides.caughtSeq[target] = (sides.caughtSeq[target]! + 1) & 0xffff;
      sides.lostTo[p] = target + 1;
      sides.lostSeq[p] = (sides.lostSeq[p]! + 1) & 0xffff;
      adjust(sides, p, target, -MISSIONARY.relationDrop);
    }
  }
}

export function missionarySystem(w: World): void {
  missionsDue(w);
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.task[s] === TASK_WIN_OVER && (c.mask[s]! & C_UNIT) !== 0) winOverStep(w, s);
  }
}
