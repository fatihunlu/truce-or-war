/**
 * Terrain from simulation tiles. Cosmetic only: height never feeds back into
 * gameplay.
 *
 * - Height at tile corners: per tile-type base heights, blurred, plus noise
 *   (rolling plains, bumpy hills, ridged mountains). Lake shores sit on the
 *   tile edges, and the ground is levelled under buildings as they appear.
 * - Ground colour in TSL: tile-type weights from a data texture, read through
 *   a noise warp so edges look natural, procedural detail, rock on steep
 *   slopes and mountains, snow on peaks, sand by lakes, ore on mine sites.
 * - A water surface over lakes, soft territory borders, fog that dims and
 *   greys explored land.
 * - Scenery from the model set: trees on forest tiles, rocks on mountains and
 *   hills, ore rocks on mine sites; instanced per chunk, with a cheap tree
 *   shape for distant chunks.
 */
import { TILE, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import { FOG_EXPLORED, FOG_VISIBLE } from '@truce-or-war/protocol';
import {
  BufferAttribute, BufferGeometry, type Camera, Color, ConeGeometry, DataTexture, DodecahedronGeometry, Group, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Matrix4, Mesh, MeshLambertNodeMaterial, MeshPhongNodeMaterial, type Node, Quaternion, RGBAFormat, RepeatWrapping,
  UnsignedByteType, Vector3,
} from 'three/webgpu';
import { color, dot, float, max, mix, normalWorld, positionWorld, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import type { Models } from './models.js';
import { fbm, hash2, ridged, smoothstep as smooth, tileableNoise } from './noise.js';
import { TEAM_COLORS } from './palette.js';

export const CHUNK_TILES = 32;
/** Water surface height; lake shores are kept just above it. */
const WATER = -0.35;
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

/** Separable box blur with clamped edges, `passes` times. */
function blur(src: Float32Array, w: number, h: number, r: number, passes: number): Float32Array {
  let a = Float32Array.from(src);
  let b = new Float32Array(a.length);
  const span = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += a[y * w + Math.min(w - 1, Math.max(0, x + k))]!;
        b[y * w + x] = s / span;
      }
    }
    [a, b] = [b, a];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += a[Math.min(h - 1, Math.max(0, y + k)) * w + x]!;
        b[y * w + x] = s / span;
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

const typeOf = (b: number): number => b & TILE_TYPE_MASK;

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

/** How far the mound's centre sits behind the site, and its half-extents: along the face, toward the site (steep), away (gentle). */
const CRAG_OFFSET = 3.4;
const CRAG_ALONG = 5;
const CRAG_FRONT = 2.6;
const CRAG_BACK = 3.8;
const CRAG_REACH = 6;

/** One crag per mine-site tile, facing the nearest start (or a seeded direction without starts). */
export function mineCrags(tiles: Uint8Array, width: number, height: number, starts: readonly { x: number; y: number }[], seed: number): Crag[] {
  const out: Crag[] = [];
  for (let i = 0; i < width * height; i++) {
    if ((tiles[i]! & TILE_MINE_SITE) === 0) continue;
    const sx = (i % width) + 0.5;
    const sz = Math.floor(i / width) + 0.5;
    let best = Infinity;
    let ax = 0;
    let az = 0;
    for (const s of starts) {
      const dx = sx - (s.x + 0.5);
      const dz = sz - (s.y + 0.5);
      const d = dx * dx + dz * dz;
      if (d < best && d > 0) {
        best = d;
        ax = dx;
        az = dz;
      }
    }
    const len = Math.hypot(ax, az);
    if (len < 1e-6) {
      const a = hash2(i, 5, seed) * Math.PI * 2;
      ax = Math.cos(a);
      az = Math.sin(a);
    } else {
      ax /= len;
      az /= len;
    }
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

/** Cosmetic heightfield at tile corners: (w + 1) x (h + 1). */
export class Heightfield {
  readonly data: Float32Array;
  /** 1 where all tiles touching the corner are lake (the lake bed, never raised by levelling). */
  readonly lakeBed: Uint8Array;

  constructor(readonly width: number, readonly height: number, tiles: Uint8Array, seed: number, crags: readonly Crag[] = []) {
    const w1 = width + 1;
    const h1 = height + 1;
    const lakeRaw = cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.lake);
    const forest = blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.forest), w1, h1, 1, 1);
    const hills = blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.hills), w1, h1, 2, 2);
    const mountain = blur(cornerShare(tiles, width, height, (b) => typeOf(b) === TILE.mountain), w1, h1, 1, 2);
    const lake = blur(lakeRaw, w1, h1, 1, 2);
    this.data = new Float32Array(w1 * h1);
    this.lakeBed = new Uint8Array(w1 * h1);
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
        // Shores sit on the lake tiles' edges: land corners stay above the water, the bed below it.
        if (lakeRaw[i] === 1) {
          h = Math.min(h, WATER - 0.3);
          this.lakeBed[i] = 1;
        } else if (lakeRaw[i]! > 0) h = Math.max(h, WATER + 0.06);
        this.data[i] = h;
      }
    }
    // Rock faces behind mine sites: the tallest crag wins where two overlap; lakes are left alone.
    const lift = new Float32Array(w1 * h1);
    for (const c of crags) {
      for (let z = Math.max(0, Math.floor(c.z - CRAG_REACH)); z <= Math.min(height, Math.ceil(c.z + CRAG_REACH)); z++) {
        for (let x = Math.max(0, Math.floor(c.x - CRAG_REACH)); x <= Math.min(width, Math.ceil(c.x + CRAG_REACH)); x++) {
          const i = z * w1 + x;
          if (lakeRaw[i]! > 0) continue;
          const s = cragShape(c, x, z);
          if (s <= 0) continue;
          lift[i] = Math.max(lift[i]!, c.height * s * (0.55 + 0.8 * ridged(x / 2.6, z / 2.6, seed + 77, 3)));
        }
      }
    }
    for (let i = 0; i < lift.length; i++) this.data[i] = this.data[i]! + lift[i]!;
  }

  /** Height at a world position in tile units, on the same triangles as the mesh. */
  sample(x: number, z: number): number {
    const w1 = this.width + 1;
    const cx = Math.min(Math.max(x, 0), this.width - 1e-4);
    const cz = Math.min(Math.max(z, 0), this.height - 1e-4);
    const ix = Math.floor(cx);
    const iz = Math.floor(cz);
    const fx = cx - ix;
    const fz = cz - iz;
    const d = this.data;
    const a = d[iz * w1 + ix]!;
    const b = d[iz * w1 + ix + 1]!;
    const c = d[(iz + 1) * w1 + ix]!;
    const e = d[(iz + 1) * w1 + ix + 1]!;
    // Each quad is split along the (x + 1, z) - (x, z + 1) diagonal.
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return e + (c - e) * (1 - fx) + (b - e) * (1 - fz);
  }

  /** Unit normal at a corner, from its neighbours. */
  normalAt(x: number, z: number, out: Vector3): Vector3 {
    const w1 = this.width + 1;
    const at = (cx: number, cz: number): number => this.data[Math.min(this.height, Math.max(0, cz)) * w1 + Math.min(this.width, Math.max(0, cx))]!;
    return out.set(at(x - 1, z) - at(x + 1, z), 2, at(x, z - 1) - at(x, z + 1)).normalize();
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

/** Flat quads at water height over each chunk's lake tiles (bounding box plus a tile), or null without lakes. */
function lakeQuads(lake: Float32Array, width: number, height: number): BufferGeometry | null {
  const pos: number[] = [];
  for (let cz = 0; cz < height; cz += CHUNK_TILES) {
    for (let cx = 0; cx < width; cx += CHUNK_TILES) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let z = cz; z < cz + CHUNK_TILES; z++) {
        for (let x = cx; x < cx + CHUNK_TILES; x++) {
          if (lake[z * width + x] !== 1) continue;
          x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1);
        }
      }
      if (x0 === Infinity) continue;
      x0 = Math.max(0, x0 - 1); z0 = Math.max(0, z0 - 1); x1 = Math.min(width, x1 + 1); z1 = Math.min(height, z1 + 1);
      pos.push(x0, WATER, z0, x0, WATER, z1, x1, WATER, z0, x1, WATER, z0, x0, WATER, z1, x1, WATER, z1);
    }
  }
  if (pos.length === 0) return null;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.computeBoundingSphere();
  return g;
}

