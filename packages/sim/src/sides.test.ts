import { describe, expect, it } from 'vitest';
import { ECONOMY, RESOURCES, resourceIndex } from '@truce-or-war/content';
import { MILLI, SIDE_FIELD_NAMES, addStockMilli, canAfford, createSides, pay, refund, stockOf, terracedCost } from './sides.js';
import { hashState, restoreWorld, snapshotWorld } from './state.js';
import { createWorld } from './world.js';

const FOOD = resourceIndex('food');
const TIMBER = resourceIndex('timber');

describe('side state', () => {
  it('starts with the configured stock, limits and settings', () => {
    const s = createSides(2);
    RESOURCES.forEach((r, i) => expect(stockOf(s, 1, i)).toBe(ECONOMY.startingStock[r]));
    expect(s.popCap[0]).toBe(ECONOMY.startingPopCap);
    expect(s.cityLimit[1]).toBe(ECONOMY.startingCityLimit);
    expect(s.commerce[FOOD]).toBe(ECONOMY.commerceLimitPerMin.food);
    expect(s.smartCitizens[0]).toBe(1);
  });

  it('pays only when the full price is affordable, and refunds exactly', () => {
    const s = createSides(1);
    const price = RESOURCES.map(() => 0);
    price[TIMBER] = ECONOMY.startingStock.timber + 1;
    expect(canAfford(s, 0, price)).toBe(false);
    expect(pay(s, 0, price)).toBe(false);
    expect(stockOf(s, 0, TIMBER)).toBe(ECONOMY.startingStock.timber);
    price[TIMBER] = 100;
    expect(pay(s, 0, price)).toBe(true);
    expect(stockOf(s, 0, TIMBER)).toBe(ECONOMY.startingStock.timber - 100);
    refund(s, 0, price);
    expect(stockOf(s, 0, TIMBER)).toBe(ECONOMY.startingStock.timber);
  });

  it('keeps fractional income in milli units and saturates', () => {
    const s = createSides(1);
    const before = stockOf(s, 0, FOOD);
    for (let i = 0; i < 4; i++) addStockMilli(s, 0, FOOD, 250);
    expect(stockOf(s, 0, FOOD)).toBe(before + 1);
    addStockMilli(s, 0, FOOD, 0x7fffffff);
    expect(s.stock[FOOD]).toBe(0x7fffffff);
    expect(MILLI).toBe(1000);
  });
});

describe('terraced cost', () => {
  it('rises by terraceMilli per existing item, rounding down', () => {
    expect(terracedCost({ food: 50 }, 0, 20)[FOOD]).toBe(50);
    expect(terracedCost({ food: 50 }, 10, 20)[FOOD]).toBe(60);
    expect(terracedCost({ food: 50, timber: 33 }, 3, 100)).toEqual([65, 42, 0, 0, 0, 0, 0]);
  });
});

describe('side state in hash and snapshots', () => {
  it('is covered field by field', () => {
    const w = createWorld({ seed: 1, map: { width: 32, height: 32 }, playerCount: 2 });
    const base = hashState(w);
    for (const name of SIDE_FIELD_NAMES) {
      const f = w.sides[name];
      const old = f[1]!;
      f[1] = old + 1;
      expect(hashState(w), name).not.toBe(base);
      expect(restoreWorld(snapshotWorld(w)).sides[name][1]).toBe(old + 1);
      f[1] = old;
    }
  });
});
