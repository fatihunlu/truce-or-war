/**
 * Unit production: queues on buildings that train units, the population
 * cap and terraced unit prices.
 *
 * Price is paid and population reserved when an entry is queued; cancelling
 * refunds the unit's base cost (never more than was paid).
 */
import { BUILDING_KINDS, ECONOMY, UNIT_KINDS } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_UNIT, type Columns } from '../ecs/columns.js';
import { tileCenter, spiralPassable } from '../nav/grid.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import { buildingSlot, kindOf } from '../buildings/buildings.js';
import { kindSpeed } from '../scenario.js';
import { spawnUnit, type World } from '../world.js';

export const QUEUE_COLUMNS = ['q0', 'q1', 'q2', 'q3', 'q4'] as const;
if (ECONOMY.queueLength > QUEUE_COLUMNS.length) throw new Error('content: queueLength exceeds queue columns');

function queueAt(c: Columns, slot: number, i: number): number {
  return c[QUEUE_COLUMNS[i]!][slot]!;
}

function setQueueAt(c: Columns, slot: number, i: number, v: number): void {
  c[QUEUE_COLUMNS[i]!][slot] = v;
}

export function queueLength(w: World, slot: number): number {
  let n = 0;
  while (n < ECONOMY.queueLength && queueAt(w.cols, slot, n) !== 0) n++;
  return n;
}

/** Unit kinds queued at a building, in order. */
export function queueKinds(w: World, slot: number): number[] {
  return Array.from({ length: queueLength(w, slot) }, (_, i) => queueAt(w.cols, slot, i) - 1);
}

/** Population in use: living units plus everything queued. */
export function popUsed(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player) continue;
    if ((c.mask[s]! & C_UNIT) !== 0) n += UNIT_KINDS[c.kind[s]!]?.pop ?? 0;
    else if ((c.mask[s]! & C_BUILDING) !== 0) for (const k of queueKinds(w, s)) n += UNIT_KINDS[k]?.pop ?? 0;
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
    else if ((c.mask[s]! & C_BUILDING) !== 0) for (const k of queueKinds(w, s)) if (k === kind) n++;
  }
  return n;
}

export function unitPrice(w: World, player: number, kind: number): number[] {
  const k = UNIT_KINDS[kind]!;
  return terracedCost(k.cost, unitCount(w, player, kind), k.terraceMilli);
}

export type TrainCode = 'ok' | 'train.notTrainable' | 'train.queueFull' | 'train.popCap' | 'train.cannotAfford';

/** Why one more unit of `kind` cannot be queued at a building, or 'ok'. */
export function checkTrain(w: World, player: number, building: number, kind: number): TrainCode {
  const b = buildingSlot(w, building);
  const unit = UNIT_KINDS[kind];
  if (b < 0 || !unit || w.cols.owner[b] !== player || (w.cols.mask[b]! & C_COMPLETE) === 0) return 'train.notTrainable';
  if (!(kindOf(w, b).trains ?? []).includes(unit.id)) return 'train.notTrainable';
  if (queueLength(w, b) >= ECONOMY.queueLength) return 'train.queueFull';
  if (popUsed(w, player) + unit.pop > popCap(w, player)) return 'train.popCap';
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
    setQueueAt(w.cols, b, queueLength(w, b), kind + 1);
    queued++;
  }
  return queued;
}

export function cancelTrain(w: World, player: number, building: number, index: number): void {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player) return;
  const len = queueLength(w, b);
  if (!Number.isInteger(index) || index < 0 || index >= len) return;
  const kind = queueAt(w.cols, b, index) - 1;
  refund(w.sides, player, terracedCost(UNIT_KINDS[kind]!.cost, 0, 0));
  for (let i = index; i < len - 1; i++) setQueueAt(w.cols, b, i, queueAt(w.cols, b, i + 1));
  setQueueAt(w.cols, b, len - 1, 0);
  if (index === 0) w.cols.qProgress[b] = 0;
}

/** Spawns a finished unit on an open tile next to the building. */
function release(w: World, b: number, kind: number): void {
  const c = w.cols;
  const size = kindOf(w, b).size;
  const spots = spiralPassable(w.nav.grid, c.tileX[b]! + Math.floor(size / 2), c.tileY[b]! + size, 1, 8);
  const t = spots[0];
  if (t === undefined) return;
  const x = t % w.map.width;
  spawnUnit(w, { kind, owner: c.owner[b]!, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: kindSpeed(kind) });
}

export function productionSystem(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_BUILDING | C_COMPLETE)) !== (C_BUILDING | C_COMPLETE)) continue;
    const front = c.q0[s]!;
    if (front === 0 || !BUILDING_KINDS[c.kind[s]!]?.trains) continue;
    const kind = front - 1;
    c.qProgress[s] = c.qProgress[s]! + 1;
    if (c.qProgress[s]! < UNIT_KINDS[kind]!.trainTicks) continue;
    c.qProgress[s] = 0;
    const len = queueLength(w, s);
    for (let i = 0; i < len - 1; i++) setQueueAt(c, s, i, queueAt(c, s, i + 1));
    setQueueAt(c, s, len - 1, 0);
    release(w, s, kind);
  }
}
