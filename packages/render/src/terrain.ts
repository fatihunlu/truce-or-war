/**
 * Terrain from simulation tiles. Cosmetic only: height never feeds back into
 * gameplay.
 *
 * - Height: shaped at tile corners from the tile types (rolling plains, bumpy
 *   hills, ridged mountains, lake beds that deepen away from the shore), then
 *   smoothed onto a grid of HF_RES points per tile edge; levelled under
 *   buildings as they appear.
 * - Ground colour in TSL, in layers that each have a reason to be where they
 *   are: lush grass by woods and in hollows, dry grass on hills and crests,
 *   earth, gravel and rock (read from three sides) on slopes, trodden earth
 *   and paths around buildings (trodden.ts), ore colour on mine sites. Hills
 *   shade in gentle facets; a fine relief bump on Medium and High.
 * - Grass tufts, flowers and pebbles near the camera on Medium and High
 *   (groundcover.ts).
 * - Lake shores from the smoothed shore field: beach, wet band, a bed that
 *   darkens with depth; the water itself is in water.ts.
 * - Soft territory borders, fog that dims and greys explored land; unexplored
 *   land lies under clouds (clouds.ts).
 * - Land past the map edge (apron.ts), shaded by the same ground shader: the
 *   map's own data fades out a few tiles past the edge, the land greys a
 *   little so the playable edge reads, and woods and snow come from height
 *   and slope alone.
 * - Rock masses (rocks.ts): mountains and the crags behind mine sites as
 *   faceted low-poly meshes over the ground, snow on high flat faces, ore
 *   seams on the crag faces toward their sites.
 * - Scenery: woods from forest.ts (kit trees, our own bushes, logs and
 *   stumps, swaying in the wind); our own boulders at the foot of mountains,
 *   as scree and on hills; ore crystals on crags and mine sites. Instanced
 *   per chunk; far chunks draw each wood as one faceted canopy instead.
 */
import { CRAG, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, cragDirection } from '@truce-or-war/content';
import { FOG_EXPLORED, FOG_VISIBLE } from '@truce-or-war/protocol';
import {
  BufferAttribute, BufferGeometry, type Camera, Color, ConeGeometry, DataTexture, Group, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, type Material, Matrix4, Mesh, MeshLambertNodeMaterial, MeshPhongNodeMaterial, type Node, Quaternion, RGBAFormat, RedFormat, RepeatWrapping,
  UnsignedByteType, Vector3,
} from 'three/webgpu';
import {
  attribute, color, cos, cross, dFdx, dFdy, dot, float, instanceIndex, max, mix, normalize, normalLocal, positionGeometry, positionLocal, positionWorld, sign, sin,
  smoothstep, texture, transformNormalToView, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import type { Models } from './models.js';
import { blur, fbm, hash2, ridged, smoothstep as smooth, tileableNoise, valueNoise } from './noise.js';
import { createGroundCover } from './groundcover.js';
import {
  BUSHES, type ForestKind, PINES, TREES, bushGeometry, canopyColour, canopyGrid, canopyHeight, logGeometry, scatterForest, stumpGeometry,
} from './forest.js';
import type { LeafyTree } from './leaves.js';
import { createTrodden } from './trodden.js';
import { BOULDERS, CRYSTAL_KINDS, type MassGrid, type MassSpec, boulderGeometry, buildMass, crystalGeometry, rimDistance } from './rocks.js';
import { TEAM_COLORS } from './palette.js';
import { SHORE, WATER_LEVEL, createWater, shoreAt, shoreField, shoreTexture } from './water.js';
import { apronHeight, createApron } from './apron.js';
import { createClouds, outsideNode } from './clouds.js';

export const CHUNK_TILES = 32;
/** Water surface height; lake shores are kept just above it. */
const WATER = WATER_LEVEL;
/** How far tree tops sway in the wind, per unit of height squared. */
const WIND_BEND = 0.035;
/** Fine relief bump strength on Medium and High. */
const RELIEF = 0.25;
/** Levelled ground blends back into the land over this many tiles around a building. */
const PAD_FALLOFF = 2.5;
/** Scenery chunks farther than this from the camera draw simple tree shapes and no rocks. */
const LOD_DISTANCE = 150;
/**
 * Adaptive detail for weak GPUs: after the first seconds, frames slower than
 * ADAPT_SLOW_FRAME_S for ADAPT_HOLD_S in total cut the detail distance by
 * LOD_STEP, down to simple trees everywhere. It never rises again in a match.
 */
const ADAPT_WARMUP_S = 3;
const ADAPT_SLOW_FRAME_S = 0.025;
const ADAPT_HOLD_S = 1.5;
const LOD_STEP = 30;

/** Per-type weights at tile corners: the share of the (up to four) tiles touching each corner. */
function cornerShare(tiles: Uint8Array, width: number, height: number, test: (b: number) => boolean): Float32Array {
  const w1 = width + 1;
  const out = new Float32Array(w1 * (height + 1));
  for (let y = 0; y <= height; y++) {
    for (let x = 0; x <= width; x++) {
      let hit = 0;
      let n = 0;
      for (let dy = -1; dy <= 0; dy++) {
        for (let dx = -1; dx <= 0; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          if (tx < 0 || ty < 0 || tx >= width || ty >= height) continue;
          if (test(tiles[ty * width + tx]!)) hit++;
          n++;
        }
      }
      out[y * w1 + x] = hit / n;
    }
  }
  return out;
}

const typeOf = (b: number): number => b & TILE_TYPE_MASK;
/** Fractal noise (about -1 to 1) mapped to 0..1. */
const unit = (v: number): number => Math.min(1, Math.max(0, v * 0.8 + 0.5));

/** In-place 3x3 box blur with clamped edges; `tmp` is scratch of the same size. */
function box3(a: Float32Array, tmp: Float32Array, w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) tmp[row + x] = (a[row + Math.max(0, x - 1)]! + a[row + x]! + a[row + Math.min(w - 1, x + 1)]!) / 3;
  }
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w;
    const down = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) a[y * w + x] = (tmp[up + x]! + tmp[y * w + x]! + tmp[down + x]!) / 3;
  }
}

/**
 * A rock face behind a mine site: an oval mound whose steep side faces the
 * site, set back from it so the Mine is built at its foot. Cosmetic only.
 */
export interface Crag {
  /** Centre of the mound, in tile units. */
  readonly x: number;
  readonly z: number;
  /** Unit vector from the site toward the mound (away from the nearest start). */
  readonly ax: number;
  readonly az: number;
  readonly height: number;
  /** The mine-site tile index. */
  readonly site: number;
}

/** The mound's shape comes from content CRAG (tenths of a tile), so it stands over the tiles the simulation blocks. */
const CRAG_OFFSET = CRAG.offsetTenths / 10;
const CRAG_ALONG = CRAG.alongTenths / 10;
const CRAG_FRONT = CRAG.frontTenths / 10;
const CRAG_BACK = CRAG.backTenths / 10;
const CRAG_REACH = 6;

/** One crag per mine-site tile, facing away from the nearest start (content cragDirection, as the simulation does). */
export function mineCrags(tiles: Uint8Array, width: number, height: number, starts: readonly { x: number; y: number }[], seed: number): Crag[] {
  const out: Crag[] = [];
  for (let i = 0; i < width * height; i++) {
    if ((tiles[i]! & TILE_MINE_SITE) === 0) continue;
    const [dx, dz] = cragDirection(i % width, Math.floor(i / width), i, starts);
    const len = Math.hypot(dx, dz);
    const ax = dx / len;
    const az = dz / len;
    const sx = (i % width) + 0.5;
    const sz = Math.floor(i / width) + 0.5;
    out.push({ x: sx + ax * CRAG_OFFSET, z: sz + az * CRAG_OFFSET, ax, az, height: 3.1 + hash2(i, 6, seed) * 1.1, site: i });
  }
  return out;
}

/** 0 outside the crag's oval, rising to 1 near its middle. */
function cragShape(c: Crag, x: number, z: number): number {
  const dx = x - c.x;
  const dz = z - c.z;
  const v = dx * c.ax + dz * c.az;
  const u = -dx * c.az + dz * c.ax;
  const dv = v < 0 ? v / CRAG_FRONT : v / CRAG_BACK;
  const d = Math.sqrt((u / CRAG_ALONG) ** 2 + dv * dv);
  // Broad, flattish top and steep sides: a crag, not a dome.
  return 1 - smooth(0.4, 1, d);
}

/**
 * The tiles with each crag's core shown as open land. The map makes a crag's
 * core mountain tiles so the simulation blocks it; the renderer draws the
 * crag as its own rock face instead of as a mountain.
 */
export function withoutCragCores(tiles: Uint8Array, width: number, crags: readonly Crag[]): Uint8Array {
  const out = Uint8Array.from(tiles);
  for (const c of crags) {
    for (let z = Math.max(0, Math.floor(c.z - CRAG_REACH)); z < Math.min(tiles.length / width, Math.ceil(c.z + CRAG_REACH)); z++) {
      for (let x = Math.max(0, Math.floor(c.x - CRAG_REACH)); x < Math.min(width, Math.ceil(c.x + CRAG_REACH)); x++) {
        const i = z * width + x;
        if (typeOf(out[i]!) === TILE.mountain && cragShape(c, x + 0.5, z + 0.5) >= 0.3) out[i] = (out[i]! & ~TILE_TYPE_MASK) | TILE.open;
      }
    }
  }
  return out;
}

/** Height of the crag rock above the land at (x, z): the tallest crag wins where two overlap. */
export function cragLift(crags: readonly Crag[], x: number, z: number, seed: number): number {
  let lift = 0;
  for (const c of crags) {
    if (Math.abs(x - c.x) > CRAG_REACH || Math.abs(z - c.z) > CRAG_REACH) continue;
    const s = cragShape(c, x, z);
    if (s > 0) lift = Math.max(lift, c.height * s * (0.55 + 0.8 * ridged(x / 2.6, z / 2.6, seed + 77, 3)));
  }
  return lift;
}

/** Height points per tile edge: the ground mesh has HF_RES x HF_RES cells per tile. */
export const HF_RES = 2;

/** Value at grid point coordinates (u, v) of an `nx`-wide point grid, on the mesh's triangles (split along the (i + 1, j) - (i, j + 1) diagonal). */
function onTriangles(d: Float32Array, nx: number, nz: number, u: number, v: number): number {
  const cu = Math.min(Math.max(u, 0), nx - 1 - 1e-4);
  const cv = Math.min(Math.max(v, 0), nz - 1 - 1e-4);
  const i = Math.floor(cu);
  const j = Math.floor(cv);
  const fx = cu - i;
  const fz = cv - j;
  const a = d[j * nx + i]!;
  const b = d[j * nx + i + 1]!;
  const c = d[(j + 1) * nx + i]!;
  const e = d[(j + 1) * nx + i + 1]!;
  if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
  return e + (c - e) * (1 - fx) + (b - e) * (1 - fz);
}