interface Chunk {
  readonly position: BufferAttribute;
  readonly normal: BufferAttribute;
}

function buildChunk(hf: Heightfield, cx: number, cz: number): { geometry: BufferGeometry; chunk: Chunk } {
  const n = CHUNK_TILES + 1;
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  const v = new Vector3();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = cx * CHUNK_TILES + i;
      const z = cz * CHUNK_TILES + j;
      const k = (j * n + i) * 3;
      pos[k] = x;
      pos[k + 1] = hf.data[z * (hf.width + 1) + x]!;
      pos[k + 2] = z;
      hf.normalAt(x, z, v);
      nor[k] = v.x;
      nor[k + 1] = v.y;
      nor[k + 2] = v.z;
    }
  }
  const idx = new Uint32Array(CHUNK_TILES * CHUNK_TILES * 6);
  let p = 0;
  for (let j = 0; j < CHUNK_TILES; j++) {
    for (let i = 0; i < CHUNK_TILES; i++) {
      const a = j * n + i;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], p);
      p += 6;
    }
  }
  const g = new BufferGeometry();
  const position = new BufferAttribute(pos, 3);
  const normal = new BufferAttribute(nor, 3);
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return { geometry: g, chunk: { position, normal } };
}

/* ------------------------------------------------------------------ scenery */

