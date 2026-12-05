/**
 * Forests (terrain look plan, phase 5). Cosmetic only.
 *
 * - Density follows depth into the wood: one tree at the edge, two or three
 *   inside, with the odd small clearing deep in.
 * - Bushes and young trees along the edges (inside and just outside), fallen
 *   logs and stumps on the floor.
 * - Pines and broadleaf trees grow in clusters, inside regions that lean one
 *   way; crowns rise toward the middle of a wood.
 * - Far away, a wood is one faceted canopy mesh instead of thousands of trees.
 */
import { TILE, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three/webgpu';
import { blur, fbm, hash2, smoothstep } from './noise.js';
import type { MassGrid, MassSpec } from './rocks.js';

export const TREES = ['nature:tree-round', 'nature:tree-tall', 'nature:tree-crooked', 'nature:pine', 'nature:pine-small'] as const;
/** Models before this index are broadleaf trees; from it on, pines. */
export const PINES = 3;
export const BUSHES = 3;

/** Cells per tile edge of the far canopy. */
const CANOPY_RES = 3;

export type ForestKind = 'tree' | 'bush' | 'log' | 'stump';

export interface ForestSeed {
  readonly kind: ForestKind;
  readonly model: number;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly turn: number;
  readonly tint: readonly [number, number, number];
  readonly tile: number;
  readonly sink: number;
}

const typeOf = (b: number): number => b & TILE_TYPE_MASK;

/**
 * Depth of each forest tile into its wood: 1 on the edge (a non-forest tile
 * among its eight neighbours or the map edge), 2 next in, and so on; 0 off forest.
 */
export function forestDepth(tiles: Uint8Array, width: number, height: number): Uint8Array {
  const depth = new Uint8Array(width * height);
  const queue: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    if (typeOf(tiles[i]!) !== TILE.forest) continue;
    const x = i % width;
    const z = Math.floor(i / width);
    let edge = x === 0 || z === 0 || x === width - 1 || z === height - 1;
    for (let dz = -1; dz <= 1 && !edge; dz++) for (let dx = -1; dx <= 1; dx++) if (typeOf(tiles[(z + dz) * width + x + dx]!) !== TILE.forest) edge = true;
    if (edge) {
      depth[i] = 1;
      queue.push(i);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % width;
    const z = Math.floor(i / width);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= width || nz >= height) continue;
      const n = nz * width + nx;
      if (typeOf(tiles[n]!) !== TILE.forest || depth[n] !== 0) continue;
      depth[n] = Math.min(255, depth[i]! + 1);
      queue.push(n);
    }
  }
  return depth;
}

/** Share of pines at a point: regions lean one way, and species gather in clusters inside them. */
export function pineShare(x: number, z: number, seed: number): number {
  const region = fbm(x / 22, z / 22, seed + 41, 2);
  const cluster = fbm(x / 6, z / 6, seed + 43, 2);
  return smoothstep(-0.35, 0.35, region * 0.7 + cluster * 0.8);
}

/** Whether a deep forest tile is a small clearing. */
export function isClearing(tx: number, tz: number, depth: number, seed: number): boolean {
  return depth >= 3 && fbm(tx / 4.5, tz / 4.5, seed + 47, 2) > 0.42;
}

/** Crown height factor: taller toward the middle of a wood, rolling a little. */
const crownHeight = (tx: number, tz: number, depth: number, seed: number): number => 0.85 + 0.25 * smoothstep(1, 4, depth) + 0.12 * fbm(tx / 5, tz / 5, seed + 45, 2);

/** Leaf tints: the kit's leaves are blue-green, so they are pulled toward warm greens, with a few yellower crowns. */
const leafTint = (pine: boolean, shade: number, warm: number): [number, number, number] =>
  pine ? [shade * (0.72 + warm * 0.12), shade * 0.88, shade * 0.52] : [shade * (0.85 + warm * (warm > 0.85 ? 0.6 : 0.2)), shade * 0.98, shade * 0.5];

