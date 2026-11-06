/**
 * Integer square roots without Math.sqrt.
 */
import { FX_ONE, floorDiv, type Fx } from './fixed.js';

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/** floor(sqrt(n)) for an integer 0 <= n <= 2^53 - 1. */
export function isqrt(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`isqrt: invalid input ${n}`);
  if (n < 2) return n;
  // Initial guess: a power of two at or above sqrt(n).
  let x = 1;
  let p = 1;
  while (p < n) {
    p *= 4;
    x *= 2;
  }
  // Newton iteration decreases monotonically to floor(sqrt(n)).
  for (;;) {
    const y = Math.floor((x + floorDiv(n, x)) / 2);
    if (y >= x) return x;
    x = y;
  }
}

/** sqrt of a non-negative Fx. a * 65536 < 2^47. */
export function fxSqrt(a: Fx): Fx {
  if (a < 0) throw new RangeError('fxSqrt: negative input');
  return isqrt(a * FX_ONE);
}

/**
 * Length of the vector (dx, dy) in the same Fx units.
 * Requires dx^2 + dy^2 to be a safe integer (|dx|, |dy| below about 2^26,
 * i.e. 1,024 tiles); map-scale distances are far inside this.
 */
export function fxLength(dx: Fx, dy: Fx): Fx {
  const sq = dx * dx + dy * dy;
  if (sq > MAX_SAFE) throw new RangeError('fxLength: vector too long');
  return isqrt(sq);
}
