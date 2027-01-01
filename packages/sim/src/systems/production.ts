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
import { BUILDING_KINDS, ECONOMY, HERO, MISSIONARY, MISSIONARY_KIND, UNIT_KINDS } from '@truce-or-war/content';
import { C_BUILDING, C_CARRIED, C_COMPLETE, C_UNIT, type Columns } from '../ecs/columns.js';
import { regionAt, regionSize, tileCenter, spiralPassable, type NavGrid } from '../nav/grid.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import { buildingSlot, kindOf } from '../buildings/buildings.js';
import { cityOutputMilli, isAssimilating } from '../buildings/cities.js';
import { batchCostMilli, batchSize, powerOf, unitAge, unitSpeed } from '../units/stats.js';
import { priceOffAt, trainTicksAt } from './siege.js';
import { spawnUnit, type World } from '../world.js';
import { slotOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv } from '../math/fixed.js';
import { commandExplore, commandMove } from './combat.js';
import { TASK_NONE, setTask, taskFor } from './tasks.js';
import { harborBoats } from './harbor.js';
import { assignFishing, fishersAt } from './fishing.js';
import { bestTempleLevel, clergyLimit } from './religion.js';
import { statePower } from './state-powers.js';
import { missionaryLimit, missionsAway } from './missionary.js';
import { partiesPop } from './parties.js';
import { handleOf } from '../ecs/entities.js';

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
  return v === 0 ? 1 : trainTicksAt(w, slot, entryKind(v), entryBatch(v));
}

/** Population in use: living units plus everything queued. */
export function popUsed(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player) continue;
    // Units aboard a transport count too (decision 0069).
    if ((c.mask[s]! & (C_UNIT | C_CARRIED)) !== 0) n += UNIT_KINDS[c.kind[s]!]?.pop ?? 0;
    else if ((c.mask[s]! & C_BUILDING) !== 0) {
      for (let i = 0; i < queueLength(w, s); i++) {
        const v = queueAt(c, s, i);
        n += (UNIT_KINDS[entryKind(v)]?.pop ?? 0) * entryBatch(v);
      }
    }
  }
  // Missionaries away on a mission keep their place (decision 0084), so one coming back never goes past the limit.
  // So do the soldiers an expedition is to bring home (decision 0086).
  return n + missionsAway(w, player) * (UNIT_KINDS[MISSIONARY_KIND]?.pop ?? 0) + partiesPop(w, player);
}

export function popCap(w: World, player: number): number {
  // A populous nation's limit is higher, and so is its highest (decision 0083).
  return floorDiv(Math.min(w.sides.popCap[player]!, ECONOMY.maxPopCap) * (1000 + powerOf(w, player, 'population')), 1000);
}

/** Units of a kind a side owns or has queued (the terraced-price count). */
export function unitCount(w: World, player: number, kind: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player) continue;
    if ((c.mask[s]! & (C_UNIT | C_CARRIED)) !== 0 && c.kind[s] === kind) n++;
    else if ((c.mask[s]! & C_BUILDING) !== 0) {
      for (let i = 0; i < queueLength(w, s); i++) {
        const v = queueAt(c, s, i);
        if (entryKind(v) === kind) n += entryBatch(v);
      }
    }
  }
  return n;
}

/** However many reductions come together, this much of a price is left, per mille. */
const LEAST_PRICE_MILLI = 300;

/** Per mille of the price paid at building slot `b` (-1 = anywhere): a Siege Workshop's levels take some off (decision 0072), a seafaring nation's ships cost less (decision 0083), and an arsenal builds ships and engines cheaper (decision 0093). */
function priceMilliAt(w: World, b: number, player: number, kind: number): number {
  const k = UNIT_KINDS[kind];
  const ships = k?.naval ? powerOf(w, player, 'shipCost') : 0;
  const arsenal = k?.naval || k?.unitClass === 'siege' ? statePower(w, player, 'arsenal') : 0;
  return Math.max(LEAST_PRICE_MILLI, (b >= 0 ? 1000 - priceOffAt(w, b) : 1000) - ships - arsenal);
}

/** Price of one production (a whole batch) of `kind` for the side now, at building handle `building` when given. */
export function unitPrice(w: World, player: number, kind: number, building = 0): number[] {
  const k = UNIT_KINDS[kind]!;
  const milli = batchCostMilli(batchSize(w, player, kind));
  const at = priceMilliAt(w, building !== 0 ? buildingSlot(w, building) : -1, player, kind);
  return terracedCost(k.cost, unitCount(w, player, kind), k.terraceMilli).map((v) => Math.floor((Math.floor((v * milli) / 1000) * at) / 1000));
}

/** Base price of a batch at building slot `b` (no terrace): what cancelling refunds. */
function basePrice(w: World, b: number, kind: number, batch: number): number[] {
  const milli = batchCostMilli(batch);
  const at = priceMilliAt(w, b, w.cols.owner[b]!, kind);
  return terracedCost(UNIT_KINDS[kind]!.cost, 0, 0).map((v) => Math.floor((Math.floor((v * milli) / 1000) * at) / 1000));
}

