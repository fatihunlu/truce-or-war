/** The cities' calm at a glance, for the match panel. Pure, for tests. */
import { stabilityState, type StabilityState } from '@truce-or-war/content';
import type { CityStatus } from '@truce-or-war/protocol';

export interface CityCalm {
  /** Average stability, 0-100, and its state. */
  readonly average: number;
  readonly state: StabilityState;
  /** Cities that are not Calm, and the worst state among them all. */
  readonly restless: number;
  readonly worst: StabilityState;
}

export function cityCalm(cities: readonly Pick<CityStatus, 'stability' | 'state'>[]): CityCalm {
  const average = cities.length > 0 ? Math.round(cities.reduce((sum, c) => sum + c.stability, 0) / cities.length) : 0;
  const worst = cities.some((c) => c.state === 'revolt') ? 'revolt' : cities.some((c) => c.state === 'unrest') ? 'unrest' : 'calm';
  return { average, state: stabilityState(average), restless: cities.filter((c) => c.state !== 'calm').length, worst };
}
