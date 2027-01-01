/**
 * Fog of war per side: `visible` (seen right now) and `explored` (ever seen)
 * as bitsets over tiles. Recomputed every FOG_INTERVAL_TICKS from unit
 * positions and sight radii. Both are gameplay state: AI decisions read them
 * and must obey them, so both are hashed and snapshotted.
 */
import { BUILDING_KINDS, FOG_INTERVAL_TICKS } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_OWNED, C_POSITION } from '../ecs/columns.js';
import { FX_SHIFT } from '../math/fixed.js';
import type { World } from '../world.js';
import { formOf } from '../units/stats.js';
import { allied } from './diplomacy.js';

export interface FogState {
  readonly words: number;
  /** visible[p] and explored[p]: one bit per tile, row-major. */
  readonly visible: Uint32Array[];
  readonly explored: Uint32Array[];
}

export function createFog(width: number, height: number, players: number): FogState {
  const words = Math.ceil((width * height) / 32);
  return {
    words,
    visible: Array.from({ length: players }, () => new Uint32Array(words)),
    explored: Array.from({ length: players }, () => new Uint32Array(words)),
  };
}

/** Row extents of a filled disc per radius: halfWidth[dy + r] for dy in [-r, r]. */
const DISCS = new Map<number, Int32Array>();
function disc(r: number): Int32Array {
  let d = DISCS.get(r);
  if (!d) {
    d = new Int32Array(2 * r + 1);
    for (let dy = -r; dy <= r; dy++) {
      let hw = 0;
      while ((hw + 1) * (hw + 1) + dy * dy <= r * r) hw++;
      d[dy + r] = hw;
    }
    DISCS.set(r, d);
  }
  return d;
}

function setBits(bits: Uint32Array, width: number, y: number, x0: number, x1: number): void {
  for (let x = x0; x <= x1; x++) {
    const i = y * width + x;
    bits[i >>> 5] = bits[i >>> 5]! | (1 << (i & 31));
  }
}

/** Allies see what each other's own units and buildings see (not what their other allies see). */
function shareAlliedVision(w: World): void {
  const fog = w.fog;
  let own: Uint32Array[] | null = null;
  for (let p = 0; p < w.playerCount; p++) {
    for (let q = 0; q < w.playerCount; q++) {
      if (!allied(w.sides, p, q)) continue;
      own ??= fog.visible.map((v) => v.slice());
      const from = own[q]!;
      const to = fog.visible[p]!;
      for (let i = 0; i < fog.words; i++) to[i] = to[i]! | from[i]!;
    }
  }
}

/** How far around a finished Great Work every side sees, in tiles: the work and whoever stands before it. */
const GREAT_WORK_SEEN = 6;

/** A finished Great Work is known to all: every side sees it and the ground around it (decision 0092). */
function showGreatWorks(w: World): void {
  const c = w.cols;
  const { width, height } = w.map;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.greatWork[s] === 0 || (c.mask[s]! & C_COMPLETE) === 0) continue;
    const d = disc(GREAT_WORK_SEEN);
    const cx = c.posX[s]! >> FX_SHIFT;
    const cy = c.posY[s]! >> FX_SHIFT;
    for (let dy = -GREAT_WORK_SEEN; dy <= GREAT_WORK_SEEN; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= height) continue;
      const hw = d[dy + GREAT_WORK_SEEN]!;
      for (const bits of w.fog.visible) setBits(bits, width, y, Math.max(0, cx - hw), Math.min(width - 1, cx + hw));
    }
  }
}

/** Recomputes every side's visibility now. */
export function recomputeFog(w: World): void {
  const fog = w.fog;
  const { width, height } = w.map;
  for (const v of fog.visible) v.fill(0);
  const c = w.cols;
  const { alive, highWater } = w.entities;
  const need = C_POSITION | C_OWNED;
  for (let s = 0; s < highWater; s++) {
    if (alive[s] !== 1 || (c.mask[s]! & need) !== need) continue;
    const owner = c.owner[s]!;
    if (owner >= w.playerCount) continue;
    const kind = (c.mask[s]! & C_BUILDING) !== 0 ? BUILDING_KINDS[c.kind[s]!] : formOf(w, owner, c.kind[s]!);
    if (!kind) continue;
    const r = kind.sightTiles;
    const d = disc(r);
    const cx = c.posX[s]! >> FX_SHIFT;
    const cy = c.posY[s]! >> FX_SHIFT;
    const bits = fog.visible[owner]!;
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= height) continue;
      const hw = d[dy + r]!;
      setBits(bits, width, y, Math.max(0, cx - hw), Math.min(width - 1, cx + hw));
    }
  }
  showGreatWorks(w);
  shareAlliedVision(w);
  for (let p = 0; p < w.playerCount; p++) {
    const v = fog.visible[p]!;
    const e = fog.explored[p]!;
    for (let i = 0; i < fog.words; i++) e[i] = e[i]! | v[i]!;
  }
}

export function fogSystem(w: World): void {
  if (w.tick % FOG_INTERVAL_TICKS === 0) recomputeFog(w);
}

function bit(bits: Uint32Array, i: number): boolean {
  return ((bits[i >>> 5]! >>> (i & 31)) & 1) === 1;
}

export function isVisible(w: World, player: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= w.map.width || y >= w.map.height) return false;
  return bit(w.fog.visible[player]!, y * w.map.width + x);
}

export function isExplored(w: World, player: number, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= w.map.width || y >= w.map.height) return false;
  return bit(w.fog.explored[player]!, y * w.map.width + x);
}

/** Per-tile fog for one side: 0 unexplored, 1 explored, 2 visible. */
export function fogBytes(w: World, player: number, out: Uint8Array): void {
  const v = w.fog.visible[player]!;
  const e = w.fog.explored[player]!;
  const n = w.map.width * w.map.height;
  for (let i = 0; i < n; i++) out[i] = bit(v, i) ? 2 : bit(e, i) ? 1 : 0;
}