const TREES = ['nature:tree-round', 'nature:tree-tall', 'nature:tree-crooked', 'nature:pine', 'nature:pine-small'] as const;
const PINES = 3;
const ROCKS = ['nature:rock-large', 'nature:rock-wide', 'nature:rocks-small'] as const;

/** One scattered object, kept so levelling can re-seat or hide it. */
interface Prop {
  readonly mesh: InstancedMesh;
  readonly index: number;
  readonly far: InstancedMesh | null;
  readonly farIndex: number;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
  /** How far the base sinks into the ground, so slopes never show a gap. */
  readonly sink: number;
}

interface Seed {
  readonly model: number;
  readonly tree: boolean;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
  readonly tint: readonly [number, number, number];
  readonly tile: number;
  /** Share of the scale sunk below the ground (rocks); trees use a fixed small sink. */
  readonly sinkFactor?: number;
}

interface SceneryChunk {
  readonly cx: number;
  readonly cz: number;
  readonly near: InstancedMesh[];
  readonly far: InstancedMesh | null;
}

/** Where trees, rocks and ore go, from the tiles. */
function scatter(tiles: Uint8Array, width: number, height: number, seed: number): Seed[] {
  const out: Seed[] = [];
  for (let i = 0; i < width * height; i++) {
    const b = tiles[i]!;
    const type = typeOf(b);
    const tx = i % width;
    const tz = Math.floor(i / width);
    const r = (k: number): number => hash2(i, k, seed);
    if (type === TILE.forest) {
      // Regions lean to pines or to broadleaf trees, with some mixing.
      const pineRegion = fbm(tx / 22, tz / 22, seed + 41, 2) > 0.05;
      const count = r(9) < 0.3 ? 2 : 1;
      for (let t = 0; t < count; t++) {
        const pine = r(20 + t) < (pineRegion ? 0.8 : 0.15);
        const model = pine ? PINES + Math.floor(r(30 + t) * 2) : Math.floor(r(30 + t) * PINES);
        const second = t === 1;
        const shade = 0.8 + r(40 + t) * 0.32;
        // The kit's leaves are blue-green: pull them toward warm greens, with a few yellower crowns.
        const warm = r(60 + t);
        out.push({
          model, tree: true,
          x: tx + 0.15 + r(1 + t * 3) * 0.7,
          z: tz + 0.15 + r(2 + t * 3) * 0.7,
          scale: (second ? 0.65 : 0.85) + r(3 + t * 3) * 0.45,
          turn: r(50 + t) * Math.PI * 2,
          tint: pine
            ? [shade * (0.72 + warm * 0.12), shade * 0.88, shade * 0.52]
            : [shade * (0.85 + warm * (warm > 0.85 ? 0.6 : 0.2)), shade * 0.98, shade * 0.5],
          tile: i,
        });
      }
    } else if ((type === TILE.mountain || type === TILE.hills) && (b & TILE_MINE_SITE) === 0) {
      if (r(9) >= (type === TILE.mountain ? 0.2 : 0.06)) continue;
      const shade = 0.8 + r(40) * 0.3;
      out.push({
        model: Math.floor(r(30) * ROCKS.length),
        tree: false,
        x: tx + 0.2 + r(1) * 0.6,
        z: tz + 0.2 + r(2) * 0.6,
        scale: type === TILE.mountain ? 0.9 + r(3) * 0.9 : 0.45 + r(3) * 0.4,
        turn: r(50) * Math.PI * 2,
        tint: rockTint(shade, r(60)),
        tile: i,
      });
    }
  }
  return out;
}

/** Plain rock is a warm grey (the kit's rock is lilac-grey). */
const rockTint = (shade: number, k: number): [number, number, number] => [shade * (1.2 + k * 0.1), shade * 1.04, shade * 0.74];
/** Ore reads gold. */
const ORE_TINT: [number, number, number] = [1.7, 1.08, 0.24];

