/**
 * City works (decision 0073): additions to a City Center, one per resource
 * (content CITY_WORKS). Each raises its own city's output of the resource and
 * the side's commerce limit for it.
 *
 * - A city builds one at a time and keeps the others asked for in a queue;
 *   different cities work side by side. The price is paid when a work is
 *   asked for, as in training, and cancelling refunds it.
 * - The works belong to the city: a captured city brings its finished works
 *   to its new owner once it has assimilated. Work in progress and the queue are lost.
 */
import { AGES, CITY_WORKS, RESOURCES, RESOURCE_COUNT, WORKS_AGE, nationPower, upgradeAge } from '@truce-or-war/content';
import { floorDiv } from '../math/fixed.js';
import { C_BUILDING, C_COMPLETE } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { buildingSlot, isComplete } from '../buildings/buildings.js';
import { isAssimilating, isCityCentre } from '../buildings/cities.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import type { World } from '../world.js';
import type { UpgradeCode } from './upgrades.js';

const FIRST_AGE = AGES.findIndex((a) => a.id === WORKS_AGE);
const PRICES = CITY_WORKS.map((k) => k.levels.map((l) => terracedCost(l.cost, 0, 0)));
const WORK_RESOURCE = CITY_WORKS.map((k) => RESOURCES.indexOf(k.resource));
/** Sum of the first n levels, per work: [n] = output per mille and commerce limit. */
const sums = (pick: (l: (typeof CITY_WORKS)[number]['levels'][number]) => number): number[][] =>
  CITY_WORKS.map((k) => k.levels.reduce((out, l) => [...out, out[out.length - 1]! + pick(l)], [0]));
const OUTPUT = sums((l) => l.outputMilli);
const COMMERCE = sums((l) => l.commerce);
/** Works packed per column, four bits each. */
const PER_COLUMN = 8;

/** Levels a city has of a work. */
export function workLevel(w: World, city: number, work: number): number {
  const col = work < PER_COLUMN ? w.cols.works0 : w.cols.works1;
  return (col[city]! >>> ((work % PER_COLUMN) * 4)) & 15;
}

/** Sets a city's levels of a work. */
export function setWorkLevel(w: World, city: number, work: number, level: number): void {
  const col = work < PER_COLUMN ? w.cols.works0 : w.cols.works1;
  const shift = (work % PER_COLUMN) * 4;
  col[city] = (col[city]! & ~(15 << shift)) | ((level & 15) << shift);
}

/** The work in progress at a city, or -1, and the ticks left. */
export function workInProgress(w: World, city: number): { work: number; ticks: number } {
  return { work: w.cols.workNow[city]! - 1, ticks: w.cols.workTimer[city]! };
}

/** The works waiting after the one in progress, in order. */
export function workQueue(w: World, city: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 2 * PER_COLUMN; i++) {
    const v = ((i < PER_COLUMN ? w.cols.workQ0 : w.cols.workQ1)[city]! >>> ((i % PER_COLUMN) * 4)) & 15;
    if (v === 0) break;
    out.push(v - 1);
  }
  return out;
}

function setWorkQueue(w: World, city: number, queue: readonly number[]): void {
  let q0 = 0;
  let q1 = 0;
  queue.forEach((work, i) => {
    if (i < PER_COLUMN) q0 |= (work + 1) << (i * 4);
    else q1 |= (work + 1) << ((i - PER_COLUMN) * 4);
  });
  w.cols.workQ0[city] = q0;
  w.cols.workQ1[city] = q1;
}

/** Sets the city to work on `work`, already paid for. */
function beginWork(w: World, city: number, work: number): void {
  w.cols.workNow[city] = work + 1;
  w.cols.workTimer[city] = CITY_WORKS[work]!.levels[workLevel(w, city, work)]!.ticks;
}

/** The city is free: the first work in its queue begins, if there is one. */
function beginNext(w: World, city: number): void {
  const [next, ...rest] = workQueue(w, city);
  w.cols.workNow[city] = 0;
  w.cols.workTimer[city] = 0;
  if (next === undefined) return;
  setWorkQueue(w, city, rest);
  beginWork(w, city, next);
}

export function workPrice(work: number, level: number): readonly number[] | undefined {
  return PRICES[work]?.[level - 1];
}

/** What the side pays for a level: some nations build city works for less (decision 0083). */
export function workPriceFor(w: World, player: number, work: number, level: number): readonly number[] | undefined {
  const off = nationPower(w.sides.nation[player]!, 'works');
  return PRICES[work]?.[level - 1]?.map((v) => floorDiv(v * (1000 - off), 1000));
}

/** The age a level needs for the side: an age earlier for a nation of builders (decision 0083). */
export function workAgeFor(w: World, player: number, level: number): number {
  return Math.max(0, workAge(level) - (nationPower(w.sides.nation[player]!, 'works') > 0 ? 1 : 0));
}

