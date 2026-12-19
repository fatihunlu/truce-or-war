import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, CITY_WORKS } from '@truce-or-war/content';
import { CITY_LOTS, LOT_SIZE, YARDS } from './city-lots.js';

describe('city lots (decision 0073)', () => {
  const half = BUILDING_KINDS.find((k) => k.id === 'city_center')!.size / 2;

  it('have room for every work there is', () => {
    expect(CITY_LOTS.length).toBeGreaterThanOrEqual(CITY_WORKS.length);
    expect(YARDS.length).toBe(CITY_LOTS.length);
  });

  it('keep inside the city, apart from each other and off the flag corner', () => {
    const flag = half - 0.42;
    CITY_LOTS.forEach(([x, z], i) => {
      expect(Math.abs(x) + LOT_SIZE / 2).toBeLessThanOrEqual(half - 0.2);
      expect(Math.abs(z) + LOT_SIZE / 2).toBeLessThanOrEqual(half - 0.2);
      expect(Math.abs(x - flag) > LOT_SIZE / 2 || Math.abs(z - flag) > LOT_SIZE / 2).toBe(true);
      for (const [x2, z2] of CITY_LOTS.slice(i + 1)) expect(Math.max(Math.abs(x - x2), Math.abs(z - z2))).toBeGreaterThanOrEqual(LOT_SIZE);
    });
  });
});
