/**
 * City works (decision 0073): additions to a City Center, one per resource
 * (content CITY_WORKS). Each raises its own city's output of the resource and
 * the side's commerce limit for it.
 *
 * - One at a time per city; different cities work side by side. The price is
 *   paid at the start and cancelling refunds it.
 * - The works belong to the city: a captured city brings its finished works
 *   to its new owner once it has assimilated. Work in progress is lost.
 */
import { AGES, CITY_WORKS, RESOURCES, RESOURCE_COUNT, WORKS_AGE, upgradeAge } from '@truce-or-war/content';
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

export function workPrice(work: number, level: number): readonly number[] | undefined {
  return PRICES[work]?.[level - 1];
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

/** Why the next level of `work` cannot start at the city centre `building` now, or 'ok'. */
export function checkCityWork(w: World, player: number, building: number, work: number): UpgradeCode {
  if (!Number.isInteger(work) || work < 0 || work >= CITY_WORKS.length) return 'upgrade.none';
  const b = buildingSlot(w, building);
  if (b < 0 || !isCityCentre(w, b) || w.cols.owner[b] !== player || !isComplete(w, b)) return 'upgrade.notHere';
  const next = workLevel(w, b, work) + 1;
  if (next > CITY_WORKS[work]!.levels.length) return 'upgrade.max';
  if (w.sides.age[player]! < workAge(next)) return 'upgrade.age';
  if (isAssimilating(w, b)) return 'upgrade.assimilating';
  if (w.cols.workNow[b] !== 0) return 'upgrade.busy';
  return canAfford(w.sides, player, PRICES[work]![next - 1]!) ? 'ok' : 'upgrade.cannotAfford';
}

export function startCityWork(w: World, player: number, building: number, work: number): boolean {
  if (checkCityWork(w, player, building, work) !== 'ok') return false;
  const b = buildingSlot(w, building);
  const next = workLevel(w, b, work) + 1;
  pay(w.sides, player, PRICES[work]![next - 1]!);
  w.cols.workNow[b] = work + 1;
  w.cols.workTimer[b] = CITY_WORKS[work]!.levels[next - 1]!.ticks;
  return true;
}

export function cancelCityWork(w: World, player: number, building: number): void {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || w.cols.workNow[b] === 0) return;
  const work = w.cols.workNow[b]! - 1;
  refund(w.sides, player, PRICES[work]![workLevel(w, b, work)]!);
  dropCityWork(w, b);
}

/** Work in progress ends with nothing done or refunded (the city changed hands). */
export function dropCityWork(w: World, city: number): void {
  w.cols.workNow[city] = 0;
  w.cols.workTimer[city] = 0;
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
    c.workNow[s] = 0;
  }
}