/** Uniform cubic B-spline weights at t in [0, 1] for control points -1, 0, 1, 2. */
function bspline(t: number, out: number[]): void {
  const t2 = t * t;
  const t3 = t2 * t;
  out[0] = (1 - t) ** 3 / 6;
  out[1] = (3 * t3 - 6 * t2 + 4) / 6;
  out[2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  out[3] = t3 / 6;
}

/**
 * Cosmetic heightfield. Heights are first shaped at tile corners from the
 * tile types, then smoothed onto a finer grid of HF_RES points per tile edge
 * (a cubic B-spline: smooth slopes without overshoot); crag rock is added at
 * full detail, and ground inside the lake shore is kept under the water.
 * Levelling works on the fine grid, so building pads stay exactly flat.
 */
export class Heightfield {
  readonly res = HF_RES;
  /** Points across and down. */
  readonly nx: number;
  readonly nz: number;
  /** Heights at the points, row by row. */
  readonly data: Float32Array;
  /** Heights at tile corners ((w + 1) x (h + 1)) as first shaped, crag rock included: for baked shading. */
  readonly corners: Float32Array;
  /** 1 where every tile touching the point is lake (the lake bed, never raised by levelling). */
  readonly lakeBed: Uint8Array;
  /** The crag rock's share of each point's height. */
  readonly lift: Float32Array;
  /** The lakes' shore field (water.ts shoreField), shared with the shaders. */
  readonly shore: Float32Array;

  constructor(readonly width: number, readonly height: number, tiles: Uint8Array, seed: number, crags: readonly Crag[] = []) {
    const w1 = width + 1;
    const h1 = height + 1;
    const lakeRaw = cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.lake);
    const forest = blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.forest), w1, h1, 1, 1);
    const hills = blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.hills), w1, h1, 2, 2);
    // Crag cores are mountain tiles to the simulation; here they rise as crags, not as mountains.
    const mountain = blur(cornerShare(crags.length > 0 ? withoutCragCores(tiles, width, crags) : tiles, width, height, (b) => typeOf(b) === TILE.mountain), w1, h1, 1, 2);
    const lake = blur(lakeRaw, w1, h1, 1, 2);
    const lakeWide = blur(lakeRaw, w1, h1, 2, 2);
    const base = new Float32Array(w1 * h1);
    for (let y = 0; y <= height; y++) {
      for (let x = 0; x <= width; x++) {
        const i = y * w1 + x;
        const wH = smooth(0.1, 0.75, hills[i]!);
        const wM = smooth(0.08, 0.7, mountain[i]!);
        const wL = smooth(0.1, 0.8, lake[i]!);
        const rolling = fbm(x / 30, y / 30, seed + 3) * 0.5 + fbm(x / 7, y / 7, seed + 5, 2) * 0.08;
        let h = rolling * (1 - wM) * (1 - wL * 0.8)
          + forest[i]! * 0.12
          + wH * (1.3 + 0.9 * fbm(x / 6, y / 6, seed + 11, 3))
          + wM * (1.8 + 4.4 * ridged(x / 13, y / 13, seed + 23))
          - wL * 1.6;
        // Shore corners sit just under the water and the bed deepens away from the shore; the water line
        // itself follows the smoothed shore field in the shaders (water.ts), not the tile grid.
        if (lakeRaw[i] === 1) h = WATER - 0.18 - 1.7 * smooth(0.6, 1, lakeWide[i]!) - 0.12 * unit(fbm(x / 2.3, y / 2.3, seed + 37, 2));
        else if (lakeRaw[i]! > 0) h = WATER - 0.03 - 0.05 * unit(fbm(x / 1.7, y / 1.7, seed + 31, 2));
        base[i] = h;
      }
    }
    // Crag rock at the corners (for baked shading); the fine grid gets it at full detail below.
    this.corners = Float32Array.from(base);
    for (const c of crags) {
      for (let z = Math.max(0, Math.floor(c.z - CRAG_REACH)); z <= Math.min(height, Math.ceil(c.z + CRAG_REACH)); z++) {
        for (let x = Math.max(0, Math.floor(c.x - CRAG_REACH)); x <= Math.min(width, Math.ceil(c.x + CRAG_REACH)); x++) {
          const i = z * w1 + x;
          if (lakeRaw[i]! > 0) continue;
          this.corners[i] = base[i]! + cragLift(crags, x, z, seed);
        }
      }
    }

    const res = HF_RES;
    this.nx = width * res + 1;
    this.nz = height * res + 1;
    const n = this.nx * this.nz;
    this.data = new Float32Array(n);
    this.lift = new Float32Array(n);
    this.lakeBed = new Uint8Array(n);
    const lakeFlags = new Uint8Array(width * height);
    for (let i = 0; i < lakeFlags.length; i++) lakeFlags[i] = typeOf(tiles[i]!) === TILE.lake ? 1 : 0;
    const field = shoreField(lakeFlags, width, height);
    this.shore = field;
    const isLake = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < width && z < height && lakeFlags[z * width + x] === 1;
    const wx = [0, 0, 0, 0];
    const wz = [0, 0, 0, 0];
    const corner = (x: number, z: number): number => base[Math.min(height, Math.max(0, z)) * w1 + Math.min(width, Math.max(0, x))]!;
    for (let j = 0; j < this.nz; j++) {
      const z = j / res;
      const cz = Math.min(height - 1, Math.floor(z));
      bspline(z - cz, wz);
      for (let i = 0; i < this.nx; i++) {
        const x = i / res;
        const cx = Math.min(width - 1, Math.floor(x));
        bspline(x - cx, wx);
        let h = 0;
        for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) h += wx[a]! * wz[b]! * corner(cx - 1 + a, cz - 1 + b);
        // Inside the shore (and a little beyond, for the shaders' wavering line) the ground stays under the water.
        const shore = shoreAt(field, width, x, z);
        if (shore > SHORE - 0.3) h = Math.min(h, WATER - 0.03 + Math.max(0, SHORE - 0.12 - shore) * 3);
        // Which tiles touch this point: one inside a tile, two on an edge, four at a corner.
        const tx0 = i % res === 0 ? x - 1 : Math.floor(x);
        const tz0 = j % res === 0 ? z - 1 : Math.floor(z);
        const tx1 = Math.floor(x);
        const tz1 = Math.floor(z);
        const wet = isLake(tx0, tz0) && isLake(tx1, tz0) && isLake(tx0, tz1) && isLake(tx1, tz1);
        const touchesLake = isLake(tx0, tz0) || isLake(tx1, tz0) || isLake(tx0, tz1) || isLake(tx1, tz1);
        const k = j * this.nx + i;
        if (wet) this.lakeBed[k] = 1;
        if (!touchesLake && crags.length > 0) this.lift[k] = cragLift(crags, x, z, seed);
        this.data[k] = h + this.lift[k]!;
      }
    }
  }

  /** Height at a world position in tile units, on the same triangles as the mesh. */
  sample(x: number, z: number): number {
    return onTriangles(this.data, this.nx, this.nz, x * this.res, z * this.res);
  }

  /** The crag rock's share of `sample` at a world position. */
  liftAt(x: number, z: number): number {
    return onTriangles(this.lift, this.nx, this.nz, x * this.res, z * this.res);
  }

  /** Unit normal at grid point (i, j), from its neighbours. */
  normalAt(i: number, j: number, out: Vector3): Vector3 {
    const at = (a: number, b: number): number => this.data[Math.min(this.nz - 1, Math.max(0, b)) * this.nx + Math.min(this.nx - 1, Math.max(0, a))]!;
    return out.set(at(i - 1, j) - at(i + 1, j), 2 / this.res, at(i, j - 1) - at(i, j + 1)).normalize();
  }
}

