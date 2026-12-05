/**
 * Ground cover near the camera (terrain look plan, phase 4): grass tufts,
 * flowers and pebbles. Cosmetic only, on Medium and High.
 *
 * Every tile has a fixed, seeded set of small plants and stones; only the
 * tiles within COVER_RADIUS of the point the camera looks at are drawn, and
 * they shrink away toward the edge of that circle. The set is refilled when
 * the view moves a couple of tiles, or when the ground changes under it.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedMesh, type Material, Matrix4, MeshLambertNodeMaterial, type Node, Quaternion, Vector3,
} from 'three/webgpu';
import { float, mix, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import { hash2 } from './noise.js';

/** Tiles from the view's centre that carry ground cover. */
export const COVER_RADIUS = 20;
/** Ground cover shows only while the camera is lower than this (closer zooms). */
export const COVER_MAX_HEIGHT = 62;
/** Refill when the view's centre has moved this many tiles. */
const REFILL_STEP = 2;

export type CoverKind = 'tuft' | 'flower' | 'pebble';

export interface CoverItem {
  readonly kind: CoverKind;
  /** Variant of the kind (flower colour, pebble shape). */
  readonly variant: number;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
  /** Dry (1) or lush (0) for tufts. */
  readonly dry: number;
}

/** What a tile allows: nothing, or cover on grass of some dryness. */
export interface TileCover {
  /** 0 bare (no cover), up to 1 full cover. */
  readonly density: number;
  /** 0 lush to 1 dry. */
  readonly dry: number;
}

export const FLOWER_KINDS = 3;

/**
 * The cover on one tile: a few tufts, now and then a small patch of flowers
 * of one colour, now and then a pebble or two. Deterministic per tile and seed.
 * `ok(x, z)` drops single items that would land on a path, a building or water.
 */
export function tileCover(tx: number, tz: number, seed: number, cover: TileCover, ok: (x: number, z: number) => boolean, pebbleKinds: number): CoverItem[] {
  if (cover.density <= 0) return [];
  const r = (k: number): number => hash2(tx * 7 + 3, tz * 7 + 1, seed + 911 + k * 131);
  const out: CoverItem[] = [];
  const add = (kind: CoverKind, variant: number, x: number, z: number, scale: number, k: number): void => {
    if (!ok(x, z)) return;
    out.push({ kind, variant, x, z, scale, turn: r(k) * Math.PI * 2, dry: cover.dry });
  };
  // Tufts gather in a few small clumps, with open grass between, rather than speckling every tile.
  if (r(0) < 0.11 * cover.density) {
    const cx = tx + 0.15 + r(8) * 0.7;
    const cz = tz + 0.15 + r(9) * 0.7;
    const tufts = 2 + Math.floor(r(11) * 3);
    for (let k = 0; k < tufts; k++) add('tuft', 0, cx + (r(10 + k) - 0.5) * 0.4, cz + (r(20 + k) - 0.5) * 0.4, 1 + r(30 + k) * 0.6, 40 + k);
  }
  // Flowers grow on lush grass more than on dry.
  if (r(1) < 0.035 * cover.density * (1.2 - cover.dry * 0.6)) {
    const variant = Math.floor(r(2) * FLOWER_KINDS);
    const cx = tx + 0.2 + r(3) * 0.6;
    const cz = tz + 0.2 + r(4) * 0.6;
    const n = 2 + Math.floor(r(5) * 4);
    for (let k = 0; k < n; k++) add('flower', variant, cx + (r(50 + k) - 0.5) * 0.45, cz + (r(60 + k) - 0.5) * 0.45, 1.3 + r(70 + k) * 0.5, 80 + k);
  }
  if (r(6) < 0.02 + cover.dry * 0.03) {
    const n = 1 + Math.floor(r(7) * 2);
    for (let k = 0; k < n; k++) add('pebble', Math.floor(r(90 + k) * pebbleKinds), tx + r(100 + k), tz + r(110 + k), 0.05 + r(120 + k) * 0.06, 130 + k);
  }
  return out;
}

