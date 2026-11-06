import { describe, expect, it } from 'vitest';
import { FX_MAX, FX_ONE, fxFromInt } from './fixed.js';
import { fxLength, fxSqrt, isqrt } from './isqrt.js';
import { createPrng, nextU32 } from '../prng.js';

/** r = floor(sqrt(n)) iff r^2 <= n < (r + 1)^2, checked in BigInt. */
function isFloorSqrt(n: number, r: number): boolean {
  const N = BigInt(n);
  const R = BigInt(r);
  return R * R <= N && N < (R + 1n) * (R + 1n);
}

describe('isqrt', () => {
  it('is exact at boundaries', () => {
    const MAX = Number.MAX_SAFE_INTEGER;
    const cases = [0, 1, 2, 3, 4, 15, 16, 17, 2 ** 31, 2 ** 32 - 1, 2 ** 32, 2 ** 52, MAX, MAX - 1, 94906265 ** 2, 94906265 ** 2 - 1];
    for (const n of cases) expect(isFloorSqrt(n, isqrt(n)), String(n)).toBe(true);
  });

  it('is exact for perfect squares and their neighbours', () => {
    for (let r = 0; r < 3000; r += 7) {
      expect(isqrt(r * r)).toBe(r);
      if (r > 0) expect(isqrt(r * r - 1)).toBe(r - 1);
    }
  });

  it('is exact for random safe integers', () => {
    const rng = createPrng(5);
    for (let i = 0; i < 500; i++) {
      const n = nextU32(rng) * 2 ** 21 + (nextU32(rng) >>> 11); // up to 2^53 - 1
      expect(isFloorSqrt(n, isqrt(n)), String(n)).toBe(true);
    }
  });

  it('rejects invalid input', () => {
    expect(() => isqrt(-1)).toThrow(RangeError);
    expect(() => isqrt(1.5)).toThrow(RangeError);
    expect(() => isqrt(2 ** 53)).toThrow(RangeError);
  });
});

describe('fxSqrt and fxLength', () => {
  it('computes fixed-point roots', () => {
    expect(fxSqrt(fxFromInt(9))).toBe(fxFromInt(3));
    expect(fxSqrt(FX_ONE >> 2)).toBe(FX_ONE >> 1);
    expect(isFloorSqrt(FX_MAX * FX_ONE, fxSqrt(FX_MAX))).toBe(true);
  });

  it('computes vector length', () => {
    expect(fxLength(fxFromInt(3), fxFromInt(-4))).toBe(fxFromInt(5));
    // Map diagonal, the longest gameplay distance.
    const d = fxFromInt(256);
    expect(isFloorSqrt(2 * d * d, fxLength(d, d))).toBe(true);
  });

  it('rejects vectors whose squared length is unsafe', () => {
    expect(() => fxLength(2 ** 27, 2 ** 27)).toThrow(RangeError);
  });
});
