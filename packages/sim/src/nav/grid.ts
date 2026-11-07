/**
 * Navigation grid derived from terrain: a movement cost per tile (0 = blocked).
 * It is a pure function of terrain, so it is rebuilt rather than hashed.
 */
import { TILE_TYPE_MASK, TILE_TYPES } from '@truce-or-war/content';
import { FX_HALF, FX_SHIFT, type Fx } from '../math/fixed.js';
import type { Terrain } from '../map/terrain.js';

export interface NavGrid {
  readonly width: number;
  readonly height: number;
  /** Cost of entering each tile, per mille of open ground; 0 = impassable (terrain or a building). */
  readonly cost: Uint16Array;
  /** Terrain-only cost, restored when a building footprint is cleared. */
  readonly base: Uint16Array;
}

/** 8 neighbour offsets: E, SE, S, SW, W, NW, N, NE. Even indices are orthogonal. */
export const DIR_X: readonly number[] = [1, 1, 0, -1, -1, -1, 0, 1];
export const DIR_Y: readonly number[] = [0, 1, 1, 1, 0, -1, -1, -1];
export const NO_DIR = 255;
const DIAG_MILLI = 1414;

export function buildNavGrid(t: Terrain): NavGrid {
  const cost = new Uint16Array(t.width * t.height);
  for (let i = 0; i < cost.length; i++) {
    const tt = TILE_TYPES[t.tiles[i]! & TILE_TYPE_MASK]!;
    cost[i] = tt.passable ? tt.moveCostMilli : 0;
  }
  return { width: t.width, height: t.height, cost, base: cost.slice() };
}

/** Marks a square footprint impassable (blocked = true) or restores its terrain cost. */
export function setFootprint(g: NavGrid, x0: number, y0: number, size: number, blocked: boolean): void {
  for (let y = y0; y < y0 + size; y++) {
    for (let x = x0; x < x0 + size; x++) {
      if (x < 0 || y < 0 || x >= g.width || y >= g.height) continue;
      const i = y * g.width + x;
      g.cost[i] = blocked ? 0 : g.base[i]!;
    }
  }
}

export function passable(g: NavGrid, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < g.width && y < g.height && g.cost[y * g.width + x]! > 0;
}

/**
 * Cost of stepping from (x, y) in direction d, or 0 when the step is not
 * allowed. Diagonals require both orthogonal neighbours to be open, so units
 * never cut corners.
 */
export function stepCost(g: NavGrid, x: number, y: number, d: number): number {
  const nx = x + DIR_X[d]!;
  const ny = y + DIR_Y[d]!;
  if (!passable(g, nx, ny)) return 0;
  const c = g.cost[ny * g.width + nx]!;
  if ((d & 1) === 0) return c;
  if (!passable(g, nx, y) || !passable(g, x, ny)) return 0;
  return Math.floor((c * DIAG_MILLI) / 1000);
}

/** Admissible octile heuristic in cost units (the cheapest tile costs 1000). */
export function octile(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  const lo = Math.min(dx, dy);
  return 1000 * (Math.max(dx, dy) - lo) + DIAG_MILLI * lo;
}

export function tileOfFx(v: Fx): number {
  return v >> FX_SHIFT;
}

export function tileCenter(t: number): Fx {
  return (t << FX_SHIFT) + FX_HALF;
}

/** Passable tiles around (cx, cy) in rings of growing Chebyshev radius, row-major within a ring. */
export function spiralPassable(g: NavGrid, cx: number, cy: number, count: number, maxRadius = 24): number[] {
  const out: number[] = [];
  for (let r = 0; r <= maxRadius && out.length < count; r++) {
    for (let y = cy - r; y <= cy + r && out.length < count; y++) {
      for (let x = cx - r; x <= cx + r && out.length < count; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        if (passable(g, x, y)) out.push(y * g.width + x);
      }
    }
  }
  return out;
}

/**
 * True when every tile touched by the segment between two tile centres is
 * passable (supercover walk), so a unit can move straight between them.
 */
export function lineOfSight(g: NavGrid, x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x1 > x0 ? 1 : -1;
  const sy = y1 > y0 ? 1 : -1;
  let x = x0;
  let y = y0;
  // Classic grid traversal between tile centres; error compares the next
  // vertical and horizontal crossings (scaled by 2 to stay integral).
  let error = dx - dy;
  if (!passable(g, x, y)) return false;
  for (let n = dx + dy; n > 0; n--) {
    if (error > 0) {
      x += sx;
      error -= 2 * dy;
    } else if (error < 0) {
      y += sy;
      error += 2 * dx;
    } else {
      // Exactly through a corner: both side tiles must be open (no corner cutting).
      if (!passable(g, x + sx, y) || !passable(g, x, y + sy)) return false;
      x += sx;
      y += sy;
      error += 2 * (dx - dy);
      n--;
    }
    if (!passable(g, x, y)) return false;
  }
  return true;
}