/** Boulders along each crag's foot, and ore rocks heaped on the mine site itself. */
function scatterCrags(crags: readonly Crag[], width: number, height: number, seed: number): Seed[] {
  const out: Seed[] = [];
  for (const c of crags) {
    const r = (k: number): number => hash2(c.site, 100 + k, seed);
    const add = (x: number, z: number, model: number, scale: number, tint: [number, number, number], k: number): void => {
      if (x < 0 || z < 0 || x >= width || z >= height) return;
      out.push({ model, tree: false, x, z, scale, turn: r(k) * Math.PI * 2, tint, tile: Math.floor(z) * width + Math.floor(x) });
    };
    // The foot of the face: a curve just inside the oval on the side facing the site.
    const count = 9;
    for (let k = 0; k < count; k++) {
      const t = (k / (count - 1)) * 2 - 1;
      const u = t * CRAG_ALONG * 0.8 + (r(k * 7) - 0.5) * 0.6;
      const v = -CRAG_FRONT * Math.sqrt(Math.max(0, 0.8 - (u / CRAG_ALONG) ** 2)) + (r(k * 7 + 1) - 0.5) * 0.5;
      const x = c.x + v * c.ax - u * c.az;
      const z = c.z + v * c.az + u * c.ax;
      const ore = r(k * 7 + 2) < 0.3;
      add(x, z, Math.floor(r(k * 7 + 3) * ROCKS.length), 0.55 + r(k * 7 + 4) * 0.55, ore ? ORE_TINT : rockTint(0.85 + r(k * 7 + 5) * 0.25, r(k * 7 + 6)), k * 7 + 3);
    }
    // Big blocks half sunk into the face and top give the mound the kit's chunky rock look.
    for (let k = 0; k < 5; k++) {
      const u = (k / 4 - 0.5) * CRAG_ALONG * 1.1 + (r(300 + k) - 0.5) * 1.2;
      const v = -0.6 + r(310 + k) * 2;
      const x = c.x + v * c.ax - u * c.az;
      const z = c.z + v * c.az + u * c.ax;
      out.push({
        model: k % 2 === 0 ? 0 : 1, tree: false, x, z, scale: 1.7 + r(320 + k) * 1.2, turn: r(330 + k) * Math.PI * 2,
        tint: rockTint(0.6 + r(340 + k) * 0.15, r(350 + k)), tile: Math.floor(Math.min(height - 1, Math.max(0, z))) * width + Math.floor(Math.min(width - 1, Math.max(0, x))), sinkFactor: 0.4,
      });
    }
    // Ore heaped on the site: this is where the Mine goes.
    const sx = (c.site % width) + 0.5;
    const sz = Math.floor(c.site / width) + 0.5;
    for (let k = 0; k < 3; k++) add(sx + (r(200 + k) - 0.5) * 0.7, sz + (r(210 + k) - 0.5) * 0.7, 2, 0.5 + r(220 + k) * 0.25, ORE_TINT, 230 + k);
  }
  return out;
}

/* ------------------------------------------------------------------ terrain */

export interface Terrain {
  readonly group: Group;
  readonly heightfield: Heightfield;
  /** Owner per tile (255 = none). */
  setTerritory(owners: Uint8Array): void;
  /** Fog bytes per tile (FOG_* codes) for the local side. */
  setFog(fog: Uint8Array): void;
  /** Levels the ground under a building footprint centred on (x, z) with half-edge `half`. Repeat calls are free. */
  flatten(x: number, z: number, half: number): void;
  /** Picks scenery detail by distance from the camera, and lowers it if frames stay slow. Call once per frame with its length in seconds and the animation clock. */
  update(camera: Camera, dt: number, time: number): void;
}

