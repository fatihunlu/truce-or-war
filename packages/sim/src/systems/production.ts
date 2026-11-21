/**
 * Unit production: queues on buildings that train units, the population
 * cap and terraced unit prices.
 *
 * Price is paid and population reserved when an entry is queued; cancelling
 * refunds the unit's base cost (never more than was paid).
 *
 * One entry can yield a batch of 1-3 soldiers, by the side's nation and age
 * when it was queued. A queue value is `kind + 1 + 64 * (batch - 1)`.
 */
import { BUILDING_KINDS, ECONOMY, UNIT_KINDS } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_UNIT, type Columns } from '../ecs/columns.js';
import { tileCenter, spiralPassable } from '../nav/grid.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import { buildingSlot, kindOf } from '../buildings/buildings.js';
import { cityOutputMilli, isAssimilating } from '../buildings/cities.js';
import { batchCostMilli, batchSize, batchTicks, unitAge, unitSpeed } from '../units/stats.js';
import { spawnUnit, type World } from '../world.js';
import { slotOf } from '../ecs/entities.js';
import { FX_ONE } from '../math/fixed.js';
import { commandExplore, commandMove } from './combat.js';
import { TASK_NONE, setTask, taskFor } from './tasks.js';

export const QUEUE_COLUMNS = ['q0', 'q1', 'q2', 'q3', 'q4'] as const;
if (ECONOMY.queueLength > QUEUE_COLUMNS.length) throw new Error('content: queueLength exceeds queue columns');

function queueAt(c: Columns, slot: number, i: number): number {
  return c[QUEUE_COLUMNS[i]!][slot]!;
}

function setQueueAt(c: Columns, slot: number, i: number, v: number): void {
  c[QUEUE_COLUMNS[i]!][slot] = v;
}

const BATCH_STEP = 64;
if (UNIT_KINDS.length >= BATCH_STEP) throw new Error('content: too many unit kinds for the queue encoding');

function entryKind(v: number): number {
  return ((v - 1) % BATCH_STEP);
}

function entryBatch(v: number): number {
  return Math.floor((v - 1) / BATCH_STEP) + 1;
}

export function queueLength(w: World, slot: number): number {
  let n = 0;
  while (n < ECONOMY.queueLength && queueAt(w.cols, slot, n) !== 0) n++;
  return n;
}

/** Unit kinds queued at a building, in order. */
export function queueKinds(w: World, slot: number): number[] {
  return Array.from({ length: queueLength(w, slot) }, (_, i) => entryKind(queueAt(w.cols, slot, i)));
}

/** Soldiers per queued entry, in order. */
export function queueBatches(w: World, slot: number): number[] {
  return Array.from({ length: queueLength(w, slot) }, (_, i) => entryBatch(queueAt(w.cols, slot, i)));
}

/** Ticks the entry at the front of a building's queue takes. */
export function frontTicks(w: World, slot: number): number {
  const v = w.cols.q0[slot]!;
  return v === 0 ? 1 : batchTicks(entryKind(v), entryBatch(v));
}

/** Population in use: living units plus everything queued. */
export function popUsed(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player) continue;
    if ((c.mask[s]! & C_UNIT) !== 0) n += UNIT_KINDS[c.kind[s]!]?.pop ?? 0;
    else if ((c.mask[s]! & C_BUILDING) !== 0) {
      for (let i = 0; i < queueLength(w, s); i++) {
        const v = queueAt(c, s, i);
        n += (UNIT_KINDS[entryKind(v)]?.pop ?? 0) * entryBatch(v);
      }
    }
  }
  return n;
}

export function popCap(w: World, player: number): number {
  return Math.min(w.sides.popCap[player]!, ECONOMY.maxPopCap);
}

/** Units of a kind a side owns or has queued (the terraced-price count). */
function unitCount(w: World, player: number, kind: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player) continue;
    if ((c.mask[s]! & C_UNIT) !== 0 && c.kind[s] === kind) n++;
    else if ((c.mask[s]! & C_BUILDING) !== 0) {
      for (let i = 0; i < queueLength(w, s); i++) {
        const v = queueAt(c, s, i);
        if (entryKind(v) === kind) n += entryBatch(v);
      }
    }
  }
  return n;
}

/** Price of one production (a whole batch) of `kind` for the side now. */
export function unitPrice(w: World, player: number, kind: number): number[] {
  const k = UNIT_KINDS[kind]!;
  const milli = batchCostMilli(batchSize(w, player, kind));
  return terracedCost(k.cost, unitCount(w, player, kind), k.terraceMilli).map((v) => Math.floor((v * milli) / 1000));
}

/** Base price of a batch (no terrace): what cancelling refunds. */
function basePrice(kind: number, batch: number): number[] {
  const milli = batchCostMilli(batch);
  return terracedCost(UNIT_KINDS[kind]!.cost, 0, 0).map((v) => Math.floor((v * milli) / 1000));
}

export const TRAIN_CODES = ['ok', 'train.notTrainable', 'train.age', 'train.queueFull', 'train.popCap', 'train.cannotAfford'] as const;
export type TrainCode = (typeof TRAIN_CODES)[number];

