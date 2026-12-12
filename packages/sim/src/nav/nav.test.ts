import { describe, expect, it } from 'vitest';
import { MAP_GEN, MOVEMENT, TILE } from '@truce-or-war/content';
import { C_MOVING } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import type { Terrain } from '../map/terrain.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { AstarScratch, findPath, smoothPath } from './astar.js';
import { buildFlowField } from './flowfield.js';
import { DIR_X, DIR_Y, NO_DIR, buildNavGrid, lineOfSight, passable, tileOfFx, type NavGrid } from './grid.js';
import { NAV_FLOW, NAV_PATH } from './orders.js';

/** Builds terrain from ASCII rows: '.' open, '#' mountain, 'f' forest. */
function ascii(rows: string[]): Terrain {
  const height = rows.length;
  const width = rows[0]!.length;
  const tiles = new Uint8Array(width * height);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) tiles[y * width + x] = row[x] === '#' ? TILE.mountain : row[x] === 'f' ? TILE.forest : TILE.open;
  });
  return { width, height, tiles, starts: [] };
}

const idx = (g: NavGrid, x: number, y: number): number => y * g.width + x;
const xy = (g: NavGrid, i: number): [number, number] => [i % g.width, Math.floor(i / g.width)];

const WALL = ascii([
  '..........',
  '..........',
  '....#.....',
  '....#.....',
  '....#.....',
  '....#.....',
  '....#.....',
  '..........',
]);

describe('A*', () => {
  const g = buildNavGrid(WALL);
  const s = new AstarScratch(g.width * g.height);

  it('finds a straight path on open ground and smooths it to one waypoint', () => {
    const raw = findPath(g, s, idx(g, 0, 0), idx(g, 9, 0), 1000);
    expect(raw).toHaveLength(9);
    expect(smoothPath(g, idx(g, 0, 0), raw)).toEqual([idx(g, 9, 0)]);
  });

  it('routes around a wall without stepping on it or cutting its corners', () => {
    const start = idx(g, 2, 4);
    const goal = idx(g, 7, 4);
    const raw = findPath(g, s, start, goal, 1000);
    expect(raw[raw.length - 1]).toBe(goal);
    let prev = start;
    for (const t of raw) {
      const [x, y] = xy(g, t);
      const [px, py] = xy(g, prev);
      expect(passable(g, x, y)).toBe(true);
      expect(Math.max(Math.abs(x - px), Math.abs(y - py))).toBe(1);
      if (x !== px && y !== py) expect(passable(g, x, py) && passable(g, px, y)).toBe(true);
      prev = t;
    }
    // Smoothed waypoints stay mutually visible.
    let anchor = start;
    for (const wp of smoothPath(g, start, raw)) {
      const [ax, ay] = xy(g, anchor);
      const [wx, wy] = xy(g, wp);
      expect(lineOfSight(g, ax, ay, wx, wy)).toBe(true);
      anchor = wp;
    }
  });

  it('heads to the closest reachable tile when the goal is enclosed', () => {
    const box = buildNavGrid(ascii(['.......', '..###..', '..#.#..', '..###..', '.......']));
    const bs = new AstarScratch(box.width * box.height);
    const path = findPath(box, bs, idx(box, 0, 2), idx(box, 3, 2), 5000);
    const [x, y] = xy(box, path[path.length - 1]!);
    expect(Math.max(Math.abs(x - 3), Math.abs(y - 2))).toBe(2);
  });

  it('is deterministic and respects the expansion limit', () => {
    const a = findPath(g, s, idx(g, 0, 7), idx(g, 9, 0), 1000);
    const b = findPath(g, s, idx(g, 0, 7), idx(g, 9, 0), 1000);
    expect(a).toEqual(b);
    const partial = findPath(g, s, idx(g, 0, 7), idx(g, 9, 0), 3);
    expect(partial.length).toBeGreaterThan(0);
    expect(partial[partial.length - 1]).not.toBe(idx(g, 9, 0));
  });

  it('prefers open ground over slow forest when the detour is short', () => {
    // Straight through: 5 forest + 1 open = 9000. Around the top: 8828.
    const fg = buildNavGrid(ascii(['.......', '.fffff.', '.fffff.', '.fffff.', '.......']));
    const fs = new AstarScratch(35);
    const path = findPath(fg, fs, idx(fg, 0, 2), idx(fg, 6, 2), 1000);
    expect(path.some((t) => fg.cost[t]! > 1000)).toBe(false);
  });
});

