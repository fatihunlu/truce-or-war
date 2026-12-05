/**
 * Faceted rock (terrain look plan, phase 3). Cosmetic only.
 *
 * - Rock masses: mountains and the crags behind mine sites get their own
 *   low-poly meshes over the ground. A grid of a few cells per tile, corners
 *   jittered so the triangles are irregular, one flat-shaded colour per
 *   face. The rim sinks just under the ground, so the mass grows out of the
 *   land; inside it rises over the ground mesh. Shared corners are computed
 *   from global grid indices, so meshes built per chunk meet without cracks.
 * - Boulders: a handful of jittered, flat-bottomed polyhedra, scaled and
 *   tinted per instance, so no two look alike.
 * - Ore crystals: clusters of pointed hexagonal prisms for mine sites.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { hash2 } from './noise.js';

/** Which cells of a map-wide grid belong to a mass. */
export interface MassGrid {
  /** Cells per tile edge. */
  readonly res: number;
  /** Cells across and down the whole map. */
  readonly cw: number;
  readonly ch: number;
  /** 1 where the cell is part of the mass, row by row. */
  readonly inside: Uint8Array;
}

export interface MassSpec {
  readonly grid: MassGrid;
  readonly seed: number;
  /** Corner jitter as a share of a cell (0 to under 0.5). */
  readonly jitter: number;
  /** How far the rim sinks under the ground. */
  readonly sink: number;
  /** Ground height at a point (the rim follows it). */
  ground(x: number, z: number): number;
  /** Height of an inner corner at (x, z); `vi`, `vj` are its global grid indices. */
  height(x: number, z: number, vi: number, vj: number): number;
  /** Linear colour of a face from its centre and unit normal; writes into `out`. */
  colour(cx: number, cy: number, cz: number, nx: number, ny: number, nz: number, out: Color): void;
}

/** Whether grid corner (vi, vj) touches a cell outside the mass (or the map edge). */
export function isRim(grid: MassGrid, vi: number, vj: number): boolean {
  for (let dj = -1; dj <= 0; dj++) {
    for (let di = -1; di <= 0; di++) {
      const i = vi + di;
      const j = vj + dj;
      if (i < 0 || j < 0 || i >= grid.cw || j >= grid.ch || grid.inside[j * grid.cw + i] === 0) return true;
    }
  }
  return false;
}

/**
 * Distance in tiles from each grid corner to the mass's rim (0 on and
 * outside the rim). Two-pass chamfer over the corners.
 */
