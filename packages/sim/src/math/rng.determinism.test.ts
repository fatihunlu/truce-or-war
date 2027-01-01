import { describe, expect, it } from 'vitest';
import { RNG_STREAMS, cloneRng, createRng, rngChance, rngInt, rngRange, rngU32 } from './rng.js';

describe('named RNG streams', () => {
  it('are reproducible from the seed', () => {
    const a = createRng(99);
    const b = createRng(99);
    for (let i = 0; i < 100; i++) expect(rngU32(a, 'combat')).toBe(rngU32(b, 'combat'));
  });

  it('are independent: drawing from one stream does not change another', () => {
    const a = createRng(99);
    const b = createRng(99);
    for (let i = 0; i < 50; i++) rngU32(a, 'map');
    expect(rngU32(a, 'combat')).toBe(rngU32(b, 'combat'));
  });

  it('start in distinct states for every stream and seed', () => {
    const seen = new Set<number>();
    for (const seed of [0, 1, 2, 0xffffffff]) for (const s of createRng(seed).states) seen.add(s);
    expect(seen.size).toBe(4 * RNG_STREAMS.length);
  });

  it('match recorded golden values', () => {
    // Guards replays: changing derivation or the generator breaks this deliberately.
    const rng = createRng(2026);
    expect(RNG_STREAMS.map((s) => rngU32(rng, s))).toMatchInlineSnapshot(`
      [
        710099966,
        3136781368,
        2942733958,
        5191633,
        1805279601,
        2970877282,
        4000314378,
        4175001542,
        4259489475,
        1941765462,
      ]
    `);
  });

  it('clone into an identical, separate state', () => {
    const a = createRng(5);
    rngU32(a, 'ai.2');
    const b = cloneRng(a);
    expect(rngU32(b, 'ai.2')).toBe(rngU32(a, 'ai.2'));
    rngU32(b, 'ai.2');
    expect(b.states).not.toEqual(a.states);
  });
});

describe('rngInt, rngRange and rngChance', () => {
  it('stay within bounds, including the 2^32 edge', () => {
    const rng = createRng(1);
    for (let i = 0; i < 2000; i++) {
      const v = rngInt(rng, 'spawn', 7);
      expect(v >= 0 && v < 7).toBe(true);
      const r = rngRange(rng, 'spawn', -3, 3);
      expect(r >= -3 && r <= 3).toBe(true);
    }
    expect(rngInt(rng, 'spawn', 1)).toBe(0);
    const big = rngInt(rng, 'spawn', 0x100000000);
    expect(big >= 0 && big < 0x100000000).toBe(true);
  });

  it('are roughly uniform', () => {
    const rng = createRng(3);
    const counts = new Array<number>(6).fill(0);
    for (let i = 0; i < 60000; i++) counts[rngInt(rng, 'combat', 6)]!++;
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(400);
  });

  it('honour probability edges', () => {
    const rng = createRng(4);
    expect(rngChance(rng, 'stability', 0, 10)).toBe(false);
    expect(rngChance(rng, 'stability', 10, 10)).toBe(true);
  });

  it('reject invalid ranges', () => {
    const rng = createRng(4);
    expect(() => rngInt(rng, 'map', 0)).toThrow(RangeError);
    expect(() => rngInt(rng, 'map', 2.5)).toThrow(RangeError);
  });
});
