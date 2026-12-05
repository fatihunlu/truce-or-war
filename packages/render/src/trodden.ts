/**
 * Trodden earth and paths (terrain look plan, phase 4). Cosmetic only.
 *
 * A field of TRODDEN_RES texels per tile. Each new building stamps a rounded
 * apron of earth around its footprint and a path to the nearest earlier
 * building within PATH_REACH tiles, with a gentle bend; a path that would
 * cross water or rock is left out.
 */
import { hash2, smoothstep } from './noise.js';

/** Trodden-earth texels per tile edge. */
export const TRODDEN_RES = 4;
/** A path joins a new building to the nearest earlier one within this many tiles. */
export const PATH_REACH = 14;

export interface Trodden {
  /** 0..255 per texel, row by row; (width * TRODDEN_RES) x (height * TRODDEN_RES). */
  readonly data: Uint8Array;
  readonly tw: number;
  readonly th: number;
  /** A building with footprint half-edge `half` centred on (x, z) has appeared. */
  tread(x: number, z: number, half: number): void;
  /** How trodden the ground is at a point, 0 to 1. */
  at(x: number, z: number): number;
}

export function createTrodden(width: number, height: number, blocks: (x: number, z: number) => boolean, seed: number): Trodden {
  const tw = width * TRODDEN_RES;
  const th = height * TRODDEN_RES;
  const data = new Uint8Array(tw * th);
  const pads: { x: number; z: number; half: number }[] = [];
  /** Earth in a rounded square (superellipse) of half-size `half` around (x, z), soft at the rim. */
  const stamp = (x: number, z: number, half: number, strength: number): void => {
    const r = half * TRODDEN_RES;
    const cx = x * TRODDEN_RES - 0.5;
    const cz = z * TRODDEN_RES - 0.5;
    for (let j = Math.max(0, Math.floor(cz - r - 1)); j <= Math.min(th - 1, Math.ceil(cz + r + 1)); j++) {
      for (let i = Math.max(0, Math.floor(cx - r - 1)); i <= Math.min(tw - 1, Math.ceil(cx + r + 1)); i++) {
        const u = Math.abs(i - cx) / r;
        const v = Math.abs(j - cz) / r;
        const d = Math.sqrt(Math.sqrt(u ** 4 + v ** 4));
        if (d >= 1) continue;
        const k = j * tw + i;
        data[k] = Math.max(data[k]!, Math.round(255 * strength * (1 - smoothstep(0.55, 1, d))));
      }
    }
  };
  const path = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.ceil(len * TRODDEN_RES);
    const px = -(bz - az) / len;
    const pz = (bx - ax) / len;
    const bend = (hash2(Math.round(ax * 7 + bx), Math.round(az * 7 + bz), seed + 9) - 0.5) * len * 0.3;
    const point = (t: number): [number, number] => [ax + (bx - ax) * t + px * bend * 4 * t * (1 - t), az + (bz - az) * t + pz * bend * 4 * t * (1 - t)];
    for (let s = 0; s <= steps; s++) if (blocks(...point(s / steps))) return;
    for (let s = 0; s <= steps; s++) stamp(...point(s / steps), 0.22, 0.6);
  };
  return {
    data,
    tw,
    th,
    tread(x, z, half) {
      stamp(x, z, half + 0.55, 0.75);
      let best: { x: number; z: number; half: number } | null = null;
      let bestD = PATH_REACH;
      for (const pad of pads) {
        const d = Math.hypot(pad.x - x, pad.z - z);
        if (d < bestD && d > half + pad.half) {
          bestD = d;
          best = pad;
        }
      }
      if (best) path(x, z, best.x, best.z);
      pads.push({ x, z, half });
    },
    at(x, z) {
      const i = Math.min(tw - 1, Math.max(0, Math.floor(x * TRODDEN_RES)));
      const j = Math.min(th - 1, Math.max(0, Math.floor(z * TRODDEN_RES)));
      return data[j * tw + i]! / 255;
    },
  };
}