export const TRAIN_CODES = ['ok', 'train.notTrainable', 'train.age', 'train.queueFull', 'train.popCap', 'train.cannotAfford', 'train.fleetFull', 'train.heroLimit', 'train.clergyLimit', 'train.missionaryLimit', 'train.templeLevel'] as const;
export type TrainCode = (typeof TRAIN_CODES)[number];

/** Why one more unit of `kind` cannot be queued at a building, or 'ok'. */
export function checkTrain(w: World, player: number, building: number, kind: number): TrainCode {
  const b = buildingSlot(w, building);
  const unit = UNIT_KINDS[kind];
  if (b < 0 || !unit || w.cols.owner[b] !== player || (w.cols.mask[b]! & C_COMPLETE) === 0) return 'train.notTrainable';
  if (!(kindOf(w, b).trains ?? []).includes(unit.id)) return 'train.notTrainable';
  if (unitAge(kind) > w.sides.age[player]!) return 'train.age';
  // One hero at a time, the one in training and one aboard a ship included (decision 0076).
  if (unit.hero && unitCount(w, player, kind) >= HERO.limit) return 'train.heroLimit';
  // Clergy by the side's temples, those in training included (decision 0084).
  if (unit.role === 'clergy' && unitCount(w, player, kind) >= clergyLimit(w, player)) return 'train.clergyLimit';
  // Missionaries by the side's temples, those away included, and only once a temple has a skill to give them.
  if (unit.role === 'missionary') {
    if (bestTempleLevel(w, player) < MISSIONARY.intelLevel) return 'train.templeLevel';
    if (unitCount(w, player, kind) + missionsAway(w, player) >= missionaryLimit(w, player)) return 'train.missionaryLimit';
  }
  if (queueLength(w, b) >= ECONOMY.queueLength) return 'train.queueFull';
  if (popUsed(w, player) + unit.pop * batchSize(w, player, kind) > popCap(w, player)) return 'train.popCap';
  // A Harbor keeps as many fishing boats as its level allows (decision 0069), those in its queue included.
  if (unit.role === 'fisher' && fishersAt(w, building) + queueKinds(w, b).filter((q) => UNIT_KINDS[q]?.role === 'fisher').length >= harborBoats(w, b)) return 'train.fleetFull';
  if (!canAfford(w.sides, player, unitPrice(w, player, kind, building))) return 'train.cannotAfford';
  return 'ok';
}

/** Queues up to `count` units; stops at the first one that cannot be queued. */
export function train(w: World, player: number, building: number, kind: number, count: number): number {
  let queued = 0;
  for (let i = 0; i < count && i < ECONOMY.queueLength; i++) {
    if (checkTrain(w, player, building, kind) !== 'ok') break;
    const b = buildingSlot(w, building);
    pay(w.sides, player, unitPrice(w, player, kind, building));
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
  refund(w.sides, player, basePrice(w, b, entryKind(v), entryBatch(v)));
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
  // A new fishing boat goes fishing for its Harbor (decision 0069).
  if (role === 'fisher') {
    assignFishing(w, [slot], handleOf(w.entities, b));
    if (c.task[slot] !== TASK_NONE) return;
  }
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

/** Extra tiles looked at around a building, to find room on its open side. */
const SPAWN_LOOK = 48;

/** The largest region on the ring around a footprint (-1 when none). */
function openRegion(g: NavGrid, x0: number, y0: number, size: number): number {
  let best = -1;
  for (let y = y0 - 1; y <= y0 + size; y++) {
    for (let x = x0 - 1; x <= x0 + size; x++) {
      if (x >= x0 && y >= y0 && x < x0 + size && y < y0 + size) continue;
      const r = regionAt(g, x, y);
      if (r >= 0 && r !== best && (best < 0 || regionSize(g, r) > regionSize(g, best))) best = r;
    }
  }
  return best;
}

/** Spawns finished units on open tiles next to the building, and sends them to its rally point. */
export function release(w: World, b: number, kind: number, count: number): void {
  const c = w.cols;
  const size = kindOf(w, b).size;
  const owner = c.owner[b]!;
  // Ships are launched on the water by the Harbor (decision 0069).
  const naval = UNIT_KINDS[kind]?.naval === true;
  const half = Math.floor(size / 2);
  const g = naval ? w.nav.sea : w.nav.grid;
  // The nearest tiles on the building's open side: never a pocket walled in by
  // other buildings, nor a pond beside a Harbor, while the open side has room.
  const near = spiralPassable(g, c.tileX[b]! + half, c.tileY[b]! + (naval ? half : size), count + SPAWN_LOOK, 8);
  const open = openRegion(g, c.tileX[b]!, c.tileY[b]!, size);
  const outside = near.filter((t) => regionAt(g, t % g.width, Math.floor(t / g.width)) === open);
  const spots = (outside.length > 0 ? outside : near).slice(0, count);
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
    if (c.qProgress[s]! < trainTicksAt(w, s, kind, batch)) continue;
    c.qProgress[s] = 0;
    const len = queueLength(w, s);
    for (let i = 0; i < len - 1; i++) setQueueAt(c, s, i, queueAt(c, s, i + 1));
    setQueueAt(c, s, len - 1, 0);
    release(w, s, kind, batch);
  }
}
