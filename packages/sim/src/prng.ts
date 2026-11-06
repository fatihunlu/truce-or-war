/**
 * Small seeded PRNG (mulberry32). Integer-only and deterministic across engines.
 * M1 replaces this with named streams; the algorithm can stay.
 */
export interface Prng {
  state: number;
}

export function createPrng(seed: number): Prng {
  return { state: seed >>> 0 };
}

/** Next unsigned 32-bit integer. */
export function nextU32(rng: Prng): number {
  rng.state = (rng.state + 0x6d2b79f5) >>> 0;
  let t = rng.state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

/** Integer in [0, max). `max` must be a positive integer below 2^31. */
export function nextInt(rng: Prng, max: number): number {
  return nextU32(rng) % max;
}
