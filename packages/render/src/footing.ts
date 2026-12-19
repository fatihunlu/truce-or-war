/**
 * How things with a flat base stand on sloping ground. A base or a ring laid
 * level at the height of its middle sinks its uphill half into the slope
 * (the hero's gilded base showed it most), so figures and rings are sheared
 * along the ground instead: the base follows the slope and the figure on it
 * stays upright.
 */
import type { Heightfield } from './terrain.js';

export interface Footing {
  /** Height the middle stands at. */
  y: number;
  /** Rise of the ground per tile along x and z. */
  gx: number;
  gz: number;
}

/** Level ground: ships, and what lies on a building's pad. */
export const LEVEL: Readonly<Footing> = { y: 0, gx: 0, gz: 0 };

/** Steepest rise a figure follows; beyond it (a pad's edge, a cliff) it would look bent. */
const MAX_RISE = 0.9;
/** On hollow ground the base is raised clear of the sides, at most this much (tiles). */
const MAX_CLEARANCE = 0.2;
const POINTS = 8;
const COS = Array.from({ length: POINTS }, (_, i) => Math.cos((i / POINTS) * Math.PI * 2));
const SIN = Array.from({ length: POINTS }, (_, i) => Math.sin((i / POINTS) * Math.PI * 2));
const heights = new Float64Array(POINTS);

export const newFooting = (): Footing => ({ y: 0, gx: 0, gz: 0 });

/** The plane a base of radius `r` at (x, z) rests on: the ground's slope around it, clear of the ground on every side. */
export function footing(hf: Pick<Heightfield, 'sample'>, x: number, z: number, r: number, out: Footing): Footing {
  const y = hf.sample(x, z);
  let gx = 0;
  let gz = 0;
  for (let i = 0; i < POINTS; i++) {
    const h = hf.sample(x + COS[i]! * r, z + SIN[i]! * r);
    heights[i] = h;
    gx += h * COS[i]!;
    gz += h * SIN[i]!;
  }
  // Least squares over the circle.
  gx /= (POINTS / 2) * r;
  gz /= (POINTS / 2) * r;
  const rise = Math.hypot(gx, gz);
  if (rise > MAX_RISE) {
    gx *= MAX_RISE / rise;
    gz *= MAX_RISE / rise;
  }
  let clear = 0;
  for (let i = 0; i < POINTS; i++) clear = Math.max(clear, heights[i]! - (y + gx * COS[i]! * r + gz * SIN[i]! * r));
  out.y = y + Math.min(MAX_CLEARANCE, clear);
  out.gx = gx;
  out.gz = gz;
  return out;
}

/** Shears the column-major matrix at `o` in `e` so what was level follows the slope; upright stays upright. */
export function followSlope(e: Float32Array | number[], o: number, f: Readonly<Footing>): void {
  if (f.gx === 0 && f.gz === 0) return;
  for (let c = o; c < o + 12; c += 4) e[c + 1] = e[c + 1]! + f.gx * e[c]! + f.gz * e[c + 2]!;
}
