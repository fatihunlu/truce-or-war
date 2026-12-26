/**
 * Citizen tasks: walk to a building, then construct, repair or work there.
 * Builders and repairers stand on the ring of tiles around the footprint.
 * Gathering output is applied by the economy system (economy.ts).
 */
import { ECONOMY, UNIT_KINDS } from '@truce-or-war/content';
import { C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { type Handle } from '../ecs/entities.js';
import { FX_ONE } from '../math/fixed.js';
import { tileCenter } from '../nav/grid.js';
import { orderMove } from '../nav/orders.js';
import { approachTile, buildingSlot, constructionHp, distanceToFootprint, isComplete, kindOf, maxHp } from '../buildings/buildings.js';
import { onBuildingComplete } from './territory.js';
import type { World } from '../world.js';

export const TASK_NONE = 0;
export const TASK_BUILD = 1;
export const TASK_REPAIR = 2;
export const TASK_GATHER = 3;
/** A fishing boat fishing for its Harbor (decision 0069; systems/fishing.ts). */
export const TASK_FISH = 4;
/** A missionary winning over an enemy soldier, its handle in taskTarget and its progress in idleTicks (decision 0084; systems/religion.ts). */
export const TASK_WIN_OVER = 5;

/** Re-issue the walk to the building at most this often while not adjacent. */
const RETRY_TICKS = 20;
/** Within this Chebyshev distance of the footprint a citizen can work on it. */
const REACH = FX_ONE;

export function isCitizen(w: World, slot: number): boolean {
  return w.entities.alive[slot] === 1 && (w.cols.mask[slot]! & C_UNIT) !== 0 && UNIT_KINDS[w.cols.kind[slot]!]?.role === 'citizen';
}

/** True while a citizen has gone inside a building that shelters its workers. */
export function isSheltered(w: World, slot: number): boolean {
  const c = w.cols;
  if (c.task[slot] !== TASK_GATHER || (c.mask[slot]! & C_MOVING) !== 0) return false;
  const b = buildingSlot(w, c.taskTarget[slot]!);
  return b >= 0 && isComplete(w, b) && kindOf(w, b).workersInside === true && c.owner[b] === c.owner[slot] && distanceToFootprint(w, b, c.posX[slot]!, c.posY[slot]!) <= REACH;
}

/** Workers currently assigned to a building (walking or working). */
export function assignedWorkers(w: World, target: Handle): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.task[s] === TASK_GATHER && c.taskTarget[s] === target) n++;
  }
  return n;
}

/** The task a citizen sent to this building should take on, or TASK_NONE. */
export function taskFor(w: World, bslot: number, target: Handle): number {
  if (!isComplete(w, bslot)) return TASK_BUILD;
  const k = kindOf(w, bslot);
  if (w.cols.hp[bslot]! < maxHp(w, bslot)) return TASK_REPAIR;
  if (k.workers && assignedWorkers(w, target) < k.workers.max) return TASK_GATHER;
  return TASK_NONE;
}

/**
 * Claims a work tile on the ring around the building that no other citizen
 * working there holds, nearest to this citizen; falls back to the nearest
 * tile when every ring tile is taken.
 */
function claimSpot(w: World, slot: number, bslot: number): number {
  const c = w.cols;
  const target = c.taskTarget[slot]!;
  const taken = new Set<number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (s !== slot && w.entities.alive[s] === 1 && c.taskTarget[s] === target && c.workSpot[s]! > 0) taken.add(c.workSpot[s]! - 1);
  }
  let t = approachTile(w, bslot, c.posX[slot]!, c.posY[slot]!, taken);
  if (t < 0) t = approachTile(w, bslot, c.posX[slot]!, c.posY[slot]!);
  c.workSpot[slot] = t + 1;
  return t;
}

function walkTo(w: World, slot: number, bslot: number): void {
  const c = w.cols;
  let t = c.workSpot[slot]! - 1;
  // Re-claim when there is no spot yet or it became blocked (a new building).
  if (t < 0 || w.nav.grid.cost[t] === 0) t = claimSpot(w, slot, bslot);
  if (t < 0) return;
  const x = t % w.map.width;
  orderMove(w, [slot], tileCenter(x), tileCenter((t - x) / w.map.width));
}

