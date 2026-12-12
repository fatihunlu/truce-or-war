/**
 * The sea's scenery (decision 0069): every Harbor's pier out over the water,
 * and the fish shoals. Cosmetic only; the simulation knows neither shape.
 *
 * A pier runs from the side of the Harbor's footprint with the most water,
 * on posts, with bollards and a lantern at its head. A shoal shows as fish
 * circling under the surface, rings spreading on the water and now and then
 * a fish leaping.
 */
import { BoxGeometry, Color, ConeGeometry, InstancedMesh, MeshBasicNodeMaterial, MeshLambertNodeMaterial, RingGeometry, type Group } from 'three/webgpu';
import { BUILDING_KINDS, TILE, TILE_FISH, TILE_TYPE_MASK } from '@truce-or-war/content';
import { ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, ENT_Y, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, META_FLAG_SHIFT, metaKind } from '@truce-or-war/protocol';
import { noShadow } from './lighting.js';
import { WATER_LEVEL } from './water.js';

const HARBOR = BUILDING_KINDS.findIndex((k) => k.placement?.kind === 'coast');
const MAX_HARBORS = 48;
/** Pier length over the water and its deck height above the water, in tiles. */
const PIER_TILES = 3.2;
const DECK = 0.28;
const PIECES_PER_PIER = 32;
/** How far out from a Harbor's edge the water is looked for (tiles). */
const PIER_REACH = 4;
const PLANK = new Color(0x9a7650);
const PLANK_DARK = new Color(0x6b4d35);
const IRON = new Color(0x2f2b28);
const LAMP = new Color(0xffd76a);

const FISH_PER_SHOAL = 4;
const MAX_SHOALS = 600;

export interface SeaScenery {
  update(ents: Int32Array, count: number, time: number): void;
}

/** One straight run of boxes: [x, y, z, w, h, d, colour]. */
type Piece = readonly [number, number, number, number, number, number, Color];

/**
 * The pier for a Harbor (decision 0069): out from the side and lane (0 +x, 1 +z,
 * 2 -x, 3 -z) where the water starts nearest its edge, over any strip of shore,
 * with its lantern head over the water.
 */
export function pierFor(tiles: Uint8Array, width: number, height: number, cx: number, cz: number, size: number): Piece[] {
  const half = size / 2;
  const x0 = Math.round(cx - half);
  const z0 = Math.round(cz - half);
  const lake = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < width && z < height && (tiles[z * width + x]! & TILE_TYPE_MASK) === TILE.lake;
  // The tile r steps out from the footprint on side `side`, in lane k along that side.
  const tileAt = (side: number, k: number, r: number): [number, number] =>
    side === 0 ? [x0 + size - 1 + r, z0 + k] : side === 1 ? [x0 + k, z0 + size - 1 + r] : side === 2 ? [x0 - r, z0 + k] : [x0 + k, z0 - r];
  // The pier runs where the water starts nearest the edge (land to cross first), then where it is most open.
  let best = { side: 0, k: (size - 1) >> 1, run: PIER_REACH, wet: -1 };
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < size; k++) {
      let run = PIER_REACH;
      for (let r = 1; r <= PIER_REACH; r++) {
        if (lake(...tileAt(side, k, r))) {
          run = r - 1;
          break;
        }
      }
      if (run >= PIER_REACH) continue;
      let wet = 0;
      for (let r = run + 1; r <= run + 4; r++) if (lake(...tileAt(side, k, r))) wet++;
      const centred = Math.abs(2 * k - (size - 1)) < Math.abs(2 * best.k - (size - 1));
      if (run < best.run || (run === best.run && (wet > best.wet || (wet === best.wet && centred)))) best = { side, k, run, wet };
    }
  }
  const { side, k, run } = best;
  const dx = [1, 0, -1, 0][side]!;
  const dz = [0, 1, 0, -1][side]!;
  // Across the pier, the lane's offset from the footprint's middle (sign by side, see at()).
  const lane = k + 0.5 - half;
  const offset = side === 1 || side === 2 ? -lane : lane;
  const length = PIER_TILES + Math.min(run, PIER_REACH - 1);
  // Along the pier (a) and across it (b), from the footprint's edge out.
  const at = (a: number, b: number): [number, number] => [cx + dx * (half + a) - dz * (b + offset), cz + dz * (half + a) + dx * (b + offset)];
  const box = (a: number, b: number, y: number, along: number, h: number, across: number, c: Color): Piece => {
    const [x, z] = at(a, b);
    return dx !== 0 ? [x, y, z, along, h, across, c] : [x, y, z, across, h, along, c];
  };
  const deck = WATER_LEVEL + DECK;
  const out: Piece[] = [box(length / 2 - 0.3, 0, deck, length + 0.6, 0.07, 0.9, PLANK)];
  // Cross planks, posts into the water, bollards, and a lantern at the head.
  for (let a = 0; a <= length; a += 0.8) {
    out.push(box(a, 0, deck + 0.07, 0.06, 0.015, 0.92, PLANK_DARK));
    for (const b of [-0.42, 0.42]) out.push(box(a, b, WATER_LEVEL - 0.4, 0.09, DECK + 0.45, 0.09, PLANK_DARK));
  }
  for (const b of [-0.38, 0.38]) out.push(box(length - 0.15, b, deck + 0.07, 0.1, 0.12, 0.1, IRON));
  out.push(box(length + 0.1, 0.36, deck + 0.07, 0.05, 0.55, 0.05, PLANK_DARK));
  out.push(box(length + 0.1, 0.36, deck + 0.6, 0.11, 0.11, 0.11, LAMP));
  return out.slice(0, PIECES_PER_PIER);
}

