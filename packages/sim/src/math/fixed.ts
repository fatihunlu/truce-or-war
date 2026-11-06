/**
 * Q16.16 fixed-point arithmetic on plain JS numbers.
 *
 * A Fx value is an integer in the int32 range; its real value is raw / 65536.
 * Every helper is exact: no intermediate value reaches 2^53, so results are
 * identical on every JS engine. Rounding is always floor (toward -infinity),
 * matching `>>`. Results outside the int32 range saturate to FX_MIN / FX_MAX.
 */
import { FX_ONE, FX_SHIFT } from '@truce-or-war/protocol';

export type Fx = number;

export { FX_ONE, FX_SHIFT };
export const FX_HALF = FX_ONE >> 1;
export const FX_MAX = 0x7fffffff;
export const FX_MIN = -0x80000000;
const LOW_MASK = FX_ONE - 1;

function saturate(v: number): Fx {
  // `| 0` is exact in range and normalises -0 to +0.
  return v > FX_MAX ? FX_MAX : v < FX_MIN ? FX_MIN : v | 0;
}

/**
 * Exact floor(n / d) for safe integers n and d (d != 0).
 * Double division may round across an integer boundary; the remainder check corrects it.
 */
export function floorDiv(n: number, d: number): number {
  if (d === 0) throw new RangeError('floorDiv: division by zero');
  if (d < 0) {
    n = -n;
    d = -d;
  }
  let q = Math.floor(n / d);
  const r = n - q * d; // |q * d| is within one d of |n|, so it stays exact.
  if (r < 0) q -= 1;
  else if (r >= d) q += 1;
  return q;
}

export function fxFromInt(i: number): Fx {
  return saturate(i * FX_ONE);
}

/** floor(value). */
export function fxToInt(a: Fx): number {
  return a >> FX_SHIFT;
}

/** num / den as Fx, for content data such as per-mille values. */
export function fxFromRatio(num: number, den: number): Fx {
  return saturate(floorDiv(num * FX_ONE, den));
}

/** a * b, floor-rounded. |a|, |b| < 2^31, so each partial product is below 2^47. */
export function fxMul(a: Fx, b: Fx): Fx {
  const hi = b >> FX_SHIFT; // floor(b / 65536), |hi| <= 2^15
  const lo = b & LOW_MASK; // 0 .. 65535, b = hi * 65536 + lo
  return saturate(a * hi + Math.floor((a * lo) / FX_ONE));
}

/** a / b, floor-rounded. Throws on b = 0. a * 65536 stays below 2^47. */
export function fxDiv(a: Fx, b: Fx): Fx {
  return saturate(floorDiv(a * FX_ONE, b));
}
