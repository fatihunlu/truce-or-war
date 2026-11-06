/**
 * Grid A* with integer costs and deterministic tie-breaking.
 */
import { DIR_X, DIR_Y, lineOfSight, octile, stepCost, type NavGrid } from './grid.js';
import { MinHeap } from './heap.js';

/** Reusable search buffers, one per grid size. Contents never outlive a call. */
export class AstarScratch {
  readonly g: Int32Array;
  readonly parent: Int32Array;
  readonly seen: Uint32Array;
  readonly closed: Uint32Array;
  readonly heap: MinHeap;
  stamp = 0;

  constructor(size: number) {
    this.g = new Int32Array(size);
    this.parent = new Int32Array(size);
    this.seen = new Uint32Array(size);
    this.closed = new Uint32Array(size);
    this.heap = new MinHeap(1024);
  }
}

/**
 * Finds a path from tile `start` to tile `goal` (indices). Returns tile
 * indices after the start, ending at the goal, or at the explored tile
 * closest to the goal when the goal is unreachable or the expansion limit
 * is hit. Returns an empty array when already there or nothing is better.
 */
export function findPath(g: NavGrid, s: AstarScratch, start: number, goal: number, maxExpansions: number): number[] {
  if (start === goal) return [];
  const w = g.width;
  const gx = goal % w;
  const gy = (goal - gx) / w;
  const stamp = ++s.stamp;
  s.heap.clear();

  const sx = start % w;
  const sy = (start - sx) / w;
  s.g[start] = 0;
  s.parent[start] = -1;
  s.seen[start] = stamp;
  s.heap.push(octile(sx, sy, gx, gy), start);

  let best = start;
  let bestH = octile(sx, sy, gx, gy);
  let expansions = 0;
  while (s.heap.size > 0 && expansions < maxExpansions) {
    const cur = s.heap.pop();
    if (s.closed[cur] === stamp) continue;
    s.closed[cur] = stamp;
    expansions++;
    if (cur === goal) {
      best = cur;
      break;
    }
    const cx = cur % w;
    const cy = (cur - cx) / w;
    const h = octile(cx, cy, gx, gy);
    if (h < bestH || (h === bestH && cur < best)) {
      best = cur;
      bestH = h;
    }
    for (let d = 0; d < 8; d++) {
      const c = stepCost(g, cx, cy, d);
      if (c === 0) continue;
      const n = cur + DIR_Y[d]! * w + DIR_X[d]!;
      if (s.closed[n] === stamp) continue;
      const ng = s.g[cur]! + c;
      if (s.seen[n] === stamp && ng >= s.g[n]!) continue;
      s.seen[n] = stamp;
      s.g[n] = ng;
      s.parent[n] = cur;
      const nx = cx + DIR_X[d]!;
      const ny = cy + DIR_Y[d]!;
      s.heap.push(ng + octile(nx, ny, gx, gy), n);
    }
  }

  const path: number[] = [];
  for (let n = best; n !== start && n !== -1; n = s.parent[n]!) path.push(n);
  return path.reverse();
}

/**
 * String-pulls a tile path: keeps only the tiles where the direction must
 * change because straight movement would cross a blocked tile.
 */
export function smoothPath(g: NavGrid, start: number, path: readonly number[]): number[] {
  if (path.length <= 1) return [...path];
  const w = g.width;
  const out: number[] = [];
  let anchor = start;
  for (let i = 1; i < path.length; i++) {
    const ax = anchor % w;
    const ay = (anchor - ax) / w;
    const t = path[i]!;
    const tx = t % w;
    const ty = (t - tx) / w;
    if (!lineOfSight(g, ax, ay, tx, ty)) {
      anchor = path[i - 1]!;
      out.push(anchor);
    }
  }
  out.push(path[path.length - 1]!);
  return out;
}