/** Trees, bushes, logs and stumps for every forest tile (and bushes on open land along the edge). */
export function scatterForest(tiles: Uint8Array, width: number, height: number, seed: number, skip: (tile: number) => boolean = () => false): ForestSeed[] {
  const depth = forestDepth(tiles, width, height);
  const out: ForestSeed[] = [];
  for (let i = 0; i < width * height; i++) {
    if (skip(i)) continue;
    const b = tiles[i]!;
    const tx = i % width;
    const tz = Math.floor(i / width);
    const r = (k: number): number => hash2(i, k, seed);
    const d = depth[i]!;
    if (d === 0) {
      // Bushes on open land at the edge of a wood.
      if (typeOf(b) !== TILE.open || (b & TILE_MINE_SITE) !== 0) continue;
      let wood = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx;
          const nz = tz + dz;
          if (nx >= 0 && nz >= 0 && nx < width && nz < height && depth[nz * width + nx] === 1) wood++;
        }
      }
      if (wood === 0 || r(70) > 0.3) continue;
      out.push(bush(i, tx + 0.2 + r(71) * 0.6, tz + 0.2 + r(72) * 0.6, 0.45 + r(73) * 0.35, r));
      continue;
    }
    const clearing = isClearing(tx, tz, d, seed);
    // One tree at the edge, more further in, few in a clearing.
    const count = clearing ? (r(9) < 0.2 ? 1 : 0) : d === 1 ? (r(9) < 0.75 ? 1 : 2) : d === 2 ? (r(9) < 0.5 ? 2 : 1) : r(9) < 0.2 ? 3 : 2;
    const tall = crownHeight(tx, tz, d, seed);
    // Anywhere in the tile, but not too close to a tree already placed in it (a few tries), so no rows or lanes show.
    const placed: [number, number][] = [];
    for (let t = 0; t < count; t++) {
      let x = 0;
      let z = 0;
      for (let attempt = 0; attempt < 5; attempt++) {
        x = tx + 0.06 + r(1 + t * 3 + attempt * 101) * 0.88;
        z = tz + 0.06 + r(2 + t * 3 + attempt * 101) * 0.88;
        if (placed.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 > 0.4 * 0.4)) break;
      }
      placed.push([x, z]);
      const pine = r(20 + t) < pineShare(x, z, seed);
      const model = pine ? PINES + Math.floor(r(30 + t) * 2) : Math.floor(r(30 + t) * PINES);
      // Young trees along the edge.
      const young = d === 1 && r(25 + t) < 0.3;
      const scale = young ? 0.45 + r(3 + t * 3) * 0.15 : tall * (0.78 + r(3 + t * 3) * 0.4);
      out.push({ kind: 'tree', model, x, z, scale, turn: r(50 + t) * Math.PI * 2, tint: leafTint(pine, 0.8 + r(40 + t) * 0.32, r(60 + t)), tile: i, sink: 0.08 });
    }
    // Undergrowth at the edge, and a few in clearings.
    if ((d === 1 && r(11) < 0.55) || (clearing && r(11) < 0.5)) {
      const n = 1 + Math.floor(r(12) * 2);
      for (let k = 0; k < n; k++) out.push(bush(i, tx + 0.15 + r(13 + k) * 0.7, tz + 0.15 + r(15 + k) * 0.7, 0.4 + r(17 + k) * 0.35, r));
    }
    // The forest floor: a fallen log now and then, and stumps.
    if (d >= 2 && r(80) < (clearing ? 0.35 : 0.05)) {
      out.push({ kind: 'log', model: 0, x: tx + 0.3 + r(81) * 0.4, z: tz + 0.3 + r(82) * 0.4, scale: 0.7 + r(83) * 0.5, turn: r(84) * Math.PI * 2, tint: [0.85 + r(85) * 0.25, 0.85 + r(85) * 0.2, 0.85 + r(85) * 0.15], tile: i, sink: 0.04 });
    }
    if (d >= 1 && r(90) < (clearing ? 0.4 : 0.04)) {
      out.push({ kind: 'stump', model: 0, x: tx + 0.2 + r(91) * 0.6, z: tz + 0.2 + r(92) * 0.6, scale: 0.8 + r(93) * 0.5, turn: r(94) * Math.PI * 2, tint: [1, 1, 1], tile: i, sink: 0.02 });
    }
  }
  return out;
}