describe('line of sight', () => {
  const g = buildNavGrid(ascii(['...', '.#.', '...']));
  it('is blocked through an obstacle and at a blocked corner', () => {
    expect(lineOfSight(g, 0, 1, 2, 1)).toBe(false);
    expect(lineOfSight(g, 0, 0, 2, 2)).toBe(false);
    expect(lineOfSight(g, 0, 0, 2, 0)).toBe(true);
  });
});

describe('flow field', () => {
  it('leads every reachable tile to the goal and marks enclosed tiles', () => {
    const t = ascii(['..........', '....#.....', '....#..###', '....#..#.#', '....#..###', '..........']);
    const g = buildNavGrid(t);
    const goal = idx(g, 9, 0);
    const dirs = buildFlowField(g, goal);
    expect(dirs[idx(g, 8, 3)]).toBe(NO_DIR); // walled-in pocket
    for (let i = 0; i < dirs.length; i++) {
      if (g.cost[i] === 0 || i === goal || i === idx(g, 8, 3)) continue;
      let cur = i;
      for (let steps = 0; cur !== goal; steps++) {
        expect(steps).toBeLessThan(dirs.length);
        const d = dirs[cur]!;
        expect(d).not.toBe(NO_DIR);
        const [x, y] = xy(g, cur);
        cur = idx(g, x + DIR_X[d]!, y + DIR_Y[d]!);
        expect(g.cost[cur]).toBeGreaterThan(0);
      }
    }
  });
});

/* ------------------------- orders and movement ------------------------- */

function generated(seed: number): World {
  return createWorld({ seed, map: { width: 256, height: 256 }, playerCount: 4, mapGen: MAP_GEN });
}

function spawnGroup(w: World, n: number, owner: number): number[] {
  const s = w.terrain.starts[owner]!;
  return Array.from({ length: n }, (_, i) =>
    spawnUnit(w, { kind: 0, owner, x: fxFromInt(s.x - 3 + (i % 6)), y: fxFromInt(s.y - 3 + Math.floor(i / 6)), speed: FX_ONE >> 3 }),
  );
}

function allStopped(w: World, units: number[]): boolean {
  return units.every((h) => (w.cols.mask[slotOf(h)]! & C_MOVING) === 0);
}