/** Flat-shaded, non-indexed geometry with per-vertex colours. */
function geometry(pos: number[], col: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const BLADE_BASE = new Color(0x6a9440);
const BLADE_TIP = new Color(0x9cbc5c);

/** A tuft: six narrow blades leaning out from a common foot, about a fifth of a tile tall. */
export function tuftGeometry(): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + (b % 2) * 0.4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const hgt = 0.16 + (b % 3) * 0.04;
    const lean = 0.05 + (b % 2) * 0.03;
    const w = 0.022;
    // Base corners across the blade, tip leaning outward.
    pos.push(ca * 0.02 - sa * w, 0, sa * 0.02 + ca * w, ca * 0.02 + sa * w, 0, sa * 0.02 - ca * w, ca * lean, hgt, sa * lean);
    col.push(BLADE_BASE.r, BLADE_BASE.g, BLADE_BASE.b, BLADE_BASE.r, BLADE_BASE.g, BLADE_BASE.b, BLADE_TIP.r, BLADE_TIP.g, BLADE_TIP.b);
  }
  return geometry(pos, col);
}

const PETALS = [new Color(0xf4f1e6), new Color(0xf2c94c), new Color(0xa98bd6)];
const STEM = new Color(0x557f30);
const HEART = new Color(0xe0a82e);

/** A flower: a stem and a five-petal star facing up, petals in one of FLOWER_KINDS colours. */
export function flowerGeometry(variant: number): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const top = 0.15;
  pos.push(-0.008, 0, 0, 0.008, 0, 0, 0, top, 0);
  for (let v = 0; v < 3; v++) col.push(STEM.r, STEM.g, STEM.b);
  const petal = PETALS[variant % PETALS.length]!;
  for (let p = 0; p < 5; p++) {
    const a0 = (p / 5) * Math.PI * 2;
    const a1 = a0 + Math.PI / 5;
    const a2 = a0 + (Math.PI * 2) / 5;
    // Petal tip at a1, inner corners at a0 and a2; wound to face up.
    pos.push(0, top, 0, Math.cos(a2) * 0.018, top, Math.sin(a2) * 0.018, Math.cos(a1) * 0.05, top + 0.004, Math.sin(a1) * 0.05);
    col.push(HEART.r, HEART.g, HEART.b, petal.r, petal.g, petal.b, petal.r, petal.g, petal.b);
  }
  return geometry(pos, col);
}

export interface GroundCover {
  readonly meshes: readonly InstancedMesh[];
  /** Call every frame with the point the camera looks at and the camera's height. */
  update(focusX: number, focusZ: number, cameraHeight: number): void;
  /** The ground or the allowed spots changed: refill on the next update. */
  invalidate(): void;
  setEnabled(on: boolean): void;
}

export interface GroundCoverOptions {
  readonly width: number;
  readonly height: number;
  readonly seed: number;
  /** Cover allowed on a tile. */
  readonly tile: (tx: number, tz: number) => TileCover;
  /** Whether one item may stand at a point (not on a path, a building or water). */
  readonly ok: (x: number, z: number) => boolean;
  /** Ground height. */
  readonly ground: (x: number, z: number) => number;
  /** Fog of war as a brightness factor. */
  readonly fogFactor: Node<'float'>;
  /** Cloud colour over unexplored ground (clouds.ts), 0 elsewhere. */
  readonly veil?: Node<'vec3'>;
  /** Pebble shapes (small boulders). */
  readonly pebbles: readonly BufferGeometry[];
}

const CAPACITY: Readonly<Record<CoverKind, number>> = { tuft: 6000, flower: 900, pebble: 900 };

