/**
 * Integer trigonometry from checked-in tables.
 *
 * Angles are integers in "angle units": a full turn is ANGLE_FULL (4096),
 * 0 points along +x and angles increase toward +y. Any integer is accepted
 * and wrapped. Results are Q16.16.
 */
import { floorDiv, type Fx } from './fixed.js';
import { ATAN_RATIO, SIN_QUARTER } from './trig-tables.js';

export type Angle = number;

export const ANGLE_QUARTER = 1024;
export const ANGLE_HALF = ANGLE_QUARTER * 2;
export const ANGLE_FULL = ANGLE_QUARTER * 4;
const ANGLE_MASK = ANGLE_FULL - 1;
const ATAN_STEPS = ATAN_RATIO.length - 1;

/** Wraps any integer angle into [0, ANGLE_FULL). */
export function wrapAngle(a: Angle): Angle {
  return a & ANGLE_MASK;
}

export function fxSin(a: Angle): Fx {
  const w = a & ANGLE_MASK;
  const quadrant = w >> 10;
  const i = w & (ANGLE_QUARTER - 1);
  switch (quadrant) {
    case 0:
      return SIN_QUARTER[i]!;
    case 1:
      return SIN_QUARTER[ANGLE_QUARTER - i]!;
    case 2:
      return 0 - SIN_QUARTER[i]!; // 0 - x avoids -0
    default:
      return 0 - SIN_QUARTER[ANGLE_QUARTER - i]!;
  }
}

export function fxCos(a: Angle): Fx {
  return fxSin(a + ANGLE_QUARTER);
}

/** Angle of the vector (x, y), in [0, ANGLE_FULL). Returns 0 for (0, 0). */
export function fxAtan2(y: Fx, x: Fx): Angle {
  if (x === 0 && y === 0) return 0;
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  // Angle within the first octant: atan(min / max) in [0, 45 degrees].
  const swap = ay > ax;
  const num = swap ? ax : ay;
  const den = swap ? ay : ax;
  // Round to the nearest table entry: floor((2 * num * steps + den) / (2 * den)).
  const idx = floorDiv(2 * num * ATAN_STEPS + den, 2 * den);
  let a = ATAN_RATIO[idx]!;
  if (swap) a = ANGLE_QUARTER - a;
  if (x < 0) a = ANGLE_HALF - a;
  if (y < 0) a = ANGLE_FULL - a;
  return a & ANGLE_MASK;
}

/** Unit vector for an angle, as [x, y] in Q16.16. */
export function fxDirection(a: Angle): [Fx, Fx] {
  return [fxCos(a), fxSin(a)];
}