describe('move orders on a generated map', () => {
  it('large groups share one flow field; small groups use paths', () => {
    const w = generated(11);
    const big = spawnGroup(w, 12, 0);
    const small = spawnGroup(w, 3, 1);
    const target = w.terrain.starts[3]!;
    submitCommand(w, 0, { kind: 'move', units: big, x: fxFromInt(target.x), y: fxFromInt(target.y) });
    submitCommand(w, 1, { kind: 'move', units: small, x: fxFromInt(target.x), y: fxFromInt(target.y) });
    stepN(w, 3);
    expect(w.nav.flows).toHaveLength(1);
    expect(w.nav.flows[0]!.refs).toBe(12);
    expect(big.every((h) => w.cols.navMode[slotOf(h)] === NAV_FLOW)).toBe(true);
    expect(small.every((h) => w.cols.navMode[slotOf(h)] === NAV_PATH)).toBe(true);
    expect(MOVEMENT.flowGroupThreshold).toBeLessThanOrEqual(12);
  });

  it('crosses the map, never stands on blocked tiles, arrives spread out and frees nav state', () => {
    const w = generated(12);
    const units = spawnGroup(w, 18, 0);
    const target = w.terrain.starts[3]!;
    submitCommand(w, 0, { kind: 'move', units, x: fxFromInt(target.x), y: fxFromInt(target.y) });
    for (let t = 0; t < 6000 && !(t > 3 && allStopped(w, units)); t++) {
      step(w);
      for (const h of units) {
        const s = slotOf(h);
        expect(passable(w.nav.grid, tileOfFx(w.cols.posX[s]!), tileOfFx(w.cols.posY[s]!))).toBe(true);
      }
    }
    expect(allStopped(w, units)).toBe(true);
    for (const h of units) {
      const s = slotOf(h);
      const dx = tileOfFx(w.cols.posX[s]!) - target.x;
      const dy = tileOfFx(w.cols.posY[s]!) - target.y;
      expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeLessThanOrEqual(4);
    }
    const tiles = new Set(units.map((h) => tileOfFx(w.cols.posX[slotOf(h)]!) * 1000 + tileOfFx(w.cols.posY[slotOf(h)]!)));
    expect(tiles.size).toBeGreaterThanOrEqual(12);
    expect(w.nav.flows).toHaveLength(0);
    expect(w.nav.paths.every((p) => p === null)).toBe(true);
  });

  it('walks a long way round, away from the destination, without giving up (flow and path; regression, decision 0068)', () => {
    // A cup open to the west: from inside, the way east first leads 25 tiles west.
    const rows = Array.from({ length: 64 }, (_, y) =>
      Array.from({ length: 64 }, (_, x) => ((x === 40 && y >= 10 && y <= 54) || ((y === 10 || y === 54) && x >= 10 && x <= 40) ? '#' : '.')).join(''),
    );
    for (const count of [18, 3]) {
      const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 1, terrain: ascii(rows) });
      const units = Array.from({ length: count }, (_, i) => spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(28 + (i % 6)), y: fxFromInt(30 + Math.floor(i / 6)), speed: FX_ONE >> 3 }));
      submitCommand(w, 0, { kind: 'move', units, x: fxFromInt(56), y: fxFromInt(32) });
      for (let t = 0; t < 4000 && !(t > 3 && allStopped(w, units)); t++) step(w);
      expect(allStopped(w, units)).toBe(true);
      for (const h of units) expect(tileOfFx(w.cols.posX[slotOf(h)]!)).toBeGreaterThan(48);
    }
  });

  it('stop releases flow references', () => {
    const w = generated(13);
    const units = spawnGroup(w, 8, 0);
    const target = w.terrain.starts[1]!;
    submitCommand(w, 0, { kind: 'move', units, x: fxFromInt(target.x), y: fxFromInt(target.y) });
    stepN(w, 10);
    expect(w.nav.flows).toHaveLength(1);
    submitCommand(w, 0, { kind: 'stop', units });
    stepN(w, 3);
    expect(w.nav.flows).toHaveLength(0);
  });

  it('separates stacked units', () => {
    const w = createWorld({ seed: 1, map: { width: 32, height: 32 }, playerCount: 1 });
    const a = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: FX_ONE >> 3 });
    const b = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: FX_ONE >> 3 });
    stepN(w, 40);
    const dx = w.cols.posX[slotOf(a)]! - w.cols.posX[slotOf(b)]!;
    const dy = w.cols.posY[slotOf(a)]! - w.cols.posY[slotOf(b)]!;
    expect(Math.max(Math.abs(dx), Math.abs(dy))).toBeGreaterThan((MOVEMENT.separationMilli * FX_ONE) / 2000);
  });

  it('restoring mid-move with active paths and flows continues identically', () => {
    const run = (split: number | null): string => {
      let w = generated(14);
      const groups = [spawnGroup(w, 10, 0), spawnGroup(w, 4, 1), spawnGroup(w, 7, 2)];
      groups.forEach((units, p) => {
        const t = w.terrain.starts[(p + 2) % 4]!;
        submitCommand(w, p, { kind: 'move', units, x: fxFromInt(t.x), y: fxFromInt(t.y) });
      });
      for (let t = 0; t < 900; t++) {
        if (t === split) {
          expect(w.nav.flows.length + w.nav.paths.filter(Boolean).length).toBeGreaterThan(0);
          w = restoreWorld(snapshotWorld(w));
        }
        step(w);
      }
      return hashState(w);
    };
    expect(run(250)).toBe(run(null));
  });
});