export function createGroundCover(opts: GroundCoverOptions): GroundCover {
  const { width, height, seed } = opts;
  // Plants darken toward their foot; light passes through blades, so both sides are lit alike.
  const foot = mix(float(0.88), float(1), smoothstep(0, 0.12, positionGeometry.y));
  const plantMat = new MeshLambertNodeMaterial({ vertexColors: true, side: DoubleSide });
  plantMat.colorNode = vec3(opts.fogFactor, opts.fogFactor, opts.fogFactor).mul(foot);
  const stoneMat = new MeshLambertNodeMaterial({ vertexColors: true, flatShading: true });
  stoneMat.colorNode = vec3(opts.fogFactor, opts.fogFactor, opts.fogFactor);
  if (opts.veil) {
    plantMat.emissiveNode = opts.veil;
    stoneMat.emissiveNode = opts.veil;
  }

  const make = (g: BufferGeometry, m: Material, cap: number): InstancedMesh => {
    const mesh = new InstancedMesh(g, m, cap);
    mesh.count = 0;
    mesh.frustumCulled = false;
    // Cover takes the sun's shadow but casts none of its own (far too small to matter, and costly).
    mesh.userData.receiveOnly = true;
    return mesh;
  };
  const tufts = make(tuftGeometry(), plantMat, CAPACITY.tuft);
  const flowers = Array.from({ length: FLOWER_KINDS }, (_, v) => make(flowerGeometry(v), plantMat, Math.ceil(CAPACITY.flower / FLOWER_KINDS)));
  const pebbles = opts.pebbles.map((g) => make(g, stoneMat, Math.ceil(CAPACITY.pebble / opts.pebbles.length)));
  const meshes = [tufts, ...flowers, ...pebbles];

  const cache = new Map<number, CoverItem[]>();
  const itemsOf = (tx: number, tz: number): CoverItem[] => {
    const key = tz * width + tx;
    let list = cache.get(key);
    if (!list) cache.set(key, (list = tileCover(tx, tz, seed, opts.tile(tx, tz), opts.ok, opts.pebbles.length)));
    return list;
  };

  const m = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const p = new Vector3();
  const s = new Vector3();
  const tint = new Color();
  let enabled = true;
  let cx = Number.NaN;
  let cz = Number.NaN;
  const fill = (fx: number, fz: number): void => {
    const counts = new Map<InstancedMesh, number>();
    const put = (mesh: InstancedMesh, it: CoverItem, size: number, colour: Color | null): void => {
      const n = counts.get(mesh) ?? 0;
      if (n >= mesh.instanceMatrix.count) return;
      q.setFromAxisAngle(up, it.turn);
      p.set(it.x, opts.ground(it.x, it.z) - (it.kind === 'pebble' ? size * 0.3 : 0.01), it.z);
      mesh.setMatrixAt(n, m.compose(p, q, s.setScalar(size)));
      if (colour) mesh.setColorAt(n, colour);
      counts.set(mesh, n + 1);
    };
    const r2 = COVER_RADIUS * COVER_RADIUS;
    for (let tz = Math.max(0, Math.floor(fz - COVER_RADIUS)); tz < Math.min(height, Math.ceil(fz + COVER_RADIUS)); tz++) {
      for (let tx = Math.max(0, Math.floor(fx - COVER_RADIUS)); tx < Math.min(width, Math.ceil(fx + COVER_RADIUS)); tx++) {
        const d2 = (tx + 0.5 - fx) ** 2 + (tz + 0.5 - fz) ** 2;
        if (d2 > r2) continue;
        // Shrink away toward the edge of the circle, so there is no hard line.
        const fade = 1 - Math.min(1, Math.max(0, (Math.sqrt(d2) - COVER_RADIUS * 0.6) / (COVER_RADIUS * 0.4)));
        for (const it of itemsOf(tx, tz)) {
          const size = it.scale * fade;
          if (size < 0.02) continue;
          if (it.kind === 'tuft') {
            // Lush tufts are deep green, dry ones straw-coloured.
            tint.setRGB(1 + it.dry * 0.25, 1 - it.dry * 0.05, 1 - it.dry * 0.35);
            put(tufts, it, size, tint);
          } else if (it.kind === 'flower') put(flowers[it.variant]!, it, size, null);
          else put(pebbles[it.variant]!, it, size, null);
        }
      }
    }
    for (const mesh of meshes) {
      mesh.count = counts.get(mesh) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  return {
    meshes,
    update(fx, fz, cameraHeight) {
      const show = enabled && cameraHeight < COVER_MAX_HEIGHT;
      for (const mesh of meshes) mesh.visible = show;
      if (!show) return;
      if (Math.abs(fx - cx) < REFILL_STEP && Math.abs(fz - cz) < REFILL_STEP) return;
      cx = fx;
      cz = fz;
      fill(fx, fz);
    },
    invalidate() {
      cache.clear();
      cx = Number.NaN;
    },
    setEnabled(on) {
      enabled = on;
      if (!on) for (const mesh of meshes) mesh.visible = false;
    },
  };
}