function dataTexture(width: number, height: number): DataTexture {
  const tex = new DataTexture(new Uint8Array(width * height * 4), width, height, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const NOISE_SIZE = 256;

/** Four independent tiling noise layers (coarse to fine, plus one for warping), repeating, mipmapped. */
function noiseTexture(seed: number): DataTexture {
  const layers = [tileableNoise(NOISE_SIZE, 8, seed + 101, 4), tileableNoise(NOISE_SIZE, 16, seed + 202, 3), tileableNoise(NOISE_SIZE, 32, seed + 303, 3), tileableNoise(NOISE_SIZE, 16, seed + 404, 2)];
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    // Fractal value noise bunches around the middle: stretch it back toward the full range.
    for (let c = 0; c < 4; c++) data[i * 4 + c] = Math.round(Math.min(1, Math.max(0, (layers[c]![i]! - 0.5) * 1.8 + 0.5)) * 255);
  }
  const tex = new DataTexture(data, NOISE_SIZE, NOISE_SIZE, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Ambient light reaching each tile corner (heights at (w + 1) x (h + 1)
 * corners): 1 in the open, less in valleys, at the foot of slopes and under
 * forest canopy. From the horizon the corner sees in
 * eight directions (horizon-based occlusion on the heightfield). Baked once.
 */
export function bakeAmbient(heights: Float32Array, width: number, height: number, forest: Float32Array): Float32Array {
  const w1 = width + 1;
  const h1 = height + 1;
  const out = new Float32Array(w1 * h1);
  const d = heights;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  const REACH = 7;
  for (let z = 0; z < h1; z++) {
    for (let x = 0; x < w1; x++) {
      const h = d[z * w1 + x]!;
      let occ = 0;
      for (const [dx, dz] of dirs) {
        const step = Math.hypot(dx, dz);
        let slope = 0;
        for (let k = 1; k <= REACH; k++) {
          const sx = x + dx * k;
          const sz = z + dz * k;
          if (sx < 0 || sz < 0 || sx >= w1 || sz >= h1) break;
          slope = Math.max(slope, (d[sz * w1 + sx]! - h) / (k * step));
        }
        // Sine of the horizon angle.
        occ += slope / Math.sqrt(1 + slope * slope);
      }
      occ /= dirs.length;
      out[z * w1 + x] = Math.max(0.45, 1 - occ * 0.9) * (1 - forest[z * w1 + x]! * 0.16);
    }
  }
  return out;
}

interface Chunk {
  readonly geometry: BufferGeometry;
  readonly position: BufferAttribute;
  readonly normal: BufferAttribute;
  /** Triangles over every grid cell, and over whole tiles only (every HF_RES-th point; Low). */
  readonly fine: BufferAttribute;
  readonly coarse: BufferAttribute;
}

/** Ground cells per chunk edge. */
const CHUNK_CELLS = CHUNK_TILES * HF_RES;

function buildChunk(hf: Heightfield, cx: number, cz: number): { geometry: BufferGeometry; chunk: Chunk } {
  const n = CHUNK_CELLS + 1;
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  const v = new Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const gi = cx * CHUNK_CELLS + i;
      const gj = cz * CHUNK_CELLS + j;
      const k = (j * n + i) * 3;
      pos[k] = gi / hf.res;
      pos[k + 1] = hf.data[gj * hf.nx + gi]!;
      pos[k + 2] = gj / hf.res;
      hf.normalAt(gi, gj, v);
      nor[k] = v.x;
      nor[k + 1] = v.y;
      nor[k + 2] = v.z;
    }
  }
  // Cells `step` points wide, split along the (i + step, j) - (i, j + step) diagonal like the heightfield.
  const cells = (step: number): BufferAttribute => {
    const m = CHUNK_CELLS / step;
    const idx = new Uint32Array(m * m * 6);
    let p = 0;
    for (let j = 0; j < CHUNK_CELLS; j += step) {
      for (let i = 0; i < CHUNK_CELLS; i += step) {
        const a = j * n + i;
        const d = step * n;
        idx.set([a, a + d, a + step, a + step, a + d, a + d + step], p);
        p += 6;
      }
    }
    return new BufferAttribute(idx, 1);
  };
  const g = new BufferGeometry();
  const position = new BufferAttribute(pos, 3);
  const normal = new BufferAttribute(nor, 3);
  const fine = cells(1);
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setIndex(fine);
  g.computeBoundingSphere();
  return { geometry: g, chunk: { geometry: g, position, normal, fine, coarse: cells(hf.res) } };
}

/* ------------------------------------------------------------------ scenery */

type Kind = ForestKind | 'boulder' | 'crystal';

/** One scattered object, kept so levelling can re-seat or hide it. */
interface Prop {
  readonly mesh: InstancedMesh;
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly turn: Quaternion;
  readonly size: Vector3;
  /** Fixed base height (on a rock mass), or undefined to sit on the ground. */
  readonly y: number | undefined;
  /** How far the base sinks into the ground, so slopes never show a gap. */
  readonly sink: number;
  /** A tree or bush, felled when its tile is cleared (decision 0070). */
  readonly fellable: boolean;
  /** Felled: hidden for good, wherever the ground is re-read. */
  felled: boolean;
}

export interface Seed {
  readonly kind: Kind;
  readonly model: number;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  /** Per-axis stretch on top of `scale` (x, y, z); boulders vary their proportions. */
  readonly stretch?: readonly [number, number, number];
  readonly turn: number;
  /** Lean away from upright, in radians, toward a random side. */
  readonly tilt?: number;
  readonly tint: readonly [number, number, number];
  readonly tile: number;
  /** Absolute sink below the base. */
  readonly sink: number;
  /** Fixed base height (on a rock mass); otherwise the ground under (x, z). */
  readonly y?: number;
}

interface SceneryChunk {
  readonly cx: number;
  readonly cz: number;
  readonly near: InstancedMesh[];
  /** Whether the chunk has woods, so needs a far canopy. */
  wooded: boolean;
  /** The far canopy over the chunk's woods, built the first time the chunk is seen from afar. */
  far: Mesh | null;
}

/** Stone tints: warm or cool, light or dark. */
const stoneTint = (shade: number, k: number): [number, number, number] => [shade * (1.02 + k * 0.1), shade, shade * (0.96 - k * 0.08)];
const ORE_TINT: [number, number, number] = [1, 1, 1];

/**
 * Where boulders go: half buried along the foot of mountains, small scree on
 * the land just below them, and the odd outcrop on hills. Mountains carry no
 * loose rocks of their own; their faces are the rock.
 */
export function scatterRocks(tiles: Uint8Array, width: number, height: number, seed: number): Seed[] {
  const out: Seed[] = [];
  const typeAt = (x: number, z: number): number => (x < 0 || z < 0 || x >= width || z >= height ? -1 : typeOf(tiles[z * width + x]!));
  const boulder = (i: number, k: number, x: number, z: number, scale: number, buried: number, r: (k: number) => number): void => {
    out.push({
      kind: 'boulder', model: Math.floor(r(k) * BOULDERS), x, z, scale,
      stretch: [0.8 + r(k + 1) * 0.5, 0.7 + r(k + 2) * 0.7, 0.8 + r(k + 3) * 0.5],
      turn: r(k + 4) * Math.PI * 2, tilt: r(k + 5) * 0.35,
      tint: stoneTint(0.85 + r(k + 6) * 0.27, r(k + 7)), tile: i, sink: buried * scale,
    });
  };
  for (let i = 0; i < width * height; i++) {
    const b = tiles[i]!;
    const type = typeOf(b);
    const tx = i % width;
    const tz = Math.floor(i / width);
    const r = (k: number): number => hash2(i, k, seed + 17);
    if (type === TILE.lake || (b & TILE_MINE_SITE) !== 0) continue;
    if (type === TILE.mountain) {
      // A boulder at the foot, on the side facing open land.
      const open = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([dx, dz]) => {
        const t = typeAt(tx + dx, tz + dz);
        return t !== -1 && t !== TILE.mountain && t !== TILE.lake;
      });
      if (open.length === 0 || r(1) > 0.4) continue;
      const [dx, dz] = open[Math.floor(r(2) * open.length)]!;
      const x = tx + 0.5 + dx * 0.42 + (r(3) - 0.5) * 0.5 * (1 - Math.abs(dx));
      const z = tz + 0.5 + dz * 0.42 + (r(4) - 0.5) * 0.5 * (1 - Math.abs(dz));
      boulder(i, 10, x, z, 0.5 + r(5) * 0.65, 0.35, r);
      continue;
    }
    // Scree: small stones on land next to a mountain, gathered toward it.
    let mx = 0;
    let mz = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (typeAt(tx + dx, tz + dz) !== TILE.mountain) continue;
        mx += dx;
        mz += dz;
      }
    }
    if ((mx !== 0 || mz !== 0) && r(1) < 0.5) {
      const len = Math.hypot(mx, mz);
      const ux = mx / len;
      const uz = mz / len;
      const count = 2 + Math.floor(r(2) * 3);
      for (let k = 0; k < count; k++) {
        const along = (r(20 + k) - 0.5) * 0.8;
        const toward = 0.1 + r(30 + k) * 0.35;
        boulder(i, 40 + k * 10, tx + 0.5 + ux * toward - uz * along, tz + 0.5 + uz * toward + ux * along, 0.1 + r(35 + k) * 0.18, 0.25, r);
      }
    } else if (type === TILE.hills && r(3) < 0.05) {
      // An outcrop: a few boulders together.
      const count = 2 + Math.floor(r(4) * 2);
      for (let k = 0; k < count; k++) boulder(i, 100 + k * 10, tx + 0.25 + r(110 + k) * 0.5, tz + 0.25 + r(120 + k) * 0.5, 0.28 + r(130 + k) * 0.32, 0.4, r);
    }
  }
  return out;
}

/**
 * Boulders along each crag's foot, ore crystals breaking out of its face, and
 * ore heaped on the mine site itself (where the Mine goes). `faceHeight` is
 * the crag's surface height at a point.
 */
export function scatterCrags(crags: readonly Crag[], width: number, height: number, seed: number, faceHeight: (x: number, z: number) => number): Seed[] {
  const out: Seed[] = [];
  const tileAt = (x: number, z: number): number => Math.floor(Math.min(height - 1, Math.max(0, z))) * width + Math.floor(Math.min(width - 1, Math.max(0, x)));
  for (const c of crags) {
    const r = (k: number): number => hash2(c.site, 100 + k, seed);
    const at = (u: number, v: number): [number, number] => [c.x + v * c.ax - u * c.az, c.z + v * c.az + u * c.ax];
    // The foot of the face: a curve just inside the oval on the side facing the site.
    const count = 7;
    for (let k = 0; k < count; k++) {
      const t = (k / (count - 1)) * 2 - 1;
      const u = t * CRAG_ALONG * 0.85 + (r(k * 7) - 0.5) * 0.6;
      const v = -CRAG_FRONT * Math.sqrt(Math.max(0, 0.85 - (u / CRAG_ALONG) ** 2)) + (r(k * 7 + 1) - 0.5) * 0.4;
      const [x, z] = at(u, v);
      if (x < 0 || z < 0 || x >= width || z >= height) continue;
      const scale = 0.3 + r(k * 7 + 4) ** 2 * 0.8;
      out.push({
        kind: 'boulder', model: Math.floor(r(k * 7 + 3) * BOULDERS), x, z, scale,
        stretch: [0.9 + r(k * 7 + 2) * 0.4, 0.7 + r(k * 7 + 5) * 0.6, 0.9 + r(k * 7 + 6) * 0.3],
        turn: r(k * 7 + 3) * Math.PI * 2, tilt: r(k * 7 + 2) * 0.3,
        tint: stoneTint(0.82 + r(k * 7 + 5) * 0.25, r(k * 7 + 6)), tile: tileAt(x, z), sink: 0.3 * scale,
      });
    }
    // Ore crystals breaking out low on the face.
    const veins = 2 + Math.floor(r(60) * 2);
    for (let k = 0; k < veins; k++) {
      const u = ((k + 0.5) / veins - 0.5) * CRAG_ALONG * 1.1 + (r(61 + k) - 0.5) * 0.6;
      const v = -CRAG_FRONT * (0.55 + r(65 + k) * 0.15);
      const [x, z] = at(u, v);
      if (x < 0 || z < 0 || x >= width || z >= height) continue;
      const scale = 0.8 + r(70 + k) * 0.4;
      out.push({
        kind: 'crystal', model: Math.floor(r(75 + k) * CRYSTAL_KINDS), x, z, scale, turn: r(80 + k) * Math.PI * 2, tilt: 0.25,
        tint: ORE_TINT, tile: tileAt(x, z), sink: 0.18 * scale, y: faceHeight(x, z),
      });
    }
    // Ore on the site: this is where the Mine goes.
    const sx = (c.site % width) + 0.5;
    const sz = Math.floor(c.site / width) + 0.5;
    for (let k = 0; k < 2; k++) {
      const scale = 0.6 + r(220 + k) * 0.25;
      out.push({
        kind: 'crystal', model: Math.floor(r(225 + k) * CRYSTAL_KINDS), x: sx + (r(200 + k) - 0.5) * 0.6, z: sz + (r(210 + k) - 0.5) * 0.6,
        scale, turn: r(230 + k) * Math.PI * 2, tilt: 0.15, tint: ORE_TINT, tile: c.site, sink: 0.1 * scale,
      });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ rock masses */

/** Cells per tile edge for mountains and for crags. */
const MOUNTAIN_RES = 2;
const CRAG_RES = 2;

/**
 * Mountain cells: the mountain tiles with their outline rounded off (a
 * blurred mask, a lower bar inside mountain tiles than outside) and roughened
 * with noise; never on a lake. A mountain tile with at most one mountain
 * neighbour keeps all its cells, so small peaks never vanish.
 */
export function mountainGrid(tiles: Uint8Array, width: number, height: number, seed: number): MassGrid {
  const res = MOUNTAIN_RES;
  const cw = width * res;
  const ch = height * res;
  const isMountain = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < width && z < height && typeOf(tiles[z * width + x]!) === TILE.mountain;
  const raw = new Float32Array(cw * ch);
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) raw[j * cw + i] = isMountain(Math.floor(i / res), Math.floor(j / res)) ? 1 : 0;
  }
  const field = blur(raw, cw, ch, 2, 2);
  const inside = new Uint8Array(cw * ch);
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const f = field[j * cw + i]!;
      const tx = Math.floor(i / res);
      const tz = Math.floor(j / res);
      if (f < 0.15 && !isMountain(tx, tz)) continue;
      if (typeOf(tiles[tz * width + tx]!) === TILE.lake) continue;
      const x = (i + 0.5) / res;
      const z = (j + 0.5) / res;
      const v = f + fbm(x / 1.4, z / 1.4, seed + 61, 2) * 0.12;
      let on: boolean;
      if (isMountain(tx, tz)) {
        const neighbours = +isMountain(tx + 1, tz) + +isMountain(tx - 1, tz) + +isMountain(tx, tz + 1) + +isMountain(tx, tz - 1);
        on = neighbours <= 1 || v > 0.42;
      } else on = v > 0.62;
      if (on) inside[j * cw + i] = 1;
    }
  }
  return { res, cw, ch, inside };
}

