/**
 * Economy: gathering output, passive income, the commerce limit and smart
 * citizens.
 *
 * Each tick, a side's raw rate per resource (whole units per minute) is the
 * sum of its working citizens' rates plus passive income, raised by the works
 * of the city that makes it (decision 0073), and capped at the side's
 * commerce limit, which those works raise too. Every city beyond the capital
 * brings an income of its own and raises the limits (decision 0081). Income is added in milli units with an exact
 * remainder (`carry`), so per-minute rates never lose fractions.
 */
import { BUILDING_KINDS, DIPLOMACY, ECONOMY, RESOURCES, RESOURCE_COUNT, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING, C_COMPLETE, C_MOVING } from '../ecs/columns.js';
import { handleOf } from '../ecs/entities.js';
import { FX_ONE } from '../math/fixed.js';
import { addStockMilli, MILLI } from '../sides.js';
import { buildingSlot, distanceToFootprint, isBuilding, isComplete, kindOf } from '../buildings/buildings.js';
import { powerOf } from '../units/stats.js';
import type { World } from '../world.js';
import { statePower } from './state-powers.js';
import { cityOutputMilli, isAssimilating, provinceSlots } from '../buildings/cities.js';
import { trading } from './diplomacy.js';
import { addWorksCommerce, cityWorkMilli } from './city-works.js';
import { TASK_FISH, TASK_GATHER, TASK_NONE, isCitizen, setTask, taskFor } from './tasks.js';
import { HARBOR_KIND, harborCatchMilli, harborTrade } from './harbor.js';
import { templeFaithMilli } from './religion.js';
import { isFishing } from './fishing.js';
import { unitCatchMilli } from './upgrades.js';

const TICKS_PER_MIN = TICK_RATE * 60;
const RESOURCE_INDEX = new Map<string, number>(RESOURCES.map((r, i) => [r, i]));
/** Smart citizens look for work when idle this long, then retry at this interval. */
const SMART_RETRY_TICKS = 40;

interface Scratch {
  rate: Int32Array;
  /** What city works add to the rates, in thousandths of a unit per minute. */
  boost: Float64Array;
  /** What city works and cities beyond the capital add to the commerce limits. */
  limit: Int32Array;
  working: Uint8Array;
}
const scratch = new WeakMap<World, Scratch>();

/** What a city beyond the capital brings by itself per minute, by resource: more with each age, less while unsettled, nothing while it assimilates (decision 0081). `slot` is one of provinceSlots(). */
export function provinceIncome(w: World, slot: number, resource: number): number {
  if (isAssimilating(w, slot)) return 0;
  const { incomePerMin, perAgeMilli } = ECONOMY.province;
  const perMin = Math.floor((incomePerMin[RESOURCES[resource]!] * (1000 + perAgeMilli * w.sides.age[w.cols.owner[slot]!]!)) / 1000);
  return Math.floor((perMin * cityOutputMilli(w, slot)) / 1000);
}