export function createTerrain(
  width: number, height: number, tiles: Uint8Array, seed: number, models: Models | null = null, starts: readonly { x: number; y: number }[] = [],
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
  const wLake = blur(lakeMask, width, height, 1, 1);
  const mine = new Float32Array(width * height);
  for (let i = 0; i < mine.length; i++) mine[i] = (tiles[i]! & TILE_MINE_SITE) !== 0 ? 1 : 0;
  const wMine = blur(mine, width, height, 1, 1);
  // Cavity: tiles lower than their surroundings get a little darker, crests a little lighter.
  const tileHeight = new Float32Array(width * height);
  for (let z = 0; z < height; z++) {
    for (let x = 0; x < width; x++) {
      const d = hf.data;
      tileHeight[z * width + x] = (d[z * w1 + x]! + d[z * w1 + x + 1]! + d[(z + 1) * w1 + x]! + d[(z + 1) * w1 + x + 1]!) / 4;
    }
  }
  const around = blur(tileHeight, width, height, 3, 1);

  const weightTex = dataTexture(width, height);
  const extraTex = dataTexture(width, height);
  const wd = weightTex.image.data as Uint8Array;
  const ed = extraTex.image.data as Uint8Array;
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < width * height; i++) {
    wd[i * 4] = byte(wForest[i]!);
    wd[i * 4 + 1] = byte(wHills[i]!);
    wd[i * 4 + 2] = byte(wMount[i]!);
    wd[i * 4 + 3] = byte(wLake[i]!);
    ed[i * 4] = byte(wMine[i]!);
    ed[i * 4 + 1] = byte(0.5 + (tileHeight[i]! - around[i]!) * 0.45);
    ed[i * 4 + 2] = byte(lakeMask[i]!);
    ed[i * 4 + 3] = byte(cragW[i]!);
  }
  // Territory: membership per side, sides 0-3 in one texture, side 4 in the other.
  const territoryA = dataTexture(width, height);
  const territoryB = dataTexture(width, height);
  const fogTex = dataTexture(width, height);

  const size = vec2(width, height);
  const xz = positionWorld.xz;
  const mapUv = xz.div(size);

  // Fog: unexplored is black so it leaks no terrain; explored but unseen is dimmed and greyed.
  // The texture is blurred on upload; the threshold keeps a tile next to unexplored land black.
  const fogTexel = texture(fogTex, mapUv);
  const explored = smoothstep(0.3, 0.7, fogTexel.r);
  const visible = smoothstep(0.3, 0.7, fogTexel.g);
  const fogShade = (c: Node<'vec3'>): Node<'vec3'> => {
    const grey = dot(c, vec3(0.3, 0.59, 0.11));
    const dimmed = mix(vec3(grey, grey, grey), c, 0.4).mul(0.42);
    return mix(dimmed, c, visible).mul(explored);
  };
  const fogFactor = mix(float(0.42), float(1), visible).mul(explored);

  /* Ground colour. Noise comes from one tiling texture read at several scales (cheap on weak GPUs). */
  const noiseTex = noiseTexture(seed);
  const noise = (scale: number, channel: 'r' | 'g' | 'b' | 'a', offset = 0): Node<'float'> => texture(noiseTex, xz.div(scale).add(offset))[channel].mul(2).sub(1);
  const nLow = noise(176, 'r');
  const nMid = noise(64, 'g');
  const nHi = noise(22, 'b');
  const warp = vec2(noise(48, 'a'), noise(48, 'a', 0.5)).mul(0.9);
  const wt = texture(weightTex, xz.add(warp).div(size));
  const ex = texture(extraTex, mapUv);
  const slope = float(1).sub(normalWorld.y);

  let ground = mix(color(0x5f8f3e), color(0x86a84f), smoothstep(-0.45, 0.45, nLow));
  ground = mix(ground, color(0xa3a05a), smoothstep(0.2, 0.6, nMid).mul(0.3));
  ground = mix(ground, color(0x46622e), smoothstep(0.25, 0.65, wt.r));
  ground = mix(ground, mix(color(0x7d8648), color(0xa08d5c), smoothstep(-0.35, 0.4, nMid)), smoothstep(0.3, 0.7, wt.g));
  const rock = mix(color(0x5c5751), color(0x8b847a), smoothstep(-0.3, 0.45, nMid.add(nHi.mul(0.35))));
  ground = mix(ground, rock, max(smoothstep(0.3, 0.62, wt.b), smoothstep(0.16, 0.34, slope)));
  const snow = smoothstep(4.3, 5.1, positionWorld.y.add(nMid.mul(0.7))).mul(float(1).sub(smoothstep(0.3, 0.5, slope)));
  ground = mix(ground, color(0xe9eef2), snow);
  ground = mix(ground, color(0xc8b585), smoothstep(0.12, 0.42, wt.a));
  ground = mix(ground, color(0x6c6648), smoothstep(0.6, 0.92, wt.a));
  // Rock faces behind mine sites: grey-brown stone in bands by height, dark cracks, gold veins.
  const crag = smoothstep(0.06, 0.4, ex.a);
  const strata = texture(noiseTex, vec2(xz.x.add(xz.y).div(9), positionWorld.y.mul(0.32))).b;
  let face = mix(color(0x8a857e), color(0x8f8170), smoothstep(0.4, 0.75, strata).mul(0.6));
  face = mix(face, color(0x55514c), smoothstep(0.55, 0.85, nHi).mul(0.4));
  // Lichen and grass hold on where the face is not steep.
  face = mix(face, color(0x76804f), float(1).sub(smoothstep(0.08, 0.25, slope)).mul(0.4));
  ground = mix(ground, face, crag);
  const vein = smoothstep(0.82, 0.94, texture(noiseTex, xz.div(5)).a).mul(crag).mul(smoothstep(0.12, 0.3, slope));
  ground = mix(ground, color(0xb8913e), vein.mul(0.55));
  ground = mix(ground, color(0xc9a23c), smoothstep(0.2, 0.6, ex.r.add(nHi.mul(0.18))).mul(0.55));
  ground = ground.mul(nHi.mul(0.07).add(1)).mul(mix(float(0.84), float(1.1), ex.g));

  // Territory: a light fill and a soft line just inside each border.
  const tA = texture(territoryA, mapUv);
  const tB = texture(territoryB, mapUv);
  const members = [tA.r, tA.g, tA.b, tA.a, tB.r];
  members.forEach((m, s) => {
    const team = color(TEAM_COLORS[s % TEAM_COLORS.length]!);
    const inside = smoothstep(0.42, 0.5, m);
    const line = inside.mul(float(1).sub(smoothstep(0.58, 0.74, m)));
    ground = mix(ground, mix(team, color(0xffffff), 0.12), inside.mul(0.07).add(line.mul(0.7)));
  });

  const groundMat = new MeshLambertNodeMaterial();
  groundMat.colorNode = fogShade(ground);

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

  /* Water: quads over the lakes only, so dry land pays nothing for it. It ripples on the view's animation clock, which stops while the game is paused. */
  const waterTime = uniform(0);
  const waterGeo = lakeQuads(lakeMask, width, height);
  if (waterGeo) {
    const lake = ex.b;
    const drift = waterTime.mul(0.012);
    const ripple = texture(noiseTex, xz.div(9).add(vec2(drift, drift.mul(0.6)))).g.add(texture(noiseTex, xz.div(13).sub(vec2(drift.mul(0.7), drift))).b).sub(1).mul(1.6);
    const depth = smoothstep(0.55, 0.95, wt.a);
    const foam = float(1).sub(smoothstep(0.5, 0.66, lake)).mul(ripple.mul(0.3).add(0.45));
    const water = mix(mix(color(0x3f93ad), color(0x1d4a72), depth).add(ripple.mul(0.04)), color(0xf2f6f5), foam);
    const waterMat = new MeshPhongNodeMaterial({ transparent: true, depthWrite: false, shininess: 90, specular: 0x9fb4c4 });
    waterMat.colorNode = fogShade(water);
    waterMat.opacityNode = smoothstep(0.44, 0.52, lake).mul(mix(float(0.72), float(0.92), depth));
    const surface = new Mesh(waterGeo, waterMat);
    surface.renderOrder = 1;
    group.add(surface);
  }

  /* Scenery. */
  // Trees do not grow on the rock faces.
  const seeds = [...scatter(tiles, width, height, seed).filter((sd) => !sd.tree || cragW[sd.tile]! < 0.45), ...scatterCrags(crags, width, height, seed)];
  const treeGeos = TREES.map((id) => models?.get(id)?.body ?? null);
  const rockGeos = ROCKS.map((id) => models?.get(id)?.body ?? null);
  const fallbackTree = new ConeGeometry(0.38, 1.3, 6).translate(0, 0.65, 0);
  const fallbackRock = new DodecahedronGeometry(0.4, 0).scale(1, 0.6, 1).translate(0, 0.15, 0);
  const sceneryMat = new MeshLambertNodeMaterial({ flatShading: true, vertexColors: true });
  sceneryMat.colorNode = vec3(fogFactor, fogFactor, fogFactor);
  const farMat = new MeshLambertNodeMaterial({ flatShading: true });
  farMat.colorNode = vec3(fogFactor, fogFactor, fogFactor);
  const farGeo = new ConeGeometry(0.42, 1.45, 5).translate(0, 0.72, 0);
  const crowns = treeGeos.map((g) => crownColour(g));

  const props = new Map<number, Prop[]>();
  const sceneryChunks: SceneryChunk[] = [];
  const matrix = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const p = new Vector3();
  const s = new Vector3();
  const place = (mesh: InstancedMesh, index: number, x: number, z: number, scale: number, turn: number, sink: number): void => {
    q.setFromAxisAngle(up, turn);
    p.set(x, hf.sample(x, z) - sink, z);
    s.setScalar(scale);
    mesh.setMatrixAt(index, matrix.compose(p, q, s));
  };
  const byChunk = new Map<number, Seed[]>();
  for (const sd of seeds) {
    const key = Math.floor(sd.z / CHUNK_TILES) * chunksX + Math.floor(sd.x / CHUNK_TILES);
    let list = byChunk.get(key);
    if (!list) byChunk.set(key, (list = []));
    list.push(sd);
  }
  const tint = new Color();
  for (const [key, list] of byChunk) {
    const near: InstancedMesh[] = [];
    const treeCount = list.filter((sd) => sd.tree).length;
    const far = treeCount > 0 ? new InstancedMesh(farGeo, farMat, treeCount) : null;
    let farNext = 0;
    const kinds = [...TREES.map((_, m) => ({ tree: true, m })), ...ROCKS.map((_, m) => ({ tree: false, m }))];
    for (const { tree, m } of kinds) {
      const mine = list.filter((sd) => sd.tree === tree && sd.model === m);
      if (mine.length === 0) continue;
      const geo = (tree ? treeGeos[m] : rockGeos[m]) ?? (tree ? fallbackTree : fallbackRock);
      const mesh = new InstancedMesh(geo, sceneryMat, mine.length);
      mine.forEach((sd, index) => {
        const sink = tree ? 0.08 : (sd.sinkFactor ?? 0.12) * sd.scale;
        place(mesh, index, sd.x, sd.z, sd.scale, sd.turn, sink);
        mesh.setColorAt(index, tmpColor(sd.tint, tint));
        let farIndex = -1;
        if (tree && far) {
          farIndex = farNext++;
          place(far, farIndex, sd.x, sd.z, sd.scale, sd.turn, sink);
          // Far trees take the average crown colour of their model, with the same tint.
          const leaf = crowns[m]!;
          far.setColorAt(farIndex, tmpColor([leaf[0] * sd.tint[0], leaf[1] * sd.tint[1], leaf[2] * sd.tint[2]], tint));
        }
        let list2 = props.get(sd.tile);
        if (!list2) props.set(sd.tile, (list2 = []));
        list2.push({ mesh, index, far, farIndex, x: sd.x, z: sd.z, scale: sd.scale, turn: sd.turn, sink });
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      near.push(mesh);
      group.add(mesh);
    }
    if (far) {
      far.instanceMatrix.needsUpdate = true;
      if (far.instanceColor) far.instanceColor.needsUpdate = true;
      far.visible = false;
      group.add(far);
    }
    sceneryChunks.push({ cx: (key % chunksX) * CHUNK_TILES + CHUNK_TILES / 2, cz: Math.floor(key / chunksX) * CHUNK_TILES + CHUNK_TILES / 2, near, far });
  }

  /* Levelling under buildings. */
  const locked = new Uint8Array(w1 * (height + 1));
  const levelled = new Set<string>();
  const nrm = new Vector3();
  const refresh = (x0: number, z0: number, x1: number, z1: number): void => {
    const n = CHUNK_TILES + 1;
    for (let cz = Math.floor(Math.max(0, z0 - 1) / CHUNK_TILES); cz <= Math.min(height / CHUNK_TILES - 1, Math.floor((z1 + 1) / CHUNK_TILES)); cz++) {
      for (let cx = Math.floor(Math.max(0, x0 - 1) / CHUNK_TILES); cx <= Math.min(chunksX - 1, Math.floor((x1 + 1) / CHUNK_TILES)); cx++) {
        const ch = chunks[cz * chunksX + cx]!;
        const pa = ch.position.array as Float32Array;
        const na = ch.normal.array as Float32Array;
        for (let j = 0; j < n; j++) {
          const z = cz * CHUNK_TILES + j;
          if (z < z0 - 1 || z > z1 + 1) continue;
          for (let i = 0; i < n; i++) {
            const x = cx * CHUNK_TILES + i;
            if (x < x0 - 1 || x > x1 + 1) continue;
            const k = (j * n + i) * 3;
            pa[k + 1] = hf.data[z * w1 + x]!;
            hf.normalAt(x, z, nrm);
            na[k] = nrm.x;
            na[k + 1] = nrm.y;
            na[k + 2] = nrm.z;
          }
        }
        ch.position.needsUpdate = true;
        ch.normal.needsUpdate = true;
      }
    }
    // Re-seat scenery on the new ground, and clear it from under the building.
    const touched = new Set<InstancedMesh>();
    for (let tz = Math.max(0, Math.floor(z0) - 1); tz < Math.min(height, Math.ceil(z1) + 1); tz++) {
      for (let tx = Math.max(0, Math.floor(x0) - 1); tx < Math.min(width, Math.ceil(x1) + 1); tx++) {
        for (const pr of props.get(tz * width + tx) ?? []) {
          const covered = isLocked(pr.x, pr.z);
          place(pr.mesh, pr.index, pr.x, pr.z, covered ? 0 : pr.scale, pr.turn, pr.sink);
          touched.add(pr.mesh);
          if (pr.far) {
            place(pr.far, pr.farIndex, pr.x, pr.z, covered ? 0 : pr.scale, pr.turn, pr.sink);
            touched.add(pr.far);
          }
        }
      }
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
  };
  /** Whether a point lies in a levelled building footprint (with a small margin). */
  const isLocked = (x: number, z: number): boolean => {
    const fx = Math.floor(x);
    const fz = Math.floor(z);
    if (fx < 0 || fz < 0 || fx >= width || fz >= height) return false;
    // A tile is covered when all four of its corners are locked.
    const c = (cx: number, cz: number): boolean => locked[cz * w1 + cx] === 1;
    return c(fx, fz) && c(fx + 1, fz) && c(fx, fz + 1) && c(fx + 1, fz + 1);
  };

  const fogData = fogTex.image.data as Uint8Array;
  const fogExplored = new Float32Array(width * height);
  const fogVisible = new Float32Array(width * height);
  const fogScratch = new Float32Array(width * height);
  const terrA = territoryA.image.data as Uint8Array;
  const terrB = territoryB.image.data as Uint8Array;
  const camPos = new Vector3();
  let lodDistance = LOD_DISTANCE;
  let running = 0;
  let slowFor = 0;
  return {
    group,
    heightfield: hf,
    setTerritory(owners) {
      for (let i = 0; i < width * height; i++) {
        const o = owners[i]!;
        const side = o === 255 ? -1 : o % TEAM_COLORS.length;
        const k = i * 4;
        terrA[k] = side === 0 ? 255 : 0;
        terrA[k + 1] = side === 1 ? 255 : 0;
        terrA[k + 2] = side === 2 ? 255 : 0;
        terrA[k + 3] = side === 3 ? 255 : 0;
        terrB[k] = side === 4 ? 255 : 0;
      }
      territoryA.needsUpdate = true;
      territoryB.needsUpdate = true;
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
    },
    flatten(x, z, half) {
      const key = `${x},${z},${half}`;
      if (levelled.has(key)) return;
      levelled.add(key);
      const ix0 = Math.max(0, Math.round(x - half));
      const ix1 = Math.min(width, Math.round(x + half));
      const iz0 = Math.max(0, Math.round(z - half));
      const iz1 = Math.min(height, Math.round(z + half));
      let sum = 0;
      let n = 0;
      for (let cz = iz0; cz <= iz1; cz++) for (let cx = ix0; cx <= ix1; cx++) { sum += hf.data[cz * w1 + cx]!; n++; }
      const target = sum / n;
      const reach = Math.ceil(PAD_FALLOFF);
      const x0 = Math.max(0, ix0 - reach);
      const x1 = Math.min(width, ix1 + reach);
      const z0 = Math.max(0, iz0 - reach);
      const z1 = Math.min(height, iz1 + reach);
      for (let cz = z0; cz <= z1; cz++) {
        for (let cx = x0; cx <= x1; cx++) {
          const i = cz * w1 + cx;
          const dx = Math.max(ix0 - cx, 0, cx - ix1);
          const dz = Math.max(iz0 - cz, 0, cz - iz1);
          if (dx === 0 && dz === 0) {
            hf.data[i] = target;
            locked[i] = 1;
            continue;
          }
          if (locked[i] === 1 || hf.lakeBed[i] === 1) continue;
          const t = smooth(0, PAD_FALLOFF, Math.sqrt(dx * dx + dz * dz));
          hf.data[i] = target + (hf.data[i]! - target) * t;
        }
      }
      refresh(x0, z0, x1, z1);
    },
    update(camera, dt, time) {
      waterTime.value = time;
      // Adaptive detail: after a warm-up, sustained slow frames shorten the detailed-scenery distance step by step.
      running += dt;
      if (running > ADAPT_WARMUP_S) {
        slowFor = dt > ADAPT_SLOW_FRAME_S ? slowFor + dt : Math.max(0, slowFor - dt * 0.5);
        if (slowFor > ADAPT_HOLD_S && lodDistance > 0) {
          lodDistance = lodDistance > LOD_STEP * 2 ? lodDistance - LOD_STEP : 0;
          slowFor = 0;
        }
      }
      camera.getWorldPosition(camPos);
      for (const ch of sceneryChunks) {
        const dx = camPos.x - ch.cx;
        const dz = camPos.z - ch.cz;
        const close = Math.sqrt(dx * dx + dz * dz + camPos.y * camPos.y) < lodDistance;
        for (const m of ch.near) m.visible = close;
        if (ch.far) ch.far.visible = !close;
      }
    },
  };
}

/** Mean vertex colour of the upper part of a tree model (its crown); a plain green without a model. */
function crownColour(g: BufferGeometry | null): [number, number, number] {
  const pos = g?.getAttribute('position');
  const col = g?.getAttribute('color');
  if (!g || !pos || !col) return [0.12, 0.3, 0.1];
  let top = 0;
  for (let v = 0; v < pos.count; v++) top = Math.max(top, pos.getY(v));
  let r = 0;
  let gr = 0;
  let b = 0;
  let n = 0;
  for (let v = 0; v < pos.count; v++) {
    if (pos.getY(v) < top * 0.4) continue;
    r += col.getX(v);
    gr += col.getY(v);
    b += col.getZ(v);
    n++;
  }
  return n === 0 ? [0.12, 0.3, 0.1] : [r / n, gr / n, b / n];
}

/** Tints are linear multipliers on the model's own colours, so they bypass colour management. */
function tmpColor(rgb: readonly [number, number, number], out: Color): Color {
  out.r = rgb[0];
  out.g = rgb[1];
  out.b = rgb[2];
  return out;
}