/** Crag cells: inside any crag's oval (a little beyond what the simulation blocks); never on a lake. */
export function cragGrid(crags: readonly Crag[], tiles: Uint8Array, width: number, height: number): MassGrid {
  const res = CRAG_RES;
  const cw = width * res;
  const ch = height * res;
  const inside = new Uint8Array(cw * ch);
  for (const c of crags) {
    const i0 = Math.max(0, Math.floor((c.x - CRAG_REACH) * res));
    const i1 = Math.min(cw, Math.ceil((c.x + CRAG_REACH) * res));
    const j0 = Math.max(0, Math.floor((c.z - CRAG_REACH) * res));
    const j1 = Math.min(ch, Math.ceil((c.z + CRAG_REACH) * res));
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const x = (i + 0.5) / res;
        const z = (j + 0.5) / res;
        if (typeOf(tiles[Math.floor(z) * width + Math.floor(x)]!) === TILE.lake) continue;
        if (cragShape(c, x, z) > 0.05) inside[j * cw + i] = 1;
      }
    }
  }
  return { res, cw, ch, inside };
}

const ROCK_DARK = new Color(0x5f5b55);
const ROCK_LIGHT = new Color(0x9d978c);
const STRATA = new Color(0x8b7d68);
const LEDGE_GRASS = new Color(0x6a7a43);
const SNOW = new Color(0xeef2f6);
const SNOW_SHADE = new Color(0xd3dde7);
const CRAG_STONE = new Color(0x8a837a);
const CRAG_WARM = new Color(0x93806b);
const CRAG_DARK = new Color(0x5a554f);
const LICHEN = new Color(0x77804f);
const ORE_FACE = new Color(0xc9a03a);

/** Height where snow starts on mountains, before noise. */
export const SNOW_LINE = 5.2;
/** Faces flatter than this (normal y) hold snow above the snow line. */
export const SNOW_SLOPE = 0.55;

/** A face's random number from its centre. */
const faceRand = (cx: number, cz: number, seed: number): number => hash2(Math.round(cx * 997), Math.round(cz * 991), seed);

/** Mountain face colours: darker low, lighter high, bands of strata, grass on low ledges, snow on high flat faces. */
export function mountainColour(seed: number): MassSpec['colour'] {
  return (cx, cy, cz, _nx, ny, _nz, out) => {
    const k = faceRand(cx, cz, seed);
    out.copy(ROCK_DARK).lerp(ROCK_LIGHT, smooth(0.5, 6.5, cy) * 0.75 + k * 0.25);
    const band = cy * 0.8 + fbm(cx / 5, cz / 5, seed + 5, 2) * 0.7;
    if (band - Math.floor(band) < 0.22) out.lerp(STRATA, 0.5);
    if (ny > 0.8 && cy < 3.2) out.lerp(LEDGE_GRASS, 0.6 * smooth(0.8, 0.93, ny));
    if (cy > SNOW_LINE + fbm(cx / 6, cz / 6, seed + 7, 2) * 0.8 && ny > SNOW_SLOPE) out.copy(ny > 0.78 ? SNOW : SNOW_SHADE);
    out.multiplyScalar(0.96 + faceRand(cz, cx, seed + 1) * 0.08);
  };
}

/** Crag face colours: grey-brown stone in bands, dark cracks, lichen on top, ore on faces turned toward the site. */
function cragColour(crags: readonly Crag[], seed: number): MassSpec['colour'] {
  return (cx, cy, cz, nx, ny, nz, out) => {
    let best: Crag | null = null;
    let shape = 0;
    for (const c of crags) {
      if (Math.abs(cx - c.x) > CRAG_REACH || Math.abs(cz - c.z) > CRAG_REACH) continue;
      const s = cragShape(c, cx, cz);
      if (s > shape) {
        shape = s;
        best = c;
      }
    }
    const k = faceRand(cx, cz, seed);
    const band = cy * 0.9 + fbm(cx / 3, cz / 3, seed + 9, 2) * 0.8;
    out.copy(CRAG_STONE).lerp(CRAG_WARM, band - Math.floor(band) < 0.35 ? 0.6 : 0);
    if (k < 0.07) out.lerp(CRAG_DARK, 0.5);
    if (ny > 0.86 && fbm(cx / 2, cz / 2, seed + 11, 2) > 0) out.lerp(LICHEN, 0.4);
    if (best) {
      // Ore: a few broken seams on the face toward the site, low down.
      const front = (cx - best.x) * best.ax + (cz - best.z) * best.az < -0.4;
      const toward = -(nx * best.ax + nz * best.az) / Math.max(1e-3, Math.hypot(nx, nz));
      // Seams: thin bands across the face (by height), broken up along it.
      const seam = fbm(cx / 1.3, cz / 1.3, seed + 13, 2);
      const band2 = cy * 2.2 + seam * 1.5;
      if (front && toward > 0.3 && ny < 0.8 && seam > 0.05 && band2 - Math.floor(band2) < 0.3) out.lerp(ORE_FACE, 0.8);
    }
    out.multiplyScalar(0.96 + faceRand(cz, cx, seed + 3) * 0.08);
  };
}

/* ------------------------------------------------------------------ terrain */

/**
 * Which chunks (CHUNK_TILES square, row by row) have a tile explored within
 * `margin` tiles: 1 seen, 0 still all under the clouds. Woods, rock and
 * canopies of unseen chunks are not drawn: the clouds hide them anyway, and
 * anything that peeks out from under a cloud's edge is painted as cloud.
 */
export function seenChunks(explored: (tile: number) => boolean, width: number, height: number, margin = 2): Uint8Array {
  const cw = width / CHUNK_TILES;
  const out = new Uint8Array(cw * (height / CHUNK_TILES));
  for (let tz = 0; tz < height; tz++) {
    for (let tx = 0; tx < width; tx++) {
      if (!explored(tz * width + tx)) continue;
      const cx0 = Math.max(0, Math.floor((tx - margin) / CHUNK_TILES));
      const cx1 = Math.min(cw - 1, Math.floor((tx + margin) / CHUNK_TILES));
      const cz0 = Math.max(0, Math.floor((tz - margin) / CHUNK_TILES));
      const cz1 = Math.min(height / CHUNK_TILES - 1, Math.floor((tz + margin) / CHUNK_TILES));
      for (let cz = cz0; cz <= cz1; cz++) for (let cx = cx0; cx <= cx1; cx++) out[cz * cw + cx] = 1;
    }
  }
  return out;
}

export interface Terrain {
  readonly group: Group;
  readonly heightfield: Heightfield;
  /** Leafy (not pine) trees, for falling leaves (leaves.ts). */
  readonly leafyTrees: readonly LeafyTree[];
  /** Owner per tile (255 = none). */
  setTerritory(owners: Uint8Array): void;
  /** Fog bytes per tile (FOG_* codes) for the local side. */
  setFog(fog: Uint8Array): void;
  /** Levels the ground under a building footprint centred on (x, z) with half-edge `half`. Repeat calls are free. */
  flatten(x: number, z: number, half: number): void;
  /**
   * Takes new tile bytes as the player knows them. Forest tiles that are no
   * longer forest lose their trees, bushes and far canopy; stumps and fallen
   * logs stay, as in a fresh clearing (decision 0070).
   */
  setTiles(next: Uint8Array): void;
  /** Picks scenery detail by distance from the camera, and lowers it if frames stay slow. Call once per frame with its length in seconds and the animation clock. */
  update(camera: Camera, dt: number, time: number): void;
  /**
   * Sets the detailed-scenery distance (graphics quality) and whether slow
   * frames may shorten it further. Resets any earlier shortening.
   */
  setDetail(distance: number, adaptive: boolean): void;
  /** Full water (reflections, glints, foam) or simple (depth colour and one wave layer). */
  setWaterDetail(full: boolean): void;
  /**
   * Ground relief, ground cover near the camera and the full ground mesh
   * (Medium and High), or plain ground drawn with one point per tile corner (Low).
   */
  setGroundDetail(full: boolean): void;
}

