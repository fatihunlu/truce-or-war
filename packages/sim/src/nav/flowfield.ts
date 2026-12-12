/**
 * Flow field toward one goal tile: Dijkstra outward from the goal, storing
 * for every tile the direction of its cheapest next step. Shared by large
 * groups ordered to the same tile.
 */
import { DIR_X, DIR_Y, NO_DIR, stepCost, type NavGrid } from './grid.js';
import { MinHeap } from './heap.js';

const UNREACHED = 0x7fffffff;

/** Direction index per tile (NO_DIR at the goal and where unreachable). */
export function buildFlowField(g: NavGrid, goal: number): Uint8Array {
  return buildFlow(g, goal).dirs;
}

/**
 * The flow field and each tile's cost to the goal along it (stepCost units,
 * 1000 per open tile; UNREACHED where there is no way). Movement reads the
 * cost to tell headway around an obstacle from standing still.
 */
export function buildFlow(g: NavGrid, goal: number): { readonly dirs: Uint8Array; readonly dist: Int32Array } {
  const w = g.width;
  const size = w * g.height;
  const dist = new Int32Array(size).fill(UNREACHED);
  const dirs = new Uint8Array(size).fill(NO_DIR);
  const done = new Uint8Array(size);
  const heap = new MinHeap(4096);
  if (g.cost[goal] === 0) return { dirs, dist };
  dist[goal] = 0;
  heap.push(0, goal);
  while (heap.size > 0) {
    const m = heap.pop();
    if (done[m] === 1) continue;
    done[m] = 1;
    const mx = m % w;
    const my = (m - mx) / w;
    // Relax every neighbour n that can step into m.
    for (let d = 0; d < 8; d++) {
      const nx = mx + DIR_X[d]!;
      const ny = my + DIR_Y[d]!;
      if (nx < 0 || ny < 0 || nx >= w || ny >= g.height) continue;
      const n = ny * w + nx;
      if (done[n] === 1 || g.cost[n] === 0) continue;
      const back = (d + 4) & 7; // direction from n to m
      const c = stepCost(g, nx, ny, back);
      if (c === 0) continue;
      const nd = dist[m]! + c;
      if (nd < dist[n]!) {
        dist[n] = nd;
        dirs[n] = back;
        heap.push(nd, n);
      }
    }
  }
  return { dirs, dist };
}