export function rimDistance(grid: MassGrid): Float32Array {
  const w = grid.cw + 1;
  const h = grid.ch + 1;
  const d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = isRim(grid, i, j) ? 0 : 1e9;
  const D = Math.SQRT2;
  const relax = (k: number, n: number, cost: number): void => {
    const v = d[n]! + cost;
    if (v < d[k]!) d[k] = v;
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (i > 0) relax(k, k - 1, 1);
      if (j > 0) {
        relax(k, k - w, 1);
        if (i > 0) relax(k, k - w - 1, D);
        if (i < w - 1) relax(k, k - w + 1, D);
      }
    }
  }
  for (let j = h - 1; j >= 0; j--) {
    for (let i = w - 1; i >= 0; i--) {
      const k = j * w + i;
      if (i < w - 1) relax(k, k + 1, 1);
      if (j < h - 1) {
        relax(k, k + w, 1);
        if (i < w - 1) relax(k, k + w + 1, D);
        if (i > 0) relax(k, k + w - 1, D);
      }
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = d[k]! / grid.res;
  return d;
}

/**
 * The mass over cells [i0, i1) x [j0, j1) of the grid: two flat-shaded
 * triangles per inside cell, with `position`, `normal` and `color`. Null when
 * no cell there is inside.
 */
export function buildMass(spec: MassSpec, i0: number, j0: number, i1: number, j1: number): BufferGeometry | null {
  const { grid, seed, jitter, sink } = spec;
  const { res, cw, ch } = grid;
  const w = cw + 1;
  const corners = new Map<number, [number, number, number]>();
  const corner = (vi: number, vj: number): [number, number, number] => {
    const key = vj * w + vi;
    let c = corners.get(key);
    if (c) return c;
    // Map-edge corners stay put so the mass never leaves the map.
    const jx = vi === 0 || vi === cw ? 0 : (hash2(vi, vj, seed) - 0.5) * 2 * jitter;
    const jz = vj === 0 || vj === ch ? 0 : (hash2(vi, vj, seed + 1) - 0.5) * 2 * jitter;
    const x = (vi + jx) / res;
    const z = (vj + jz) / res;
    const y = isRim(grid, vi, vj) ? spec.ground(x, z) - sink : spec.height(x, z, vi, vj);
    c = [x, y, z];
    corners.set(key, c);
    return c;
  };
  const pos: number[] = [];
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      if (grid.inside[j * cw + i] === 0) continue;
      const p00 = corner(i, j);
      const p10 = corner(i + 1, j);
      const p01 = corner(i, j + 1);
      const p11 = corner(i + 1, j + 1);
      // Both diagonals in a random mix, so no grid lines show; both wind upward.
      if (hash2(i, j, seed + 2) < 0.5) pos.push(...p00, ...p01, ...p10, ...p10, ...p01, ...p11);
      else pos.push(...p00, ...p01, ...p11, ...p00, ...p11, ...p10);
    }
  }
  if (pos.length === 0) return null;
  const positions = new Float32Array(pos);
  const normals = new Float32Array(positions.length);
  const colours = new Float32Array(positions.length);
  const a = new Vector3();
  const b = new Vector3();
  const n = new Vector3();
  const col = new Color();
  for (let t = 0; t < positions.length; t += 9) {
    a.set(positions[t + 3]! - positions[t]!, positions[t + 4]! - positions[t + 1]!, positions[t + 5]! - positions[t + 2]!);
    b.set(positions[t + 6]! - positions[t]!, positions[t + 7]! - positions[t + 1]!, positions[t + 8]! - positions[t + 2]!);
    n.crossVectors(a, b).normalize();
    const cx = (positions[t]! + positions[t + 3]! + positions[t + 6]!) / 3;
    const cy = (positions[t + 1]! + positions[t + 4]! + positions[t + 7]!) / 3;
    const cz = (positions[t + 2]! + positions[t + 5]! + positions[t + 8]!) / 3;
    spec.colour(cx, cy, cz, n.x, n.y, n.z, col);
    for (let v = 0; v < 9; v += 3) {
      normals[t + v] = n.x;
      normals[t + v + 1] = n.y;
      normals[t + v + 2] = n.z;
      colours[t + v] = col.r;
      colours[t + v + 1] = col.g;
      colours[t + v + 2] = col.b;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colours, 3));
  g.computeBoundingSphere();
  return g;
}

/* ------------------------------------------------------------------ boulders */

/** Flat-shaded, non-indexed geometry with per-face colours from triangles. */
function faceted(pos: number[], colourOf: (ny: number, face: number) => [number, number, number]): BufferGeometry {
  const positions = new Float32Array(pos);
  const normals = new Float32Array(positions.length);
  const colours = new Float32Array(positions.length);
  const a = new Vector3();
  const b = new Vector3();
  const n = new Vector3();
  for (let t = 0, f = 0; t < positions.length; t += 9, f++) {
    a.set(positions[t + 3]! - positions[t]!, positions[t + 4]! - positions[t + 1]!, positions[t + 5]! - positions[t + 2]!);
    b.set(positions[t + 6]! - positions[t]!, positions[t + 7]! - positions[t + 1]!, positions[t + 8]! - positions[t + 2]!);
    n.crossVectors(a, b).normalize();
    const c = colourOf(n.y, f);
    for (let v = 0; v < 9; v += 3) {
      normals.set([n.x, n.y, n.z], t + v);
      colours.set(c, t + v);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colours, 3));
  g.computeBoundingSphere();
  return g;
}

const ICO_T = (1 + Math.sqrt(5)) / 2;
const ICO_VERTS: readonly (readonly [number, number, number])[] = [
  [-1, ICO_T, 0], [1, ICO_T, 0], [-1, -ICO_T, 0], [1, -ICO_T, 0], [0, -1, ICO_T], [0, 1, ICO_T],
  [0, -1, -ICO_T], [0, 1, -ICO_T], [ICO_T, 0, -1], [ICO_T, 0, 1], [-ICO_T, 0, -1], [-ICO_T, 0, 1],
];
const ICO_FACES: readonly (readonly [number, number, number])[] = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

