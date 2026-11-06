/**
 * Terrain grid shared by map generation, validation and (later) pathfinding.
 * A tile byte is a type code (low 3 bits) plus flags such as TILE_MINE_SITE.
 */
import { TILE_TYPE_MASK, TILE_TYPES } from '@truce-or-war/content';

export interface TilePos {
  readonly x: number;
  readonly y: number;
}

export interface Terrain {
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  /** Start tiles, one per side, in side order. */
  readonly starts: readonly TilePos[];
}

export function tileType(t: Terrain, x: number, y: number): number {
  return t.tiles[y * t.width + x]! & TILE_TYPE_MASK;
}

const PASSABLE = TILE_TYPES.map((tt) => tt.passable);

export function isPassableByte(b: number): boolean {
  return PASSABLE[b & TILE_TYPE_MASK] === true;
}

export function inBounds(t: Terrain, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < t.width && y < t.height;
}

/**
 * Calls fn for every in-bounds tile within `radius` (Euclidean, integer
 * squared distance) of (cx, cy), in row-major order.
 */
export function forEachInRadius(t: Terrain, cx: number, cy: number, radius: number, fn: (index: number, x: number, y: number, d2: number) => void): void {
  const r2 = radius * radius;
  for (let y = Math.max(0, cy - radius); y <= Math.min(t.height - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(t.width - 1, cx + radius); x++) {
      const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d2 <= r2) fn(y * t.width + x, x, y, d2);
    }
  }
}

/** Tiles reachable from (sx, sy) over passable tiles, 4-connected. 1 = reached. */
export function floodPassable(t: Terrain, sx: number, sy: number): Uint8Array {
  const seen = new Uint8Array(t.width * t.height);
  const start = sy * t.width + sx;
  if (!isPassableByte(t.tiles[start]!)) return seen;
  const queue = new Int32Array(t.width * t.height);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const i = queue[head++]!;
    const x = i % t.width;
    const y = (i - x) / t.width;
    const visit = (j: number): void => {
      if (seen[j] === 0 && isPassableByte(t.tiles[j]!)) {
        seen[j] = 1;
        queue[tail++] = j;
      }
    };
    if (x > 0) visit(i - 1);
    if (x < t.width - 1) visit(i + 1);
    if (y > 0) visit(i - t.width);
    if (y < t.height - 1) visit(i + t.width);
  }
  return seen;
}
