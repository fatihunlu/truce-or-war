import { describe, expect, it } from 'vitest';
import { CITY_STATES, cityStatePeople, peopleCityState, peopleId } from './city-states.js';
import { NATIONS } from './nations.js';
import { religionOf } from './religions.js';

describe('who a side is to the renderer (decision 0093)', () => {
  it('is a nation, or a city-state after the nations, each with its own id', () => {
    expect(peopleId(0)).toBe(NATIONS[0]!.id);
    CITY_STATES.forEach((c, k) => {
      expect(peopleCityState(cityStatePeople(k))).toBe(c);
      expect(peopleId(cityStatePeople(k))).toBe(c.id);
    });
    expect(peopleCityState(0)).toBeUndefined();
    // A plain side is nobody.
    expect(peopleId(255)).toBeUndefined();
    const ids = [...NATIONS, ...CITY_STATES].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a flag no one else has, and its city\'s faith; the cities of the ancient world have none', () => {
    const flags = [...NATIONS, ...CITY_STATES].map((p) => JSON.stringify(p.flag));
    expect(new Set(flags).size).toBe(flags.length);
    const faith = (id: string): string | undefined => religionOf(cityStatePeople(CITY_STATES.findIndex((c) => c.id === id)));
    expect(faith('venice')).toBe('western');
    expect(faith('samarkand')).toBe('islam');
    expect(faith('carthage')).toBeUndefined();
    expect(religionOf(255)).toBeUndefined();
  });
});