/** Why one more unit of `kind` cannot be queued at a building, or 'ok'. */
export function checkTrain(w: World, player: number, building: number, kind: number): TrainCode {
  const b = buildingSlot(w, building);
  const unit = UNIT_KINDS[kind];
  if (b < 0 || !unit || w.cols.owner[b] !== player || (w.cols.mask[b]! & C_COMPLETE) === 0) return 'train.notTrainable';
  if (!(kindOf(w, b).trains ?? []).includes(unit.id)) return 'train.notTrainable';
  if (unitAge(kind) > w.sides.age[player]!) return 'train.age';
  if (queueLength(w, b) >= ECONOMY.queueLength) return 'train.queueFull';
  if (popUsed(w, player) + unit.pop * batchSize(w, player, kind) > popCap(w, player)) return 'train.popCap';
  if (!canAfford(w.sides, player, unitPrice(w, player, kind))) return 'train.cannotAfford';
  return 'ok';
}

/** Queues up to `count` units; stops at the first one that cannot be queued. */
export function train(w: World, player: number, building: number, kind: number, count: number): number {
  let queued = 0;
  for (let i = 0; i < count && i < ECONOMY.queueLength; i++) {
    if (checkTrain(w, player, building, kind) !== 'ok') break;
    const b = buildingSlot(w, building);
    pay(w.sides, player, unitPrice(w, player, kind));
    setQueueAt(w.cols, b, queueLength(w, b), kind + 1 + BATCH_STEP * (batchSize(w, player, kind) - 1));
    queued++;
  }
  return queued;
}

export function cancelTrain(w: World, player: number, building: number, index: number): void {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player) return;
  const len = queueLength(w, b);
  if (!Number.isInteger(index) || index < 0 || index >= len) return;
  const v = queueAt(w.cols, b, index);
  refund(w.sides, player, basePrice(entryKind(v), entryBatch(v)));
  for (let i = index; i < len - 1; i++) setQueueAt(w.cols, b, i, queueAt(w.cols, b, i + 1));
  setQueueAt(w.cols, b, len - 1, 0);
  if (index === 0) w.cols.qProgress[b] = 0;
}

/**
 * Sets or clears (x = y = 0) the rally point of an own building that trains
 * units. `target` is kept only when it is an own building; otherwise the
 * point is plain ground. Positions are clamped inside the map.
 */
export function setRally(w: World, player: number, building: number, x: number, y: number, target: number): void {
  const b = buildingSlot(w, building);
  const c = w.cols;
  if (b < 0 || c.owner[b] !== player || !kindOf(w, b).trains || !Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(target)) return;
  if (x === 0 && y === 0) {
    c.rallyX[b] = 0;
    c.rallyY[b] = 0;
    c.rallyTarget[b] = 0;
    return;
  }
  const t = buildingSlot(w, target);
  c.rallyX[b] = Math.min(Math.max(x, 1), w.map.width * FX_ONE - 1);
  c.rallyY[b] = Math.min(Math.max(y, 1), w.map.height * FX_ONE - 1);
  c.rallyTarget[b] = t >= 0 && t !== b && c.owner[t] === player ? target : 0;
}

export function hasRally(w: World, b: number): boolean {
  return w.cols.rallyX[b] !== 0 || w.cols.rallyY[b] !== 0;
}

/**
 * Sends a unit fresh out of building `b` to its rally point: citizens start
 * work at a rally building that still needs them, everyone else (and citizens
 * it cannot take) walks to the point. Without a rally point, scouts explore.
 */
function sendToRally(w: World, b: number, slot: number): void {
  const c = w.cols;
  const role = UNIT_KINDS[c.kind[slot]!]!.role;
  if (!hasRally(w, b)) {
    if (role === 'scout') commandExplore(w, slot);
    return;
  }
  const target = c.rallyTarget[b]!;
  const t = target !== 0 ? buildingSlot(w, target) : -1;
  if (role === 'citizen' && t >= 0 && c.owner[t] === c.owner[slot]) {
    const task = taskFor(w, t, target);
    if (task !== TASK_NONE) {
      setTask(w, slot, task, target);
      return;
    }
  }
  commandMove(w, [slot], c.rallyX[b]!, c.rallyY[b]!, false, false);
}

/** Spawns finished units on open tiles next to the building, and sends them to its rally point. */
function release(w: World, b: number, kind: number, count: number): void {
  const c = w.cols;
  const size = kindOf(w, b).size;
  const owner = c.owner[b]!;
  const spots = spiralPassable(w.nav.grid, c.tileX[b]! + Math.floor(size / 2), c.tileY[b]! + size, count, 8);
  for (let i = 0; i < count; i++) {
    const t = spots[i % Math.max(1, spots.length)];
    if (t === undefined) return;
    const x = t % w.map.width;
    const h = spawnUnit(w, { kind, owner, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: unitSpeed(w, owner, kind) });
    if (h !== 0) sendToRally(w, b, slotOf(h));
  }
}

export function productionSystem(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    const front = c.q0[s]!;
    if (front === 0 || !BUILDING_KINDS[c.kind[s]!]?.trains || isAssimilating(w, s)) continue;
    // An unsettled city trains slower: progress on that share of ticks.
    const output = cityOutputMilli(w, s);
    if (output < 1000 && Math.floor(((w.tick + 1) * output) / 1000) === Math.floor((w.tick * output) / 1000)) continue;
    const kind = entryKind(front);
    const batch = entryBatch(front);
    c.qProgress[s] = c.qProgress[s]! + 1;
    if (c.qProgress[s]! < batchTicks(kind, batch)) continue;
    c.qProgress[s] = 0;
    const len = queueLength(w, s);
    for (let i = 0; i < len - 1; i++) setQueueAt(c, s, i, queueAt(c, s, i + 1));
    setQueueAt(c, s, len - 1, 0);
    release(w, s, kind, batch);
  }
}
