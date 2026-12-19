/**
 * City works (decision 0073): small additions a City Center grows from the
 * Gunpowder age on, one per resource. Each raises what its own city makes of
 * that resource and, a little, the side's commerce limit for it. Our own
 * values: cheap, and worth a little each.
 *
 * Level 1 opens with `WORKS_AGE`, and every later age opens one more level,
 * so a new age needs no new data here. A new resource or trade adds an entry
 * to CITY_WORKS (append only: the index is kept in saves) and a model
 * `work:<id>` (tools/src/city-recipes.ts).
 */
import type { Cost, ResourceId } from './economy.js';
import { AGES } from './research.js';

export interface CityWorkLevel {
  /** Added to the city's output of the resource, per mille. */
  readonly outputMilli: number;
  /** Added to the side's commerce limit for the resource while the city is held, units per minute. */
  readonly commerce: number;
  readonly cost: Cost;
  readonly ticks: number;
}

export interface CityWork {
  readonly id: string;
  readonly nameKey: string;
  readonly descKey: string;
  readonly resource: ResourceId;
  readonly levels: readonly CityWorkLevel[];
}

/** The age that opens the first level. */
export const WORKS_AGE = 'gunpowder';
/** At most this many works: what a city's columns and its render record hold. */
export const MAX_CITY_WORKS = 12;
/** At most this many levels each, for the same reason. */
export const MAX_WORK_LEVELS = 15;

const roundTo = (v: number, step: number): number => Math.max(step, Math.round(v / step) * step);

/** What each later level adds, as a share of the first (per mille). */
const LATER_GAIN = 300;
/** Price of the second level, and what each level after it adds to that, as shares of the first price (per mille). */
const LATER_PRICE = 500;
const LATER_PRICE_STEP = 100;

/**
 * `count` levels from the first one. The first is the step a player feels;
 * each later one, an age apart, adds about a third of it for half the price,
 * rising slowly. A city kept up through every age stays well short of double.
 */
export function workLevels(first: CityWorkLevel, count: number): CityWorkLevel[] {
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return first;
    const share = LATER_PRICE + LATER_PRICE_STEP * (i - 1);
    const cost = Object.fromEntries(Object.entries(first.cost).map(([r, v]) => [r, roundTo(((v ?? 0) * share) / 1000, 5)]));
    return { outputMilli: roundTo((first.outputMilli * LATER_GAIN) / 1000, 10), commerce: roundTo((first.commerce * LATER_GAIN) / 1000, 5), cost, ticks: first.ticks + 100 * i };
  });
}

const work = (id: string, resource: ResourceId, first: CityWorkLevel): CityWork => ({
  id, nameKey: `work.${id}.name`, descKey: `work.${id}.desc`, resource,
  levels: workLevels(first, Math.max(1, AGES.length - AGES.findIndex((a) => a.id === WORKS_AGE))),
});

/**
 * In resource order. Append only. The commerce a work adds is small because it
 * adds up over cities: four cities raise the limit by about as much as their
 * works raise what they make. What a city makes little of costs less to raise.
 */
export const CITY_WORKS: readonly CityWork[] = [
  work('bakery', 'food', { outputMilli: 100, commerce: 25, cost: { timber: 80, wealth: 30 }, ticks: 500 }),
  work('sawmill', 'timber', { outputMilli: 100, commerce: 20, cost: { food: 70, metal: 40 }, ticks: 500 }),
  work('foundry', 'metal', { outputMilli: 150, commerce: 25, cost: { timber: 70, wealth: 30 }, ticks: 600 }),
  work('printing_house', 'knowledge', { outputMilli: 150, commerce: 25, cost: { timber: 60, metal: 30 }, ticks: 600 }),
  work('mint', 'wealth', { outputMilli: 200, commerce: 30, cost: { timber: 60, metal: 40 }, ticks: 600 }),
  work('playhouse', 'culture', { outputMilli: 150, commerce: 20, cost: { timber: 60, wealth: 30 }, ticks: 600 }),
];