export function createTerrain(
  width: number, height: number, tiles: Uint8Array, seed: number, models: Models | null = null, starts: readonly { x: number; y: number }[] = [],
  sides: readonly number[] = TEAM_COLORS, players = 4,
): Terrain {
  const crags = mineCrags(tiles, width, height, starts, seed);
  const hf = new Heightfield(width, height, tiles, seed, crags);
  const w1 = width + 1;
  // How much of each tile is rock face (sampled at tile centres).
  const cragW = new Float32Array(width * height);
  for (const c of crags) {
    for (let z = Math.max(0, Math.floor(c.z - CRAG_REACH)); z < Math.min(height, Math.ceil(c.z + CRAG_REACH)); z++) {
      for (let x = Math.max(0, Math.floor(c.x - CRAG_REACH)); x < Math.min(width, Math.ceil(c.x + CRAG_REACH)); x++) {
        cragW[z * width + x] = Math.max(cragW[z * width + x]!, cragShape(c, x + 0.5, z + 0.5));
      }
    }
  }

  /* Ground data textures (one texel per tile, linear filtering). */
  const ind = (type: number): Float32Array => {
    const out = new Float32Array(width * height);
    for (let i = 0; i < out.length; i++) out[i] = typeOf(tiles[i]!) === type ? 1 : 0;
    return out;
  };
  const wForest = blur(ind(TILE.forest), width, height, 1, 1);
  const wHills = blur(ind(TILE.hills), width, height, 1, 1);
  const wMount = blur(ind(TILE.mountain), width, height, 1, 1);
  const lakeMask = ind(TILE.lake);
  const mine = new Float32Array(width * height);
  for (let i = 0; i < mine.length; i++) mine[i] = (tiles[i]! & TILE_MINE_SITE) !== 0 ? 1 : 0;
  const wMine = blur(mine, width, height, 1, 1);
  // Cavity: tiles lower than their surroundings get a little darker, crests a little lighter.
  const tileHeight = new Float32Array(width * height);
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      const d = hf.corners;
      tileHeight[z * width + x] = (d[z * w1 + x]! + d[z * w1 + x + 1]! + d[(z + 1) * w1 + x]! + d[(z + 1) * w1 + x + 1]!) / 4;
    }
  }
  const around = blur(tileHeight, width, height, 3, 1);
  // Baked ambient light at corners (valleys, slope feet, forest floor), read with one texel per corner.
  const ambient = bakeAmbient(hf.corners, width, height, blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.forest), w1, height + 1, 1, 1));
  const ambientTex = dataTexture(w1, height + 1);
  const ad = ambientTex.image.data as Uint8Array;
  for (let i = 0; i < ambient.length; i++) ad[i * 4] = Math.round(ambient[i]! * 255);

  // Weights: forest, hills, mountain (alpha free). Extra: mine site, cavity, (blue free), rock face. Lakes use the shore field (water.ts).
  const weightTex = dataTexture(width, height);
  const extraTex = dataTexture(width, height);
  const wd = weightTex.image.data as Uint8Array;
  const ed = extraTex.image.data as Uint8Array;
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < width * height; i++) {
    wd[i * 4] = byte(wForest[i]!);
    wd[i * 4 + 1] = byte(wHills[i]!);
    wd[i * 4 + 2] = byte(wMount[i]!);
    ed[i * 4] = byte(wMine[i]!);
    ed[i * 4 + 1] = byte(0.5 + (tileHeight[i]! - around[i]!) * 0.45);
    ed[i * 4 + 3] = byte(cragW[i]!);
  }
  // Territory: membership per side, sides 0-3 in one texture, side 4 in the other.
  const territoryA = dataTexture(width, height);
  const territoryB = dataTexture(width, height);
  // City-states never border each other, so one channel holds them all and this their colours (decision 0093).
  const territoryC = dataTexture(width, height);
  const fogTex = dataTexture(width, height);

  const size = vec2(width, height);
  const xz = positionWorld.xz;
  const mapUv = xz.div(size);
  // Past the map edge (apron.ts): the distance in tiles, 0 inside.
  const outside = outsideNode(xz, size);
  /** 1 on the map, fading to 0 a few tiles past its edge: the map's own data (read clamped at the edge) fades with it. */
  const nearMap = float(1).sub(smoothstep(1, 7, outside));

  // Fog: unexplored land lies under the clouds; explored but unseen is dimmed and greyed.
  // The texture is blurred on upload; the threshold keeps a tile next to unexplored land hidden.
  // Past the edge the fog fades out; over an unexplored edge the clouds spill out further.
  const fogTexel = texture(fogTex, mapUv);
  const explored = mix(float(1), smoothstep(0.3, 0.7, fogTexel.r), nearMap);
  const visible = mix(float(1), smoothstep(0.3, 0.7, fogTexel.g), nearMap);
  const fogShade = (c: Node<'vec3'>): Node<'vec3'> => {
    const grey = dot(c, vec3(0.3, 0.59, 0.11));
    const dimmed = mix(vec3(grey, grey, grey), c, 0.4).mul(0.42);
    return mix(dimmed, c, visible).mul(explored);
  };
  const fogFactor = mix(float(0.42), float(1), visible).mul(explored);

  const shoreMap = hf.shore;

  /* Trodden earth around buildings, and paths joining each new building to the nearest earlier one (trodden.ts). */
  const blocks = (x: number, z: number): boolean => {
    const tx = Math.floor(x);
    const tz = Math.floor(z);
    if (tx < 0 || tz < 0 || tx >= width || tz >= height) return true;
    const type = typeOf(tiles[tz * width + tx]!);
    return type === TILE.lake || type === TILE.mountain;
  };
  const trodden = createTrodden(width, height, blocks, seed);
  const troddenTex = new DataTexture(trodden.data, trodden.tw, trodden.th, RedFormat, UnsignedByteType);
  troddenTex.magFilter = LinearFilter;
  troddenTex.minFilter = LinearFilter;
  troddenTex.needsUpdate = true;
  /** Strength of the fine relief bump (0 on Low). */
  const relief = uniform(RELIEF);

  /* Ground colour. Noise comes from one tiling texture read at several scales (cheap on weak GPUs). */
  const noiseTex = noiseTexture(seed);
  /* Clouds over unexplored land; every terrain material paints what is under them with the same cloud colour. */
  const clouds = createClouds({ width, height, fog: fogTex, noise: noiseTex });
  const veil = clouds.veil.mul(float(1).sub(explored));
  const noise = (scale: number, channel: 'r' | 'g' | 'b' | 'a', offset = 0): Node<'float'> => texture(noiseTex, xz.div(scale).add(offset))[channel].mul(2).sub(1);
  const nLow = noise(176, 'r');
  const nMid = noise(64, 'g');
  const nHi = noise(22, 'b');
  const nFine = noise(5.5, 'g', 0.31);
  const warp = vec2(noise(48, 'a'), noise(48, 'a', 0.5)).mul(0.9);
  const wt = texture(weightTex, xz.add(warp).div(size)).mul(nearMap);
  const ex = mix(vec4(0, 0.5, 0, 0), texture(extraTex, mapUv), nearMap);
  // Slope from the mesh's own normal (the detail relief below must not move the layers).
  const slope = float(1).sub(normalLocal.y);
  // A crisp blend: 0 below `edge`, 1 above, over a narrow band, broken up by fine noise so edges look natural.
  const layer = (value: Node<'float'>, edge: number, band = 0.05): Node<'float'> => smoothstep(edge - band, edge + band, value.add(nFine.mul(0.035)).add(nHi.mul(0.04)));

  // Layers, low to high: lush grass by woods and in hollows, grass, dry grass on hills and crests, earth, gravel and rock on slopes.
  // Each layer has a reason to be where it is; noise only breaks up its edge (random patches read as camouflage).
  const moisture = float(0.5).sub(ex.g).mul(0.8).add(wt.r.mul(0.6)).add(nMid.mul(0.12));
  const dryness = wt.g.mul(0.8).add(ex.g.sub(0.5).mul(0.6)).add(nMid.mul(0.15));
  let ground = mix(color(0x6c9341), color(0x7d9f49), smoothstep(-0.8, 0.8, nLow));
  // A soft meadow tint across wide stretches: no edges, so it reads as light and season, not as patches.
  ground = mix(ground, color(0x88a550), smoothstep(-0.3, 0.9, nMid).mul(0.3));
  ground = ground.mul(nFine.mul(0.035).add(1));
  ground = mix(ground, color(0x5c8838), layer(moisture, 0.36, 0.14).mul(0.8));
  ground = mix(ground, color(0x9a9655), layer(dryness, 0.42, 0.1));
  ground = mix(ground, color(0x8c7852), layer(slope.add(wt.g.mul(0.05)), 0.13, 0.03));
  ground = mix(ground, color(0x938b7b), layer(slope.add(wt.b.mul(0.12)), 0.22, 0.03));

  // Rock on steep ground and around mountains, its pattern read from three sides (triplanar) so steep faces do not stretch it.
  const nrmAbs = normalLocal.abs();
  const tri = nrmAbs.mul(nrmAbs).mul(nrmAbs).mul(nrmAbs);
  const triW = tri.div(tri.x.add(tri.y).add(tri.z));
  const pw = positionWorld;
  const rockNoise = texture(noiseTex, pw.zy.div(3.2)).b.mul(triW.x).add(texture(noiseTex, pw.xz.div(3.2)).b.mul(triW.y)).add(texture(noiseTex, pw.xy.div(3.2)).b.mul(triW.z));
  const rockBands = texture(noiseTex, vec2(xz.x.add(xz.y).div(9), pw.y.mul(0.45))).g;
  let rock = mix(color(0x6a645c), color(0x9a9286), smoothstep(0.3, 0.75, rockNoise));
  rock = mix(rock, color(0x8a7c68), smoothstep(0.55, 0.8, rockBands).mul(0.45));
  ground = mix(ground, rock, max(layer(slope, 0.32, 0.04), layer(wt.b, 0.55, 0.06)));

  // Trodden earth and paths around and between buildings.
  const troddenNode = texture(troddenTex, xz.add(vec2(nFine, nHi).mul(0.12)).div(size)).r.mul(nearMap);
  // Kept soft: worn grass more than bare dirt, so towns do not sit on brown squares.
  ground = mix(ground, mix(color(0x8f7c58), color(0x9c8a66), smoothstep(-0.3, 0.5, nHi)), smoothstep(0.25, 0.6, troddenNode.add(nFine.mul(0.08))).mul(0.7));

  // Lake shores from the smoothed shore field, read through a little noise so the line wanders:
  // a sand beach on low land by the water, a darker wet band at the water line, a bed that darkens with depth.
  const shoreWarp = vec2(noise(11, 'a'), noise(11, 'a', 0.5)).mul(0.32).add(vec2(noise(3.3, 'b'), noise(3.3, 'b', 0.37)).mul(0.1));
  const shoreTex = texture(shoreTexture(shoreMap, width, height), xz.add(shoreWarp).div(size)).r;
  const aboveWater = positionWorld.y.sub(WATER);
  // Past the edge, shores follow the land's height instead: a lake on the edge runs on until the land rises out of it.
  const pastEdge = smoothstep(0, 3, outside);
  const shore = mix(shoreTex, float(SHORE).sub(aboveWater.mul(1.2)), pastEdge);
  const beach = smoothstep(0.1, 0.4, shore.add(nMid.mul(0.06))).mul(float(1).sub(smoothstep(0.45, 1.1, aboveWater)));
  ground = mix(ground, color(0xcdb98a), beach);
  ground = mix(ground, color(0x9a8860), smoothstep(SHORE - 0.14, SHORE - 0.01, shore.add(nHi.mul(0.02))).mul(0.85));
  ground = mix(ground, color(0x5b6446), smoothstep(SHORE + 0.02, SHORE + 0.3, shore).mul(smoothstep(0.05, 0.9, aboveWater.negate())));
  // Stone around the crags' feet (the crags themselves are rock meshes), and ore colour on the site.
  ground = mix(ground, rock, smoothstep(0.06, 0.4, ex.a));
  ground = mix(ground, color(0xc9a23c), smoothstep(0.2, 0.6, ex.r.add(nHi.mul(0.18))).mul(0.55));
  // Past the edge: woods on the lower, gentler slopes and snow on the high ranges, from height and slope alone.
  // Broad, soft-edged woods (patchy ones read as camouflage).
  const woods = smoothstep(2, 8, outside).mul(smoothstep(0.05, 0.5, nLow.add(nMid.mul(0.25))))
    .mul(float(1).sub(smoothstep(0.2, 0.32, slope))).mul(float(1).sub(smoothstep(3.5, 6, positionWorld.y))).mul(smoothstep(0.1, 0.4, aboveWater));
  ground = mix(ground, mix(color(0x4a7a3a), color(0x3d6c35), smoothstep(-0.5, 0.5, nMid)), woods.mul(0.7));
  ground = mix(ground, color(0xeef2f5), smoothstep(11.5, 13, positionWorld.y.add(nMid.mul(1.2))).mul(smoothstep(0.6, 0.8, normalLocal.y)));
  ground = ground.mul(nHi.mul(0.05).add(1)).mul(mix(float(0.88), float(1.08), ex.g));
  ground = ground.mul(mix(float(1), texture(ambientTex, xz.add(0.5).div(vec2(w1, height + 1))).r, nearMap));

  // Territory: a light fill and a soft line just inside each border, on the ground and on rock masses.
  const tA = texture(territoryA, mapUv);
  const tB = texture(territoryB, mapUv);
  const onMap = float(1).sub(smoothstep(0, 0.4, outside));
  const members = [tA.r, tA.g, tA.b, tA.a, tB.r].slice(0, players + 1).map((m) => m.mul(onMap));
  const states = tB.g.mul(onMap);
  const stateColor = texture(territoryC, mapUv).rgb;
  const territory = (c: Node<'vec3'>): Node<'vec3'> => {
    let out = c;
    const claim = (m: Node<'float'>, team: Node<'vec3'>): void => {
      const inside = smoothstep(0.42, 0.5, m);
      const line = inside.mul(float(1).sub(smoothstep(0.58, 0.74, m)));
      out = mix(out, mix(team, color(0xffffff), 0.12), inside.mul(0.07).add(line.mul(0.7)));
    };
    members.forEach((m, s) => {
      const c = new Color(sides[s] ?? 0xffffff);
      claim(m, vec3(c.r, c.g, c.b));
    });
    if (sides.length > players + 1) claim(states, stateColor);
    return out;
  };

  // Past the edge the land greys a little, so the playable edge reads.
  const pastPlay = smoothstep(0.2, 2.5, outside).mul(0.4);
  const outOfPlay = (c: Node<'vec3'>): Node<'vec3'> => {
    const grey = dot(c, vec3(0.3, 0.59, 0.11));
    return mix(c, mix(vec3(grey, grey, grey), c, 0.5).mul(0.9), pastPlay);
  };
  const groundMat = new MeshLambertNodeMaterial();
  groundMat.colorNode = fogShade(outOfPlay(territory(ground)));
  groundMat.emissiveNode = veil;
  // Relief: hills shade in gentle facets, and a fine bump (Medium and High) gives the ground some grain.
  const dx = dFdx(positionWorld);
  const dz = dFdy(positionWorld);
  const faceN = normalize(cross(dx, dz));
  const flatN = faceN.mul(sign(dot(faceN, normalLocal)));
  // Hills facet gently; the land past the edge more and more with distance (low-poly ranges).
  const baseN = normalize(mix(normalLocal, flatN, max(smoothstep(0.35, 0.75, wt.g).mul(0.55), smoothstep(4, 24, outside).mul(0.9))));
  const bump = (ox: number, oz: number): Node<'float'> => texture(noiseTex, xz.add(vec2(ox, oz)).div(2.4)).a;
  const b0 = bump(0, 0);
  const grain = vec3(bump(0.2, 0).sub(b0), 0, bump(0, 0.2).sub(b0)).mul(relief);
  groundMat.normalNode = transformNormalToView(normalize(baseN.sub(grain)));

  const group = new Group();
  const chunks: Chunk[] = [];
  const chunksX = width / CHUNK_TILES;
  for (let cz = 0; cz < height / CHUNK_TILES; cz++) {
    for (let cx = 0; cx < chunksX; cx++) {
      const { geometry, chunk } = buildChunk(hf, cx, cz);
      chunks.push(chunk);
      group.add(new Mesh(geometry, groundMat));
    }
  }

  /* Land past the map edge (phase 6 of the terrain look plan): takes shadows, casts none. */
  const apronAt = apronHeight((x, z) => hf.sample(x, z), width, height, seed, WATER);
  const apron = createApron(width, height, apronAt, seed);
  const apronMesh = new Mesh(apron.geometry, groundMat);
  apronMesh.name = 'apron';
  apronMesh.userData.receiveOnly = true;
  group.add(apronMesh);
  group.add(clouds.mesh);

  /* Water over the lakes only, so dry land pays nothing for it (phase 2 of the terrain look plan); lakes on the edge run on past it. */
  const water = createWater(hf, { seed, lake: lakeMask, shore: shoreTex, pastEdge, apron: apronAt, noise: noiseTex, shade: fogShade, fogFactor, veil });
  for (const m of water.meshes) group.add(m);

  /* Rock masses: mountains and the crags behind mine sites, faceted, over the ground (phase 3 of the terrain look plan). */
  const massMat = new MeshLambertNodeMaterial();
  massMat.colorNode = fogShade(territory(attribute<'vec3'>('color', 'vec3')));
  massMat.emissiveNode = veil;
  const mGrid = mountainGrid(withoutCragCores(tiles, width, crags), width, height, seed);
  const mDist = rimDistance(mGrid);
  const mountainSpec: MassSpec = {
    grid: mGrid, seed: seed + 201, jitter: 0.32, sink: 0.2,
    ground: (x, z) => hf.sample(x, z),
    // Steep faces: the rock rises fast from the rim, then breaks into ridges and peaks.
    // Measured from the land without crag rock: a crag next to a mountain is its own mass, not a plinth for a taller peak.
    height: (x, z, vi, vj) =>
      Math.max(hf.sample(x, z) - hf.liftAt(x, z) + smooth(0, 1.4, mDist[vj * (mGrid.cw + 1) + vi]!) * (0.3 + 1.9 * ridged(x / 3.3, z / 3.3, seed + 91, 3)), hf.sample(x, z)) + 0.06,
    colour: mountainColour(seed),
  };
  const cGrid = cragGrid(crags, tiles, width, height);
  /** The crag's surface: the land under it plus the rock at full detail, with a little faceting. */
  const cragSurface = (x: number, z: number): number => {
    const lift = cragLift(crags, x, z, seed);
    const rock = hf.sample(x, z) - hf.liftAt(x, z) + lift * (1 + 0.14 * valueNoise(x * 1.9, z * 1.9, seed + 55));
    return Math.max(hf.sample(x, z) + 0.05, rock);
  };
  const cragSpec: MassSpec = {
    grid: cGrid, seed: seed + 301, jitter: 0.3, sink: 0.15,
    ground: (x, z) => hf.sample(x, z),
    height: (x, z) => cragSurface(x, z),
    colour: cragColour(crags, seed),
  };
  /** Per ground chunk: its mountain and crag meshes (or null), rebuilt when levelling moves the ground under them. */
  const massMeshes: [Mesh | null, Mesh | null][] = [];
  const massFor = (spec: MassSpec, cx: number, cz: number): BufferGeometry | null => {
    const r = spec.grid.res;
    return buildMass(spec, cx * CHUNK_TILES * r, cz * CHUNK_TILES * r, (cx + 1) * CHUNK_TILES * r, (cz + 1) * CHUNK_TILES * r);
  };
  for (let cz = 0; cz < height / CHUNK_TILES; cz++) {
    for (let cx = 0; cx < chunksX; cx++) {
      const pair: [Mesh | null, Mesh | null] = [null, null];
      [mountainSpec, cragSpec].forEach((spec, k) => {
        const g = massFor(spec, cx, cz);
        if (!g) return;
        const mesh = new Mesh(g, massMat);
        pair[k] = mesh;
        group.add(mesh);
      });
      massMeshes.push(pair);
    }
  }

  /* Scenery. */
  // Nothing grows on the rock faces.
  const onRock = (tile: number): boolean => cragW[tile]! >= 0.45;
  const seeds: Seed[] = [
    ...scatterForest(tiles, width, height, seed, onRock),
    ...scatterRocks(tiles, width, height, seed),
    ...scatterCrags(crags, width, height, seed, cragSurface),
  ];
  const treeGeos = TREES.map((id) => models?.get(id)?.body ?? null);
  // Leaves come loose a little below the top of the crown.
  const leafyTrees: LeafyTree[] = [];
  for (const sd of seeds) {
    if (sd.kind !== 'tree' || sd.model >= PINES) continue;
    leafyTrees.push({ x: sd.x, z: sd.z, crown: (models?.get(TREES[sd.model]!)?.height ?? 1.3) * sd.scale * 0.72 });
  }
  const bushGeos = Array.from({ length: BUSHES }, (_, v) => bushGeometry(v, seed));
  const logGeo = logGeometry();
  const stumpGeo = stumpGeometry();
  const boulderGeos = Array.from({ length: BOULDERS }, (_, v) => boulderGeometry(v, seed));
  const crystalGeos = Array.from({ length: CRYSTAL_KINDS }, (_, v) => crystalGeometry(v, seed));
  const fallbackTree = new ConeGeometry(0.38, 1.3, 6).translate(0, 0.65, 0);
  // Trunks and rock feet darken toward the ground they stand in.
  const base = mix(float(0.55), float(1), smoothstep(0, 0.5, positionGeometry.y));
  const sceneryMat = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  sceneryMat.colorNode = vec3(fogFactor, fogFactor, fogFactor).mul(base);
  sceneryMat.emissiveNode = veil;
  // Trees and bushes sway gently in the wind, more toward their tops, each to its own beat.
  const windTime = uniform(0);
  const treeMat = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  treeMat.colorNode = vec3(fogFactor, fogFactor, fogFactor).mul(base);
  treeMat.emissiveNode = veil;
  {
    const beat = float(instanceIndex).mul(0.6180339).fract().mul(6.2831853);
    const bend = positionLocal.y.mul(positionLocal.y).mul(WIND_BEND);
    const gust = sin(windTime.mul(0.35).add(beat.mul(0.3))).mul(0.35).add(0.65);
    const sx = sin(windTime.mul(1.1).add(beat)).add(sin(windTime.mul(2.3).add(beat.mul(1.7))).mul(0.35));
    const sz = cos(windTime.mul(0.9).add(beat.mul(1.3))).mul(0.6);
    treeMat.positionNode = positionLocal.add(vec3(sx, 0, sz).mul(bend).mul(gust));
  }
  // Ore catches the light.
  const oreMat = new MeshPhongNodeMaterial({ flatShading: true, vertexColors: true, shininess: 70, specular: 0x8a7a50 });
  oreMat.colorNode = vec3(fogFactor, fogFactor, fogFactor);
  oreMat.emissiveNode = veil;

  const props = new Map<number, Prop[]>();
  const sceneryChunks = new Map<number, SceneryChunk>();
  const chunkOf = (key: number): SceneryChunk => {
    let ch = sceneryChunks.get(key);
    if (!ch) {
      ch = { cx: (key % chunksX) * CHUNK_TILES + CHUNK_TILES / 2, cz: Math.floor(key / chunksX) * CHUNK_TILES + CHUNK_TILES / 2, near: [], wooded: false, far: null };
      sceneryChunks.set(key, ch);
    }
    return ch;
  };
  const matrix = new Matrix4();
  const p = new Vector3();
  const hidden = new Vector3(0, 0, 0);
  const place = (mesh: InstancedMesh, index: number, pr: Pick<Prop, 'x' | 'z' | 'turn' | 'size' | 'y' | 'sink'>, covered: boolean): void => {
    p.set(pr.x, (pr.y ?? hf.sample(pr.x, pr.z)) - pr.sink, pr.z);
    mesh.setMatrixAt(index, matrix.compose(p, pr.turn, covered ? hidden : pr.size));
  };
  const up = new Vector3(0, 1, 0);
  const leanAxis = new Vector3();
  const lean = new Quaternion();
  const orientation = (sd: Seed): Quaternion => {
    const q = new Quaternion().setFromAxisAngle(up, sd.turn);
    if (sd.tilt) {
      const side = sd.turn * 1.7;
      leanAxis.set(Math.cos(side), 0, Math.sin(side));
      q.premultiply(lean.setFromAxisAngle(leanAxis, sd.tilt));
    }
    return q;
  };
  const byChunk = new Map<number, Seed[]>();
  for (const sd of seeds) {
    const key = Math.floor(sd.z / CHUNK_TILES) * chunksX + Math.floor(sd.x / CHUNK_TILES);
    let list = byChunk.get(key);
    if (!list) byChunk.set(key, (list = []));
    list.push(sd);
  }
  const tint = new Color();
  const kinds: { kind: Kind; m: number; geo: BufferGeometry; mat: Material }[] = [
    ...TREES.map((_, m) => ({ kind: 'tree' as const, m, geo: treeGeos[m] ?? fallbackTree, mat: treeMat })),
    ...bushGeos.map((geo, m) => ({ kind: 'bush' as const, m, geo, mat: treeMat })),
    { kind: 'log', m: 0, geo: logGeo, mat: sceneryMat },
    { kind: 'stump', m: 0, geo: stumpGeo, mat: sceneryMat },
    ...boulderGeos.map((geo, m) => ({ kind: 'boulder' as const, m, geo, mat: sceneryMat })),
    ...crystalGeos.map((geo, m) => ({ kind: 'crystal' as const, m, geo, mat: oreMat })),
  ];
  for (const [key, list] of byChunk) {
    const chunk = chunkOf(key);
    for (const { kind, m, geo, mat } of kinds) {
      const mine = list.filter((sd) => sd.kind === kind && sd.model === m);
      if (mine.length === 0) continue;
      const mesh = new InstancedMesh(geo, mat, mine.length);
      mine.forEach((sd, index) => {
        const st = sd.stretch ?? [1, 1, 1];
        const pr = { x: sd.x, z: sd.z, turn: orientation(sd), size: new Vector3(sd.scale * st[0], sd.scale * st[1], sd.scale * st[2]), y: sd.y, sink: sd.sink };
        place(mesh, index, pr, false);
        mesh.setColorAt(index, tmpColor(sd.tint, tint));
        let list2 = props.get(sd.tile);
        if (!list2) props.set(sd.tile, (list2 = []));
        list2.push({ mesh, index, ...pr, fellable: kind === 'tree' || kind === 'bush', felled: false });
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      chunk.near.push(mesh);
      group.add(mesh);
    }
  }

  /*
   * Far away, each wood is one faceted canopy per chunk instead of its trees.
   * Built only when first needed (zoomed out, or detail cut on slow frames), a chunk per frame.
   */
  const canopyMat = new MeshLambertNodeMaterial();
  canopyMat.colorNode = fogShade(attribute<'vec3'>('color', 'vec3'));
  canopyMat.emissiveNode = veil;
  let canopy: { grid: MassGrid; spec: MassSpec } | null = null;
  /** Building footprints levelled before the canopy existed: kept open when it is built. */
  const openings: [number, number, number][] = [];
  const clearCanopy = (grid: MassGrid, x: number, z: number, half: number): void => {
    const cr = grid.res;
    for (let j = Math.max(0, Math.floor((z - half) * cr)); j < Math.min(grid.ch, Math.ceil((z + half) * cr)); j++) {
      for (let i = Math.max(0, Math.floor((x - half) * cr)); i < Math.min(grid.cw, Math.ceil((x + half) * cr)); i++) grid.inside[j * grid.cw + i] = 0;
    }
  };
  const canopyState = (): { grid: MassGrid; spec: MassSpec } => {
    if (canopy) return canopy;
    const grid = canopyGrid(tiles, width, height, onRock);
    for (const [x, z, half] of openings) clearCanopy(grid, x, z, half);
    const dist = rimDistance(grid);
    const spec: MassSpec = {
      grid, seed: seed + 401, jitter: 0.4, sink: 0.1,
      ground: (x, z) => hf.sample(x, z),
      height: (x, z, vi, vj) => hf.sample(x, z) + canopyHeight(dist[vj * (grid.cw + 1) + vi]!, x, z, seed),
      colour: canopyColour(seed),
    };
    return (canopy = { grid, spec });
  };
  const canopyFor = (cx: number, cz: number): BufferGeometry | null => {
    const { grid, spec } = canopyState();
    const r = grid.res;
    return buildMass(spec, cx * CHUNK_TILES * r, cz * CHUNK_TILES * r, (cx + 1) * CHUNK_TILES * r, (cz + 1) * CHUNK_TILES * r);
  };
  for (let i = 0; i < tiles.length; i++) {
    if (typeOf(tiles[i]!) !== TILE.forest || onRock(i)) continue;
    chunkOf(Math.floor(Math.floor(i / width) / CHUNK_TILES) * chunksX + Math.floor((i % width) / CHUNK_TILES)).wooded = true;
  }

  /* Levelling under buildings, on the fine grid. */
  const res = hf.res;
  const locked = new Uint8Array(hf.nx * hf.nz);
  const levelled = new Set<string>();
  const nrm = new Vector3();
  /** Re-reads the ground in the tile range [x0, x1] x [z0, z1] (with a tile of margin): mesh, rock masses, scenery and water. */
  const refresh = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = CHUNK_CELLS + 1;
    for (let cz = Math.floor(Math.max(0, z0 - 1) / CHUNK_TILES); cz <= Math.min(height / CHUNK_TILES - 1, Math.floor((z1 + 1) / CHUNK_TILES)); cz++) {
      for (let cx = Math.floor(Math.max(0, x0 - 1) / CHUNK_TILES); cx <= Math.min(chunksX - 1, Math.floor((x1 + 1) / CHUNK_TILES)); cx++) {
        const ch = chunks[cz * chunksX + cx]!;
        const pa = ch.position.array as Float32Array;
        const na = ch.normal.array as Float32Array;
        for (let j = 0; j < n; j++) {
          const gj = cz * CHUNK_CELLS + j;
          if (gj < (z0 - 1) * res || gj > (z1 + 1) * res) continue;
          for (let i = 0; i < n; i++) {
            const gi = cx * CHUNK_CELLS + i;
            if (gi < (x0 - 1) * res || gi > (x1 + 1) * res) continue;
            const k = (j * n + i) * 3;
            pa[k + 1] = hf.data[gj * hf.nx + gi]!;
            hf.normalAt(gi, gj, nrm);
            na[k] = nrm.x;
            na[k + 1] = nrm.y;
            na[k + 2] = nrm.z;
          }
        }
        ch.position.needsUpdate = true;
        ch.normal.needsUpdate = true;
        // The far canopy leaves levelled ground open and follows the ground.
        const far = sceneryChunks.get(cz * chunksX + cx)?.far;
        if (far) {
          far.geometry.dispose();
          far.geometry = canopyFor(cx, cz) ?? new BufferGeometry();
        }
        // Rock masses follow the ground at their rim.
        massMeshes[cz * chunksX + cx]!.forEach((mesh, k) => {
          if (!mesh) return;
          const g = massFor(k === 0 ? mountainSpec : cragSpec, cx, cz);
          mesh.geometry.dispose();
          if (g) mesh.geometry = g;
        });
      }
    }
    // Re-seat scenery on the new ground, and clear it from under the building.
    const touched = new Set<InstancedMesh>();
    for (let tz = Math.max(0, Math.floor(z0) - 1); tz < Math.min(height, Math.ceil(z1) + 1); tz++) {
      for (let tx = Math.max(0, Math.floor(x0) - 1); tx < Math.min(width, Math.ceil(x1) + 1); tx++) {
        for (const pr of props.get(tz * width + tx) ?? []) {
          place(pr.mesh, pr.index, pr, pr.felled || isLocked(pr.x, pr.z));
          touched.add(pr.mesh);
        }
      }
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
    // Levelling never lowers land below the water, but it can move a shore corner the water's depth reads.
    water.refresh();
    // The land past the edge starts from the map's own edge heights.
    if (x0 < 2 || z0 < 2 || x1 > width - 2 || z1 > height - 2) apron.refresh(x0, z0, x1, z1);
  };
  /** Whether a point lies in a levelled building footprint: all four corners of its ground cell are levelled. */
  const isLocked = (x: number, z: number): boolean => {
    const i = Math.floor(x * res);
    const j = Math.floor(z * res);
    if (i < 0 || j < 0 || i >= hf.nx - 1 || j >= hf.nz - 1) return false;
    const c = (a: number, b: number): boolean => locked[b * hf.nx + a] === 1;
    return c(i, j) && c(i + 1, j) && c(i, j + 1) && c(i + 1, j + 1);
  };

  const fogData = fogTex.image.data as Uint8Array;
  const fogExplored = new Float32Array(width * height);
  const fogVisible = new Float32Array(width * height);
  const fogScratch = new Float32Array(width * height);
  /** Chunks with explored land (seenChunks); all seen until the first fog arrives. */
  let seen: Uint8Array = new Uint8Array(chunks.length).fill(1);
  const terrA = territoryA.image.data as Uint8Array;
  const terrB = territoryB.image.data as Uint8Array;
  const terrC = territoryC.image.data as Uint8Array;
  /** The colours of the sides as the ground's textures hold them (linear light). */
  const linear = sides.map((hex) => new Color(hex).toArray().map((v) => Math.round(v * 255)));
  const camPos = new Vector3();
  let lodDistance = LOD_DISTANCE;
  let adaptive = true;
  let running = 0;
  let slowFor = 0;
  /* Ground cover near the camera (Medium and High). */
  const cover = createGroundCover({
    width, height, seed, fogFactor, veil, pebbles: boulderGeos.slice(0, 4),
    ground: (x, z) => hf.sample(x, z),
    tile: (tx, tz) => {
      const b = tiles[tz * width + tx]!;
      const type = typeOf(b);
      if ((b & TILE_MINE_SITE) !== 0 || cragW[tz * width + tx]! > 0.2) return { density: 0, dry: 0 };
      if (type === TILE.open) return { density: 1, dry: unit(fbm(tx / 9, tz / 9, seed + 71, 2)) * 0.6 };
      if (type === TILE.hills) return { density: 0.8, dry: 0.55 + unit(fbm(tx / 9, tz / 9, seed + 71, 2)) * 0.45 };
      return { density: 0, dry: 0 };
    },
    ok: (x, z) => !isLocked(x, z) && trodden.at(x, z) < 0.3 && shoreAt(shoreMap, width, x, z) < SHORE - 0.12 && !blocks(x, z),
  });
  for (const m of cover.meshes) group.add(m);
  const look = new Vector3();

  return {
    group,
    heightfield: hf,
    leafyTrees,
    setTerritory(owners) {
      for (let i = 0; i < width * height; i++) {
        const o = owners[i]!;
        const side = o === 255 ? -1 : o;
        const k = i * 4;
        terrA[k] = side === 0 ? 255 : 0;
        terrA[k + 1] = side === 1 ? 255 : 0;
        terrA[k + 2] = side === 2 ? 255 : 0;
        terrA[k + 3] = side === 3 ? 255 : 0;
        terrB[k] = side === 4 && players === 4 ? 255 : 0;
        const state = o > players && o !== 255;
        terrB[k + 1] = state ? 255 : 0;
        if (!state) continue;
        // A little past the border too, where the edge of the claim is still blended.
        const [r, g, b] = linear[o] ?? linear[0]!;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const j = (i + dz * width + dx) * 4;
            if (j < 0 || j >= terrC.length) continue;
            terrC[j] = r!;
            terrC[j + 1] = g!;
            terrC[j + 2] = b!;
          }
        }
      }
      territoryA.needsUpdate = true;
      territoryB.needsUpdate = true;
      territoryC.needsUpdate = true;
    },
    setFog(fogBytes) {
      // A 3x3 blur here plus a threshold in the shader turns tile steps into rounded edges.
      for (let i = 0; i < width * height; i++) {
        const f = fogBytes[i]!;
        fogExplored[i] = f === FOG_VISIBLE || f === FOG_EXPLORED ? 1 : 0;
        fogVisible[i] = f === FOG_VISIBLE ? 1 : 0;
      }
      box3(fogExplored, fogScratch, width, height);
      box3(fogVisible, fogScratch, width, height);
      for (let i = 0; i < width * height; i++) {
        fogData[i * 4] = Math.round(fogExplored[i]! * 255);
        fogData[i * 4 + 1] = Math.round(fogVisible[i]! * 255);
      }
      fogTex.needsUpdate = true;
      seen = seenChunks((i) => fogBytes[i] === FOG_VISIBLE || fogBytes[i] === FOG_EXPLORED, width, height);
    },
    flatten(x, z, half) {
      const key = `${x},${z},${half}`;
      if (levelled.has(key)) return;
      levelled.add(key);
      const nx = hf.nx;
      const ix0 = Math.max(0, Math.round((x - half) * res));
      const ix1 = Math.min(nx - 1, Math.round((x + half) * res));
      const iz0 = Math.max(0, Math.round((z - half) * res));
      const iz1 = Math.min(hf.nz - 1, Math.round((z + half) * res));
      let sum = 0;
      let count = 0;
      for (let j = iz0; j <= iz1; j++) for (let i = ix0; i <= ix1; i++) { sum += hf.data[j * nx + i]!; count++; }
      const target = sum / count;
      const reach = Math.ceil(PAD_FALLOFF * res);
      const i0 = Math.max(0, ix0 - reach);
      const i1 = Math.min(nx - 1, ix1 + reach);
      const j0 = Math.max(0, iz0 - reach);
      const j1 = Math.min(hf.nz - 1, iz1 + reach);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const k = j * nx + i;
          const dx = Math.max(ix0 - i, 0, i - ix1) / res;
          const dz = Math.max(iz0 - j, 0, j - iz1) / res;
          if (dx === 0 && dz === 0) {
            hf.data[k] = target;
            locked[k] = 1;
            continue;
          }
          if (locked[k] === 1 || hf.lakeBed[k] === 1) continue;
          const t = smooth(0, PAD_FALLOFF, Math.sqrt(dx * dx + dz * dz));
          hf.data[k] = target + (hf.data[k]! - target) * t;
        }
      }
      // No canopy over the building.
      if (canopy) clearCanopy(canopy.grid, x, z, half);
      else openings.push([x, z, half]);
      refresh(i0 / res, j0 / res, i1 / res, j1 / res);
      trodden.tread(x, z, half);
      troddenTex.needsUpdate = true;
      cover.invalidate();
    },
    setTiles(next) {
      const cleared: number[] = [];
      for (let i = 0; i < tiles.length; i++) {
        if (tiles[i] === next[i]) continue;
        if (typeOf(tiles[i]!) === TILE.forest && typeOf(next[i]!) !== TILE.forest) cleared.push(i);
        tiles[i] = next[i]!;
      }
      if (cleared.length === 0) return;
      const touched = new Set<InstancedMesh>();
      const farChunks = new Set<number>();
      for (const i of cleared) {
        const tx = i % width;
        const tz = (i - tx) / width;
        for (const pr of props.get(i) ?? []) {
          if (!pr.fellable || pr.felled) continue;
          pr.felled = true;
          place(pr.mesh, pr.index, pr, true);
          touched.add(pr.mesh);
        }
        if (canopy) clearCanopy(canopy.grid, tx + 0.5, tz + 0.5, 0.5);
        else openings.push([tx + 0.5, tz + 0.5, 0.5]);
        farChunks.add(Math.floor(tz / CHUNK_TILES) * chunksX + Math.floor(tx / CHUNK_TILES));
      }
      for (const m of touched) m.instanceMatrix.needsUpdate = true;
      const gone = new Set(cleared);
      for (const lt of leafyTrees) if (gone.has(Math.floor(lt.z) * width + Math.floor(lt.x))) lt.felled = true;
      for (const key of farChunks) {
        const far = sceneryChunks.get(key)?.far;
        if (!far) continue;
        far.geometry.dispose();
        far.geometry = canopyFor(key % chunksX, Math.floor(key / chunksX)) ?? new BufferGeometry();
      }
    },
    setWaterDetail: (full) => water.setDetail(full),
    setGroundDetail(full) {
      relief.value = full ? RELIEF : 0;
      cover.setEnabled(full);
      // Low draws the ground with one point per tile corner: a quarter of the triangles, for weak and software GPUs.
      for (const ch of chunks) ch.geometry.setIndex(full ? ch.fine : ch.coarse);
    },
    setDetail(distance, adapt) {
      lodDistance = distance;
      adaptive = adapt;
      running = 0;
      slowFor = 0;
    },
    update(camera, dt, time) {
      water.setTime(time);
      clouds.setTime(time);
      windTime.value = time;
      // Ground cover around the point the camera looks at.
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(look);
      if (look.y < -1e-3) {
        const t = -camPos.y / look.y;
        const fx = camPos.x + look.x * t;
        const fz = camPos.z + look.z * t;
        cover.update(fx, fz, camPos.y - hf.sample(fx, fz));
      }
      // Adaptive detail: after a warm-up, sustained slow frames shorten the detailed-scenery distance step by step.
      running += dt;
      if (adaptive && running > ADAPT_WARMUP_S) {
        slowFor = dt > ADAPT_SLOW_FRAME_S ? slowFor + dt : Math.max(0, slowFor - dt * 0.5);
        if (slowFor > ADAPT_HOLD_S && lodDistance > 0) {
          lodDistance = lodDistance > LOD_STEP * 2 ? lodDistance - LOD_STEP : 0;
          slowFor = 0;
        }
      }
      camera.getWorldPosition(camPos);
      // Under the clouds nothing but the ground is drawn.
      massMeshes.forEach((pair, key) => {
        for (const m of pair) if (m) m.visible = seen[key] === 1;
      });
      let built = false;
      for (const [key, ch] of sceneryChunks) {
        if (seen[key] !== 1) {
          for (const m of ch.near) m.visible = false;
          if (ch.far) ch.far.visible = false;
          continue;
        }
        const dx = camPos.x - ch.cx;
        const dz = camPos.z - ch.cz;
        let close = Math.sqrt(dx * dx + dz * dz + camPos.y * camPos.y) < lodDistance;
        if (!close && ch.wooded && !ch.far) {
          // Build this chunk's canopy now (one per frame, or all at once when every chunk is far); until then its trees stay.
          if (!built || lodDistance === 0) {
            built = true;
            ch.far = new Mesh(canopyFor(key % chunksX, Math.floor(key / chunksX)) ?? new BufferGeometry(), canopyMat);
            group.add(ch.far);
          } else close = true;
        }
        for (const m of ch.near) m.visible = close;
        if (ch.far) ch.far.visible = !close;
      }
    },
  };
}

/** Tints are linear multipliers on the model's own colours, so they bypass colour management. */
function tmpColor(rgb: readonly [number, number, number], out: Color): Color {
  out.r = rgb[0];
  out.g = rgb[1];
  out.b = rgb[2];
  return out;
}