/** Raw (uncapped) rate per side and resource this tick, whole units per minute. */
export function rawRates(w: World): Int32Array {
  let sc = scratch.get(w);
  if (!sc) {
    sc = { rate: new Int32Array(w.playerCount * RESOURCE_COUNT), boost: new Float64Array(w.playerCount * RESOURCE_COUNT), limit: new Int32Array(w.playerCount * RESOURCE_COUNT), working: new Uint8Array(w.entities.capacity) };
    scratch.set(w, sc);
  }
  const { rate, boost, limit, working } = sc;
  rate.fill(0);
  boost.fill(0);
  limit.fill(0);
  addWorksCommerce(w, limit);
  /** Adds one source's rate, and its city's works on top; gathered in thousandths, so small sources lose nothing to rounding. */
  const add = (i: number, b: number, resource: number, perMin: number): void => {
    rate[i] = rate[i]! + perMin;
    boost[i] = boost[i]! + perMin * cityWorkMilli(w, b, resource);
  };
  working.fill(0);
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (c.task[s] !== TASK_GATHER || w.entities.alive[s] !== 1) continue;
    const b = buildingSlot(w, c.taskTarget[s]!);
    if (b < 0 || !isComplete(w, b) || (c.mask[s]! & C_MOVING) !== 0) continue;
    // Only for its own side, and not while the city assimilates after a capture.
    if (c.owner[b] !== c.owner[s] || isAssimilating(w, b)) continue;
    const slots = kindOf(w, b).workers;
    if (!slots || working[b]! >= slots.max) continue;
    if (distanceToFootprint(w, b, c.posX[s]!, c.posY[s]!) > FX_ONE) continue;
    working[b] = working[b]! + 1;
    const r = RESOURCE_INDEX.get(slots.resource)!;
    // Some nations' artists make more Culture (decision 0083); a temple's levels raise its Faith (decision 0084).
    const more = slots.resource === 'culture' ? powerOf(w, c.owner[s]!, 'culture') : slots.resource === 'faith' ? templeFaithMilli(w, b) : 0;
    add(c.owner[s]! * RESOURCE_COUNT + r, b, r, Math.floor((Math.floor((slots.ratePerMin * (1000 + more)) / 1000) * cityOutputMilli(w, b)) / 1000));
  }
  // Fishing boats at a shoal (decision 0069): the boat's catch, raised by its Harbor's level and its own upgrades.
  const food = RESOURCE_INDEX.get('food')!;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (c.task[s] !== TASK_FISH || w.entities.alive[s] !== 1 || !isFishing(w, s)) continue;
    const b = buildingSlot(w, c.taskTarget[s]!);
    if (b < 0 || !isComplete(w, b) || c.owner[b] !== c.owner[s] || isAssimilating(w, b)) continue;
    const base = UNIT_KINDS[c.kind[s]!]?.fishPerMin ?? 0;
    const raise = harborCatchMilli(w, b) + unitCatchMilli(w, c.owner[s]!, c.kind[s]!) + powerOf(w, c.owner[s]!, 'fishing');
    add(c.owner[s]! * RESOURCE_COUNT + food, b, food, Math.floor((Math.floor((base * (1000 + raise)) / 1000) * cityOutputMilli(w, b)) / 1000));
  }
  // Research bonuses scale worker output (not passive income).
  for (let i = 0; i < rate.length; i++) {
    const bonus = w.sides.gatherBonus[i]!;
    if (bonus !== 0 && rate[i]! > 0) rate[i] = rate[i]! + Math.floor((rate[i]! * bonus) / 1000);
  }
  const need = C_BUILDING | C_COMPLETE;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & need) !== need) continue;
    const income = BUILDING_KINDS[c.kind[s]!]?.passiveIncome;
    if (!income || isAssimilating(w, s)) continue;
    const r = RESOURCE_INDEX.get(income.resource)!;
    // A Harbor's trade grows with its levels and the side's sea trade (decision 0069).
    const perMin = c.kind[s] === HARBOR_KIND ? harborTrade(w, s) : income.perMin;
    const base = Math.floor((perMin * cityOutputMilli(w, s)) / 1000);
    // A nation of merchants earns more, and may earn more (decision 0083).
    const more = Math.floor((base * powerOf(w, c.owner[s]!, 'trade')) / 1000);
    const i = c.owner[s]! * RESOURCE_COUNT + r;
    add(i, s, r, base + more);
    limit[i] = limit[i]! + more;
  }
  for (let p = 0; p < w.playerCount; p++) {
    for (const s of provinceSlots(w, p)) {
      if (isAssimilating(w, s)) continue;
      for (let r = 0; r < RESOURCE_COUNT; r++) {
        const i = p * RESOURCE_COUNT + r;
        add(i, s, r, provinceIncome(w, s, r));
        limit[i] = limit[i]! + ECONOMY.province.commercePerMin[RESOURCES[r]!];
      }
    }
  }
  for (let i = 0; i < rate.length; i++) if (boost[i]! > 0) rate[i] = rate[i]! + Math.floor(boost[i]! / 1000);
  // City-states held or befriended (decision 0093): income of one resource, with room for it under the limit, or higher limits for all.
  if (w.stateCount > 0) {
    for (let p = 0; p < w.playerCount; p++) {
      const port = statePower(w, p, 'freePort');
      for (let r = 0; r < RESOURCE_COUNT; r++) {
        const i = p * RESOURCE_COUNT + r;
        const income = statePower(w, p, 'income', r);
        rate[i] = rate[i]! + income;
        limit[i] = limit[i]! + income + port;
      }
    }
  }
  // Each trade pact pays both sides.
  const wealth = RESOURCE_INDEX.get('wealth')!;
  for (let p = 0; p < w.playerCount; p++) {
    for (let q = 0; q < w.playerCount; q++) {
      if (trading(w.sides, p, q)) rate[p * RESOURCE_COUNT + wealth] = rate[p * RESOURCE_COUNT + wealth]! + DIPLOMACY.tradeWealthPerMin;
    }
  }
  return rate;
}

