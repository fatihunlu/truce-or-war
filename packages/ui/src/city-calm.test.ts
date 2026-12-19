import { describe, expect, it } from 'vitest';
import { STABILITY } from '@truce-or-war/content';
import { cityCalm } from './city-calm.js';

const city = (stability: number) => ({ stability, state: stability >= STABILITY.calmAt ? ('calm' as const) : stability < STABILITY.revoltBelow ? ('revolt' as const) : ('unrest' as const) });

describe('cityCalm', () => {
  it('averages the cities and names the state of the average', () => {
    expect(cityCalm([city(90), city(71)])).toEqual({ average: 81, state: 'calm', restless: 0, worst: 'calm' });
    expect(cityCalm([city(60)]).state).toBe('calm');
    expect(cityCalm([city(40), city(50)])).toMatchObject({ average: 45, state: 'unrest', restless: 2 });
  });

  it('still reports a city in trouble when the average looks calm', () => {
    expect(cityCalm([city(95), city(90), city(20)])).toEqual({ average: 68, state: 'calm', restless: 1, worst: 'revolt' });
  });

  it('has an answer for no cities', () => {
    expect(cityCalm([]).average).toBe(0);
  });
});