/** Number of boulder shapes. */
export const BOULDERS = 8;
const STONE = new Color(0x8c8780);
const MOSS = new Color(0x6f7a4a);

/**
 * A boulder about one unit across with its base near y = 0: an icosahedron
 * with each corner pushed in or out, squashed and cut flat underneath. Faces
 * vary a little in shade; some upward faces carry moss.
 */
export function boulderGeometry(variant: number, seed: number): BufferGeometry {
  const r = (k: number): number => hash2(variant, k, seed + 501);
  const squash = 0.55 + r(0) * 0.3;
  const verts = ICO_VERTS.map(([x, y, z], k) => {
    const len = Math.hypot(x, y, z);
    const push = 0.72 + r(10 + k) * 0.5;
    return [(x / len) * push * 0.5, Math.max(-0.22, (y / len) * push * 0.5 * squash), (z / len) * push * 0.5 * (0.8 + r(1) * 0.4)] as const;
  });
  const pos: number[] = [];
  for (const [a, b, c] of ICO_FACES) pos.push(...verts[a]!, ...verts[b]!, ...verts[c]!);
  const lift = 0.22;
  for (let i = 1; i < pos.length; i += 3) pos[i] = pos[i]! + lift;
  return faceted(pos, (ny, f) => {
    const shade = 0.9 + hash2(variant, 40 + f, seed) * 0.18;
    const moss = ny > 0.72 && hash2(variant, 80 + f, seed) < 0.45 ? 0.55 : 0;
    const c = STONE.clone().lerp(MOSS, moss).multiplyScalar(shade);
    return [c.r, c.g, c.b];
  });
}

/* ------------------------------------------------------------------ crystals */

export const CRYSTAL_KINDS = 3;
const ORE_LIGHT = new Color(0xf2cd5c);
const ORE_DARK = new Color(0xb88628);

/**
 * A cluster of ore crystals about one unit tall: pointed hexagonal prisms
 * leaning out from a common foot, in two golden tones.
 */
export function crystalGeometry(variant: number, seed: number): BufferGeometry {
  const r = (k: number): number => hash2(variant, k, seed + 733);
  const count = 4 + Math.floor(r(0) * 3);
  const pos: number[] = [];
  const tones: number[] = [];
  const m = new Matrix4();
  const q = new Quaternion();
  const axis = new Vector3();
  const p = new Vector3();
  for (let k = 0; k < count; k++) {
    const len = (k === 0 ? 1 : 0.45 + r(10 + k) * 0.45);
    const rad = 0.09 + r(20 + k) * 0.05;
    const lean = k === 0 ? r(30) * 0.25 : 0.35 + r(30 + k) * 0.45;
    const dir = r(40 + k) * Math.PI * 2;
    axis.set(Math.cos(dir), 0, Math.sin(dir));
    q.setFromAxisAngle(axis, lean);
    m.compose(new Vector3((r(50 + k) - 0.5) * 0.2, -0.05, (r(60 + k) - 0.5) * 0.2), q, new Vector3(1, 1, 1));
    const ring = (y: number, s: number): Vector3[] =>
      Array.from({ length: 6 }, (_, i) => new Vector3(Math.cos((i / 6) * Math.PI * 2) * rad * s, y, Math.sin((i / 6) * Math.PI * 2) * rad * s).applyMatrix4(m));
    const low = ring(0, 1);
    const high = ring(len * 0.72, 1);
    const tip = p.set(0, len, 0).applyMatrix4(m).clone();
    const before = pos.length;
    for (let i = 0; i < 6; i++) {
      const i2 = (i + 1) % 6;
      pos.push(...low[i]!.toArray(), ...high[i]!.toArray(), ...low[i2]!.toArray());
      pos.push(...low[i2]!.toArray(), ...high[i]!.toArray(), ...high[i2]!.toArray());
      pos.push(...high[i]!.toArray(), ...tip.toArray(), ...high[i2]!.toArray());
    }
    const tone = r(70 + k);
    for (let t = before; t < pos.length; t += 9) tones.push(tone);
  }
  return faceted(pos, (ny, f) => {
    // Facets facing up catch the light; each crystal keeps its own tone.
    const c = ORE_DARK.clone().lerp(ORE_LIGHT, 0.35 + tones[f]! * 0.5).multiplyScalar(0.92 + Math.max(0, ny) * 0.2);
    return [c.r, c.g, c.b];
  });
}