export function createSeaScenery(parent: Group, tiles: Uint8Array, width: number, height: number, seed: number): SeaScenery {
  // Piers: one box mesh, a colour per piece.
  const pierMat = new MeshLambertNodeMaterial({ flatShading: true });
  const piers = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), pierMat, MAX_HARBORS * PIECES_PER_PIER);
  piers.count = 0;
  piers.frustumCulled = false;
  piers.setColorAt(0, PLANK);
  parent.add(piers);
  const layouts = new Map<number, Piece[]>();

  // Shoals: dark fish under the surface, a spreading ring and a leaping fish.
  const shoals: number[] = [];
  for (let i = 0; i < tiles.length && shoals.length < MAX_SHOALS; i++) if ((tiles[i]! & TILE_FISH) !== 0) shoals.push(i);
  const fishMat = new MeshLambertNodeMaterial({ color: 0x1d3640, flatShading: true, transparent: true, opacity: 0.75 });
  const fish = noShadow(new InstancedMesh(new ConeGeometry(0.07, 0.3, 4).rotateX(Math.PI / 2).scale(1, 0.4, 1), fishMat, Math.max(1, shoals.length * FISH_PER_SHOAL)));
  fish.frustumCulled = false;
  parent.add(fish);
  const ringMat = new MeshBasicNodeMaterial({ color: 0xe8f4f2, transparent: true, opacity: 0.35, depthWrite: false });
  const rings = noShadow(new InstancedMesh(new RingGeometry(0.42, 0.5, 24).rotateX(-Math.PI / 2), ringMat, Math.max(1, shoals.length * 2)));
  rings.frustumCulled = false;
  parent.add(rings);
  const leapMat = new MeshLambertNodeMaterial({ color: 0xc9d6dc, flatShading: true });
  const leaps = noShadow(new InstancedMesh(new ConeGeometry(0.06, 0.26, 4).rotateX(Math.PI / 2), leapMat, Math.max(1, shoals.length)));
  leaps.frustumCulled = false;
  parent.add(leaps);
  /** A stable phase per shoal, from the cosmetic seed. */
  const phase = shoals.map((i) => (((i * 2654435761 + seed) >>> 0) % 1000) / 1000);

  const write = (m: InstancedMesh, n: number, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): void => {
    const e = m.instanceMatrix.array as Float32Array;
    const o = n * 16;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    e[o] = c * sx; e[o + 1] = 0; e[o + 2] = -s * sx; e[o + 3] = 0;
    e[o + 4] = 0; e[o + 5] = sy; e[o + 6] = 0; e[o + 7] = 0;
    e[o + 8] = s * sz; e[o + 9] = 0; e[o + 10] = c * sz; e[o + 11] = 0;
    e[o + 12] = x; e[o + 13] = y; e[o + 14] = z; e[o + 15] = 1;
  };

  return {
    update(ents, count, time) {
      // Piers for the Harbors in view, finished or not.
      let n = 0;
      const seen = new Set<number>();
      for (let i = 0; i < count; i++) {
        const o = i * ENT_STRIDE;
        const h = ents[o + ENT_HANDLE]!;
        if (h === 0) continue;
        const meta = ents[o + ENT_META]!;
        const flags = meta >>> META_FLAG_SHIFT;
        if ((flags & META_FLAG_BUILDING) === 0 || metaKind(meta) !== HARBOR || (flags & META_FLAG_CONSTRUCTING) !== 0) continue;
        seen.add(h);
        let layout = layouts.get(h);
        if (!layout) {
          layout = pierFor(tiles, width, height, ents[o + ENT_X]! / FX_ONE, ents[o + ENT_Y]! / FX_ONE, BUILDING_KINDS[HARBOR]!.size);
          layouts.set(h, layout);
        }
        for (const [x, y, z, w, hh, d, c] of layout) {
          if (n >= MAX_HARBORS * PIECES_PER_PIER) break;
          write(piers, n, x, y, z, 0, w, hh, d);
          piers.setColorAt(n, c);
          n++;
        }
      }
      for (const h of layouts.keys()) if (!seen.has(h)) layouts.delete(h);
      piers.count = n;
      piers.instanceMatrix.needsUpdate = true;
      if (piers.instanceColor) piers.instanceColor.needsUpdate = true;

      // Shoals.
      let f = 0;
      let r = 0;
      let l = 0;
      shoals.forEach((tile, k) => {
        const cx = (tile % width) + 0.5;
        const cz = Math.floor(tile / width) + 0.5;
        const p = phase[k]!;
        for (let j = 0; j < FISH_PER_SHOAL; j++) {
          const a = time * (0.5 + 0.1 * j) + p * 6.283 + j * 1.57;
          const rad = 0.35 + 0.12 * j;
          write(fish, f++, cx + Math.cos(a) * rad, WATER_LEVEL - 0.08, cz + Math.sin(a) * rad, a + Math.PI, 1, 1, 1);
        }
        for (let j = 0; j < 2; j++) {
          const t = (time * 0.35 + p + j * 0.5) % 1;
          write(rings, r++, cx + (p - 0.5) * 0.4, WATER_LEVEL + 0.02, cz + (0.5 - p) * 0.4, 0, 0.4 + t * 1.6, 1, 0.4 + t * 1.6);
        }
        // A leap every few seconds: a short arc out of the water.
        const cycle = (time * 0.22 + p * 3.7) % 1;
        if (cycle < 0.12) {
          const u = cycle / 0.12;
          const yaw = p * 6.283;
          write(leaps, l++, cx + Math.sin(yaw) * (u - 0.5) * 0.7, WATER_LEVEL + Math.sin(u * Math.PI) * 0.45, cz + Math.cos(yaw) * (u - 0.5) * 0.7, yaw, 1, 1, 1);
        }
      });
      fish.count = f;
      rings.count = r;
      leaps.count = l;
      fish.instanceMatrix.needsUpdate = true;
      rings.instanceMatrix.needsUpdate = true;
      leaps.instanceMatrix.needsUpdate = true;
    },
  };
}