/** The age a work's level needs, as an index. */
export function workAge(level: number): number {
  return upgradeAge(FIRST_AGE, level);
}

/** What `level` levels of a work add to the city's output, per mille, and to the commerce limit. */
export function workGain(work: number, level: number): { outputMilli: number; commerce: number } {
  return { outputMilli: OUTPUT[work]?.[level] ?? 0, commerce: COMMERCE[work]?.[level] ?? 0 };
}

/** What the works of a building's city add to its output of a resource, per mille. */
export function cityWorkMilli(w: World, building: number, resource: number): number {
  const handle = w.cols.city[building]!;
  if (handle === 0 || !isAlive(w.entities, handle)) return 0;
  const city = slotOf(handle);
  if (w.cols.works0[city] === 0 && w.cols.works1[city] === 0) return 0;
  let sum = 0;
  for (let k = 0; k < CITY_WORKS.length; k++) if (WORK_RESOURCE[k] === resource) sum += OUTPUT[k]![workLevel(w, city, k)]!;
  return sum;
}

/** Adds what every side's works raise its commerce limits by to `out` (side * RESOURCE_COUNT + resource). An assimilating city adds nothing. */
export function addWorksCommerce(w: World, out: Int32Array): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if ((c.works0[s] === 0 && c.works1[s] === 0) || w.entities.alive[s] !== 1 || isAssimilating(w, s)) continue;
    for (let k = 0; k < CITY_WORKS.length; k++) {
      const level = workLevel(w, s, k);
      if (level === 0) continue;
      const i = c.owner[s]! * RESOURCE_COUNT + WORK_RESOURCE[k]!;
      out[i] = out[i]! + COMMERCE[k]![level]!;
    }
  }
}

/** Why the next level of `work` cannot be asked for at the city centre `building` now, or 'ok'. Each work is under way or queued once at most. */
export function checkCityWork(w: World, player: number, building: number, work: number): UpgradeCode {
  if (!Number.isInteger(work) || work < 0 || work >= CITY_WORKS.length) return 'upgrade.none';
  const b = buildingSlot(w, building);
  if (b < 0 || !isCityCentre(w, b) || w.cols.owner[b] !== player || !isComplete(w, b)) return 'upgrade.notHere';
  const next = workLevel(w, b, work) + 1;
  if (next > CITY_WORKS[work]!.levels.length) return 'upgrade.max';
  if (w.sides.age[player]! < workAgeFor(w, player, next)) return 'upgrade.age';
  if (isAssimilating(w, b)) return 'upgrade.assimilating';
  if (w.cols.workNow[b] === work + 1 || workQueue(w, b).includes(work)) return 'upgrade.busy';
  return canAfford(w.sides, player, workPriceFor(w, player, work, next)!) ? 'ok' : 'upgrade.cannotAfford';
}

/** Pays for the next level of `work` and starts it, or queues it while the city is building another. */
export function startCityWork(w: World, player: number, building: number, work: number): boolean {
  if (checkCityWork(w, player, building, work) !== 'ok') return false;
  const b = buildingSlot(w, building);
  const next = workLevel(w, b, work) + 1;
  pay(w.sides, player, workPriceFor(w, player, work, next)!);
  if (w.cols.workNow[b] === 0) beginWork(w, b, work);
  else setWorkQueue(w, b, [...workQueue(w, b), work]);
  return true;
}

/** Stops `work` or takes it off the queue, and refunds it. When it was under way the next in the queue begins. */
export function cancelCityWork(w: World, player: number, building: number, work: number): void {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player) return;
  const queue = workQueue(w, b);
  const now = w.cols.workNow[b]! - 1;
  if (work < 0 || (work !== now && !queue.includes(work))) return;
  refund(w.sides, player, workPriceFor(w, player, work, workLevel(w, b, work) + 1)!);
  if (work === now) beginNext(w, b);
  else setWorkQueue(w, b, queue.filter((k) => k !== work));
}

/** Work in progress and the queue end with nothing done or refunded (the city changed hands). */
export function dropCityWork(w: World, city: number): void {
  w.cols.workNow[city] = 0;
  w.cols.workTimer[city] = 0;
  setWorkQueue(w, city, []);
}

export function cityWorkSystem(w: World): void {
  const c = w.cols;
  const need = C_BUILDING | C_COMPLETE;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (c.workNow[s] === 0 || w.entities.alive[s] !== 1 || (c.mask[s]! & need) !== need) continue;
    c.workTimer[s] = c.workTimer[s]! - 1;
    if (c.workTimer[s] !== 0) continue;
    const work = c.workNow[s]! - 1;
    setWorkLevel(w, s, work, workLevel(w, s, work) + 1);
    beginNext(w, s);
  }
}
