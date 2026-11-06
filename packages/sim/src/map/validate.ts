/**
 * Map fairness checks. Issues are codes with parameters, never text.
 */
import { TILE, TILE_MINE_SITE, TILE_TYPE_MASK, type MapGenConfig } from '@truce-or-war/content';
import { floodPassable, forEachInRadius, type Terrain } from './terrain.js';

export interface StartReport {
  readonly open: number;
  readonly forest: number;
  readonly mines: number;
}

export type MapIssue =
  | { readonly code: 'start.forest'; readonly start: number; readonly value: number }
  | { readonly code: 'start.mines'; readonly start: number; readonly value: number }
  | { readonly code: 'start.open'; readonly start: number; readonly value: number }
  | { readonly code: 'start.blocked'; readonly start: number }
  | { readonly code: 'start.unreachable'; readonly start: number }
  | { readonly code: 'start.tooClose'; readonly a: number; readonly b: number; readonly distSq: number }
  | { readonly code: 'map.unfair'; readonly metric: 'open' | 'forest'; readonly ratioMilli: number };

export interface MapReport {
  readonly starts: readonly StartReport[];
  readonly issues: readonly MapIssue[];
}

export function measureStart(t: Terrain, cx: number, cy: number, radius: number): StartReport {
  let open = 0;
  let forest = 0;
  let mines = 0;
  forEachInRadius(t, cx, cy, radius, (i) => {
    const b = t.tiles[i]!;
    const type = b & TILE_TYPE_MASK;
    if (type === TILE.open) open++;
    else if (type === TILE.forest) forest++;
    if ((b & TILE_MINE_SITE) !== 0) mines++;
  });
  return { open, forest, mines };
}

export function validateMap(t: Terrain, cfg: MapGenConfig): MapReport {
  const issues: MapIssue[] = [];
  const starts = t.starts.map((s, i) => {
    const r = measureStart(t, s.x, s.y, cfg.resourceRadius);
    if (r.forest < cfg.forestMin || r.forest > cfg.forestMax) issues.push({ code: 'start.forest', start: i, value: r.forest });
    if (r.mines !== cfg.minesPerStart) issues.push({ code: 'start.mines', start: i, value: r.mines });
    if (r.open < cfg.openMin) issues.push({ code: 'start.open', start: i, value: r.open });
    // The clearing must be fully open ground.
    let blocked = false;
    forEachInRadius(t, s.x, s.y, cfg.startClearRadius, (j) => {
      if ((t.tiles[j]! & TILE_TYPE_MASK) !== TILE.open) blocked = true;
    });
    if (blocked) issues.push({ code: 'start.blocked', start: i });
    return r;
  });

  const first = t.starts[0];
  if (first) {
    const reach = floodPassable(t, first.x, first.y);
    t.starts.forEach((s, i) => {
      if (reach[s.y * t.width + s.x] !== 1) issues.push({ code: 'start.unreachable', start: i });
    });
  }

  for (const metric of ['open', 'forest'] as const) {
    const values = starts.map((r) => r[metric]);
    const lo = Math.max(1, Math.min(...values));
    const ratioMilli = Math.floor((Math.max(...values) * 1000) / lo);
    if (ratioMilli > cfg.fairnessMaxRatioMilli) issues.push({ code: 'map.unfair', metric, ratioMilli });
  }

  const minSq = cfg.minStartDistance * cfg.minStartDistance;
  for (let a = 0; a < t.starts.length; a++) {
    for (let b = a + 1; b < t.starts.length; b++) {
      const dx = t.starts[a]!.x - t.starts[b]!.x;
      const dy = t.starts[a]!.y - t.starts[b]!.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < minSq) issues.push({ code: 'start.tooClose', a, b, distSq });
    }
  }
  return { starts, issues };
}