/** The side's commerce limit for a resource, its cities and their works included, whole units per minute. Call after rawRates(). */
export function commerceLimit(w: World, player: number, resource: number): number {
  const i = player * RESOURCE_COUNT + resource;
  return w.sides.commerce[i]! + scratch.get(w)!.limit[i]!;
}

/** Rate after the commerce limit, whole units per minute. */
export function cappedRate(w: World, raw: Int32Array, player: number, resource: number): number {
  const i = player * RESOURCE_COUNT + resource;
  return Math.min(raw[i]!, commerceLimit(w, player, resource));
}

function applyIncome(w: World): void {
  const raw = rawRates(w);
  const sides = w.sides;
  for (let p = 0; p < w.playerCount; p++) {
    for (let r = 0; r < RESOURCE_COUNT; r++) {
      const perMin = Math.floor((cappedRate(w, raw, p, r) * sides.incomeMilli[p]!) / 1000);
      if (perMin === 0) continue;
      const i = p * RESOURCE_COUNT + r;
      // milli per tick = perMin * 1000 / 1200; keep the remainder exactly.
      const total = sides.carry[i]! + perMin * MILLI;
      const income = Math.floor(total / TICKS_PER_MIN);
      sides.carry[i] = total - income * TICKS_PER_MIN;
      addStockMilli(sides, p, r, income);
      sides.earned[i] = Math.min(0x7fffffff, sides.earned[i]! + income);
    }
  }
}

/**
 * Nearest own building within reach that needs this citizen: unfinished
 * construction first, then free work slots. Ties go to the lower slot.
 */
function findWork(w: World, s: number, assigned: Uint8Array): number {
  const c = w.cols;
  const reach = ECONOMY.smartSearchTiles * FX_ONE;
  let best = -1;
  let bestRank = 0;
  let bestD = 0;
  for (let b = 0; b < w.entities.highWater; b++) {
    if (!isBuilding(w, b) || c.owner[b] !== c.owner[s]) continue;
    const d = distanceToFootprint(w, b, c.posX[s]!, c.posY[s]!);
    if (d > reach) continue;
    let rank: number;
    if (!isComplete(w, b)) rank = 0;
    else {
      const slots = kindOf(w, b).workers;
      if (!slots || assigned[b]! >= slots.max) continue;
      rank = 1;
    }
    if (best < 0 || rank < bestRank || (rank === bestRank && d < bestD)) {
      best = b;
      bestRank = rank;
      bestD = d;
    }
  }
  return best;
}

/** Gather workers assigned per building slot (walking or working). */
function assignedCounts(w: World, out: Uint8Array): Uint8Array {
  out.fill(0);
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.task[s] !== TASK_GATHER) continue;
    const b = buildingSlot(w, c.taskTarget[s]!);
    if (b >= 0) out[b] = Math.min(255, out[b]! + 1);
  }
  return out;
}

function smartCitizens(w: World): void {
  const c = w.cols;
  let assigned: Uint8Array | null = null;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCitizen(w, s) || c.task[s] !== TASK_NONE) continue;
    if ((c.mask[s]! & C_MOVING) !== 0) {
      c.idleTicks[s] = 0;
      continue;
    }
    const idle = Math.min(0xffff, c.idleTicks[s]! + 1);
    c.idleTicks[s] = idle;
    if (w.sides.smartCitizens[c.owner[s]!] !== 1 || idle < ECONOMY.smartIdleTicks) continue;
    if ((idle - ECONOMY.smartIdleTicks) % SMART_RETRY_TICKS !== 0) continue;
    // Counted once per tick, and only when some citizen searches; kept current below.
    assigned ??= assignedCounts(w, scratch.get(w)!.working);
    const b = findWork(w, s, assigned);
    if (b < 0) continue;
    const h = handleOf(w.entities, b);
    const task = taskFor(w, b, h);
    setTask(w, s, task, h);
    if (task === TASK_GATHER) assigned[b] = assigned[b]! + 1;
  }
}

export function economySystem(w: World): void {
  applyIncome(w);
  smartCitizens(w);
}

/** A side's idle citizens: no task and not moving. */
export function idleCitizens(w: World, player: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isCitizen(w, s) && c.owner[s] === player && c.task[s] === TASK_NONE && (c.mask[s]! & C_MOVING) === 0) out.push(handleOf(w.entities, s));
  }
  return out;
}