/** Sets a citizen's task toward a building and starts the walk there. */
export function setTask(w: World, slot: number, task: number, target: Handle): void {
  const c = w.cols;
  const next = task === TASK_NONE ? 0 : target;
  // A spot belongs to one building: drop it when the target changes or the task ends.
  if (c.taskTarget[slot] !== next) c.workSpot[slot] = 0;
  c.task[slot] = task;
  c.taskTarget[slot] = next;
  c.idleTicks[slot] = 0;
  const bslot = buildingSlot(w, target);
  if (task !== TASK_NONE && bslot >= 0) walkTo(w, slot, bslot);
}

/** Sends citizens (slots, already validated as the player's) to work on a building. */
export function assignWork(w: World, unitSlots: readonly number[], target: Handle): void {
  const bslot = buildingSlot(w, target);
  if (bslot < 0) return;
  for (const s of [...unitSlots].sort((a, b) => a - b)) {
    if (!isCitizen(w, s)) continue;
    setTask(w, s, taskFor(w, bslot, target), target);
  }
}

export function clearTask(w: World, slot: number): void {
  w.cols.task[slot] = TASK_NONE;
  w.cols.taskTarget[slot] = 0;
  w.cols.workSpot[slot] = 0;
  w.cols.idleTicks[slot] = 0;
}

/** Failed walks before a citizen gives up a task it cannot reach. */
const GIVE_UP_RETRIES = 4;

/** Per-tick builder count per building slot (scratch, never hashed). */
const builderScratch = new WeakMap<World, Uint8Array>();

export function taskSystem(w: World): void {
  const c = w.cols;
  let builders = builderScratch.get(w);
  if (!builders) {
    builders = new Uint8Array(w.entities.capacity);
    builderScratch.set(w, builders);
  }
  builders.fill(0);

  for (let s = 0; s < w.entities.highWater; s++) {
    const task = c.task[s]!;
    // Fishing is run by the fishing system, winning over by the religion system.
    if (task === TASK_NONE || task === TASK_FISH || task === TASK_WIN_OVER || w.entities.alive[s] !== 1) continue;
    const target = c.taskTarget[s]!;
    const b = buildingSlot(w, target);
    if (b < 0 || c.owner[b] !== c.owner[s]) {
      clearTask(w, s);
      continue;
    }

    if (distanceToFootprint(w, b, c.posX[s]!, c.posY[s]!) > REACH) {
      // Not there yet: keep walking, re-issuing the walk if it stopped short.
      // After several failed walks the building is unreachable from here: give up.
      if ((c.mask[s]! & C_MOVING) === 0 && c.idleTicks[s]! >= RETRY_TICKS * GIVE_UP_RETRIES) {
        clearTask(w, s);
        continue;
      }
      if ((c.mask[s]! & C_MOVING) === 0) {
        // Counts only ticks spent standing short of the building.
        if (c.idleTicks[s]! % RETRY_TICKS === 0) walkTo(w, s, b);
        c.idleTicks[s] = (c.idleTicks[s]! + 1) & 0xffff;
      }
      continue;
    }
    // Within reach but still walking to the claimed spot: arrive first, then work.
    if ((c.mask[s]! & C_MOVING) !== 0) continue;
    c.idleTicks[s] = 0;

    const k = kindOf(w, b);
    if (task === TASK_BUILD) {
      if ((c.mask[b]! & C_COMPLETE) !== 0) {
        setTask(w, s, taskFor(w, b, target), target);
        continue;
      }
      if (builders[b]! >= ECONOMY.maxBuilders) continue;
      builders[b] = builders[b]! + 1;
      c.progress[b] = c.progress[b]! + 1;
      if (c.progress[b]! >= k.buildTicks) {
        c.progress[b] = k.buildTicks;
        c.mask[b] = c.mask[b]! | C_COMPLETE;
        c.hp[b] = maxHp(w, b);
        onBuildingComplete(w, b);
      } else {
        c.hp[b] = Math.max(c.hp[b]!, constructionHp(w, b, c.progress[b]!));
      }
    } else if (task === TASK_REPAIR) {
      if (c.hp[b]! >= maxHp(w, b)) {
        setTask(w, s, taskFor(w, b, target), target);
        continue;
      }
      c.hp[b] = Math.min(maxHp(w, b), c.hp[b]! + ECONOMY.repairPerTick);
    }
    // TASK_GATHER: output is computed by the economy system.
  }
}