function bush(tile: number, x: number, z: number, scale: number, r: (k: number) => number): ForestSeed {
  const shade = 0.85 + r(120) * 0.25;
  return { kind: 'bush', model: Math.floor(r(121) * BUSHES), x, z, scale, turn: r(122) * Math.PI * 2, tint: [shade * (0.9 + r(123) * 0.2), shade, shade * 0.85], tile, sink: 0.05 };
}

/* ------------------------------------------------------------------ shapes */

/** Flat-shaded, non-indexed geometry with per-face colours. */
function faceted(pos: number[], colourOf: (ny: number, face: number, cy: number) => Color): BufferGeometry {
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
    const c = colourOf(n.y, f, (positions[t + 1]! + positions[t + 4]! + positions[t + 7]!) / 3);
    for (let v = 0; v < 9; v += 3) {
      normals.set([n.x, n.y, n.z], t + v);
      colours.set([c.r, c.g, c.b], t + v);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(positions, 3));
  g.setAttribute('normal', new BufferAttribute(normals, 3));
  g.setAttribute('color', new BufferAttribute(colours, 3));
  g.computeBoundingSphere();
  return g;
}

/** Points of a ring of `n` around the y axis at height y, radius r, wobbled per point. */
const ring = (n: number, y: number, r: number, wobble: (k: number) => number): number[][] =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const rr = r * wobble(k);
    return [Math.cos(a) * rr, y, Math.sin(a) * rr];
  });

const LEAF_DARK = new Color(0x3f6b2a);
const LEAF_LIGHT = new Color(0x6f9a3c);

/** A bush about 0.6 wide and 0.4 tall: a lumpy low dome of leaves. */
export function bushGeometry(variant: number, seed: number): BufferGeometry {
  const w = (k: number): number => 0.8 + hash2(variant, k, seed + 601) * 0.4;
  const base = ring(7, 0, 0.26, (k) => w(k));
  const mid = ring(7, 0.2, 0.3, (k) => w(k + 10)).map(([x, y, z], k) => [x!, y! + hash2(variant, k + 30, seed) * 0.08, z!]);
  const top = [0, 0.36 + hash2(variant, 50, seed) * 0.08, 0];
  const pos: number[] = [];
  for (let k = 0; k < 7; k++) {
    const k2 = (k + 1) % 7;
    pos.push(...base[k]!, ...mid[k]!, ...base[k2]!, ...base[k2]!, ...mid[k]!, ...mid[k2]!);
    pos.push(...mid[k]!, ...top, ...mid[k2]!);
  }
  return faceted(pos, (ny, f) => LEAF_DARK.clone().lerp(LEAF_LIGHT, 0.3 + Math.max(0, ny) * 0.5 + hash2(variant, f, seed + 7) * 0.2));
}

const BARK = new Color(0x6b4a2e);
const WOOD = new Color(0xc49a62);

/** A fallen log about one unit long, lying along x, with pale cut ends. */
export function logGeometry(): BufferGeometry {
  const n = 6;
  const r = 0.07;
  const pos: number[] = [];
  const at = (k: number, x: number): number[] => {
    const a = (k / n) * Math.PI * 2;
    return [x, r + Math.sin(a) * r, Math.cos(a) * r];
  };
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    // Wound so the faces look outward.
    pos.push(...at(k, -0.5), ...at(k, 0.5), ...at(k2, -0.5), ...at(k2, -0.5), ...at(k, 0.5), ...at(k2, 0.5));
  }
  const sides = pos.length;
  for (const x of [-0.5, 0.5]) {
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      if (x < 0) pos.push(x, r, 0, ...at(k, x), ...at(k2, x));
      else pos.push(x, r, 0, ...at(k2, x), ...at(k, x));
    }
  }
  return faceted(pos, (_ny, f) => (f * 9 >= sides ? WOOD : BARK).clone());
}

