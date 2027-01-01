/**
 * Seeded PRNG with named streams.
 *
 * Each stream is an independent mulberry32 generator whose seed is derived
 * from the match seed and the stream name. Separate streams keep systems
 * from perturbing each other: adding a map-generation roll never changes
 * combat results. Stream states live in one Uint32Array in a fixed order,
 * so hashing and snapshots are trivial.
 */
import { nextU32, type Prng } from '../prng.js';

/** Stream names in a fixed order. Append only; reordering changes every replay. */
export const RNG_STREAMS = ['map', 'spawn', 'combat', 'stability', 'ai.0', 'ai.1', 'ai.2', 'ai.3', 'religion', 'expedition'] as const;
export type RngStream = (typeof RNG_STREAMS)[number];

const STREAM_INDEX: Readonly<Record<RngStream, number>> = Object.fromEntries(
  RNG_STREAMS.map((name, i) => [name, i]),
) as Record<RngStream, number>;

export interface Rng {
  readonly states: Uint32Array;
}

function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Avalanche mix (murmur3 finalizer). */
function mix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function createRng(seed: number): Rng {
  const states = new Uint32Array(RNG_STREAMS.length);
  RNG_STREAMS.forEach((name, i) => {
    states[i] = mix32((seed >>> 0) ^ fnv1a(name));
  });
  return { states };
}

const scratch: Prng = { state: 0 };

/** Next unsigned 32-bit value from a stream. */
export function rngU32(rng: Rng, stream: RngStream): number {
  const i = STREAM_INDEX[stream];
  scratch.state = rng.states[i]!;
  const v = nextU32(scratch);
  rng.states[i] = scratch.state;
  return v;
}

/** Uniform integer in [0, max), unbiased (rejection sampling). 1 <= max <= 2^32. */
export function rngInt(rng: Rng, stream: RngStream, max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new RangeError(`rngInt: invalid max ${max}`);
  // Largest multiple of max that fits in 2^32; values at or above it are rejected.
  const limit = 0x100000000 - (0x100000000 % max);
  for (;;) {
    const v = rngU32(rng, stream);
    if (v < limit) return v % max;
  }
}

/** Uniform integer in [lo, hi], inclusive. */
export function rngRange(rng: Rng, stream: RngStream, lo: number, hi: number): number {
  return lo + rngInt(rng, stream, hi - lo + 1);
}

/** True with probability num / den. */
export function rngChance(rng: Rng, stream: RngStream, num: number, den: number): boolean {
  return rngInt(rng, stream, den) < num;
}

export function cloneRng(rng: Rng): Rng {
  return { states: rng.states.slice() };
}
