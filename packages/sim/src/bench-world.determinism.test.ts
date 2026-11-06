import { describe, expect, it } from 'vitest';
import { createBenchWorld, hashBenchWorld, stepBenchWorld } from './bench-world.js';
import { createPrng, nextU32 } from './prng.js';

const MAP = { width: 256, height: 256 };

function run(seed: number, ticks: number): number {
  const w = createBenchWorld(seed, 500, MAP);
  for (let i = 0; i < ticks; i++) stepBenchWorld(w);
  return hashBenchWorld(w);
}

describe('bench world determinism', () => {
  it('same seed gives the same hash across runs', () => {
    expect(run(1234, 600)).toBe(run(1234, 600));
  });

  it('different seeds diverge', () => {
    expect(run(1, 100)).not.toBe(run(2, 100));
  });

  it('matches the recorded golden hash', () => {
    // Guards against accidental changes to integer math or iteration order.
    // Update deliberately when the bench world changes.
    expect(run(42, 200)).toMatchInlineSnapshot(`3139275053`);
  });

  it('prng sequence is stable', () => {
    const rng = createPrng(7);
    expect([nextU32(rng), nextU32(rng), nextU32(rng)]).toMatchInlineSnapshot(`
      [
        50271532,
        266108690,
        4195786334,
      ]
    `);
  });
});