/** A stump about 0.2 wide and 0.15 tall, pale on top. */
export function stumpGeometry(): BufferGeometry {
  const n = 7;
  const low = ring(n, 0, 0.11, () => 1);
  const high = ring(n, 0.15, 0.09, (k) => 0.9 + (k % 2) * 0.15);
  const pos: number[] = [];
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    pos.push(...low[k]!, ...high[k]!, ...low[k2]!, ...low[k2]!, ...high[k]!, ...high[k2]!);
    pos.push(0, 0.16, 0, ...high[k2]!, ...high[k]!);
  }
  return faceted(pos, (ny) => (ny > 0.8 ? WOOD : BARK).clone());
}

/* ------------------------------------------------------------------ far canopy */

/** Canopy cells: forest tiles (minus `skip`ped ones), at CANOPY_RES cells per tile, with a rounded outline. */
export function canopyGrid(tiles: Uint8Array, width: number, height: number, skip: (tile: number) => boolean = () => false): MassGrid {
  const res = CANOPY_RES;
  const cw = width * res;
  const ch = height * res;
  const wood = (t: number): boolean => typeOf(tiles[t]!) === TILE.forest && !skip(t);
  const raw = new Float32Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) raw[j * cw + i] = wood(Math.floor(j / res) * width + Math.floor(i / res)) ? 1 : 0;
  // Rounded off like the mountains: a lower bar inside woods than outside.
  const field = blur(raw, cw, ch, 2, 2);
  const inside = new Uint8Array(cw * ch);
  const woodAt = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < width && z < height && wood(z * width + x);
  for (let j = 0; j < ch; j++) {
    for (let i = 0; i < cw; i++) {
      const tx = Math.floor(i / res);
      const tz = Math.floor(j / res);
      const v = field[j * cw + i]! + fbm((i + 0.5) / res / 1.3, (j + 0.5) / res / 1.3, 19, 2) * 0.1;
      let on: boolean;
      if (woodAt(tx, tz)) {
        // A lone wood tile, or one at the tip of a strip, keeps its canopy.
        const neighbours = +woodAt(tx + 1, tz) + +woodAt(tx - 1, tz) + +woodAt(tx, tz + 1) + +woodAt(tx, tz - 1);
        on = neighbours <= 1 || v > 0.42;
      } else on = v > 0.62 && typeOf(tiles[tz * width + tx]!) === TILE.open;
      if (on) inside[j * cw + i] = 1;
    }
  }
  return { res, cw, ch, inside };
}

const PINE_CANOPY = new Color(0x2f5e2c);
const BROAD_CANOPY = new Color(0x4b7a2f);

/** Canopy face colours: pine stands darker and bluer, broadleaf lighter; faces turned up catch the light. */
export function canopyColour(seed: number): MassSpec['colour'] {
  return (cx, _cy, cz, _nx, ny, _nz, out) => {
    out.copy(BROAD_CANOPY).lerp(PINE_CANOPY, pineShare(cx, cz, seed));
    out.multiplyScalar(0.85 + Math.max(0, ny) * 0.15 + hash2(Math.round(cx * 997), Math.round(cz * 991), seed + 3) * 0.12);
  };
}

/** Canopy height above the ground at a point: rising from the edge, taller inside, lumpy like crowns. */
export function canopyHeight(depthTiles: number, x: number, z: number, seed: number): number {
  const lumps = 0.75 + 0.5 * hash2(Math.floor(x * 1.6), Math.floor(z * 1.6), seed + 49);
  return smoothstep(0, 1.2, depthTiles) * (1.05 + 0.35 * smoothstep(1, 4, depthTiles)) * lumps;
}
