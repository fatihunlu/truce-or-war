import { describe, expect, it } from 'vitest';
import { FORMATIONS, TILE, unitKindIndex } from '@truce-or-war/content';
import { ENT_META, ENT_STRIDE, metaFacing, metaInFormation, type Command } from '@truce-or-war/protocol';
import { C_MOVING } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import type { Terrain } from '../map/terrain.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { unitSpeed } from '../units/stats.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { formationSize } from './formation.js';
import { passable, regionAt, tileOfFx } from './grid.js';
import { NAV_FLOW } from './orders.js';

const SPEAR = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const CITIZEN = unitKindIndex('citizen');
const STANDARD = FORMATIONS.findIndex((f) => f.id === 'standard');
const LINE = FORMATIONS.findIndex((f) => f.id === 'line');
const COLUMN = FORMATIONS.findIndex((f) => f.id === 'column');

function world(terrain?: Terrain): World {
  const w = createWorld({ seed: 5, map: { width: terrain?.width ?? 64, height: terrain?.height ?? 64 }, playerCount: 2, ...(terrain ? { terrain } : {}) });
  for (let p = 0; p < 2; p++) w.sides.smartCitizens[p] = 0;
  return w;
}

function unit(w: World, kind: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner: 0, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, 0, kind) });
}

/** A loose cluster of `n` units around (x, y), three per row. */
function cluster(w: World, n: number, x: number, y: number, kind = SPEAR): number[] {
  return Array.from({ length: n }, (_, i) => unit(w, kind, x + (i % 3), y + Math.floor(i / 3)));
}

function settle(w: World, units: number[], limit = 4000): void {
  for (let t = 0; t < limit; t++) {
    step(w);
    if (t > 3 && units.every((h) => (w.cols.mask[slotOf(h)]! & C_MOVING) === 0)) return;
  }
  throw new Error('units did not stop');
}

const px = (w: World, h: number): number => w.cols.posX[slotOf(h)]!;
const py = (w: World, h: number): number => w.cols.posY[slotOf(h)]!;
/** Distinct values, ascending. */
const distinct = (vs: number[]): number[] => [...new Set(vs)].sort((a, b) => a - b);

function move(w: World, units: number[], x: number, y: number, formation?: number, extra: Partial<Command> = {}): void {
  submitCommand(w, 0, { kind: 'move', units, x: fxFromInt(x), y: fxFromInt(y), ...(formation !== undefined ? { formation } : {}), ...extra } as Command);
}

/** Moves a group by (dx, dy) whole tiles from its centroid, so it marches exactly along an axis. */
function march(w: World, units: number[], dx: number, dy: number, formation?: number): void {
  const cx = Math.floor(units.reduce((a, h) => a + px(w, h), 0) / units.length);
  const cy = Math.floor(units.reduce((a, h) => a + py(w, h), 0) / units.length);
  submitCommand(w, 0, { kind: 'move', units, x: cx + fxFromInt(dx), y: cy + fxFromInt(dy), ...(formation !== undefined ? { formation } : {}) });
}

describe('formation sizes', () => {
  it('builds even ranks, about twice as wide as deep for the standard block', () => {
    const f = FORMATIONS[STANDARD]!;
    expect(formationSize(f, 2)).toEqual({ width: 2, ranks: 1 });
    expect(formationSize(f, 4)).toEqual({ width: 2, ranks: 2 });
    expect(formationSize(f, 10)).toEqual({ width: 5, ranks: 2 });
    expect(formationSize(f, 25)).toEqual({ width: 7, ranks: 4 });
    expect(formationSize(f, 100)).toEqual({ width: 15, ranks: 7 });
  });

  it('makes a line one rank deep up to its width, and a column a few files wide', () => {
    expect(formationSize(FORMATIONS[LINE]!, 10)).toEqual({ width: 10, ranks: 1 });
    expect(formationSize(FORMATIONS[LINE]!, 30)).toEqual({ width: 15, ranks: 2 });
    expect(formationSize(FORMATIONS[COLUMN]!, 4)).toEqual({ width: 1, ranks: 4 });
    expect(formationSize(FORMATIONS[COLUMN]!, 8)).toEqual({ width: 2, ranks: 4 });
    expect(formationSize(FORMATIONS[COLUMN]!, 12)).toEqual({ width: 2, ranks: 6 });
    expect(formationSize(FORMATIONS[COLUMN]!, 30)).toEqual({ width: 3, ranks: 10 });
  });
});

describe('group moves in formation', () => {
  it('lines up in two even ranks facing the march, by default', () => {
    const w = world();
    const units = cluster(w, 10, 10, 30);
    const target = Math.floor(units.reduce((a, h) => a + px(w, h), 0) / units.length) + fxFromInt(30);
    march(w, units, 30, 0);
    settle(w, units);
    // Marching east: ranks are columns of equal x, files rows of equal y.
    const xs = distinct(units.map((h) => px(w, h)));
    const ys = distinct(units.map((h) => py(w, h)));
    expect(xs).toHaveLength(2);
    expect(ys).toHaveLength(5);
    const gap = Math.floor((FORMATIONS[STANDARD]!.spacingMilli * FX_ONE) / 1000);
    for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i]! - ys[i - 1]! - gap)).toBeLessThanOrEqual(2);
    // Centred on the target point.
    const midX = xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(Math.abs(midX - target)).toBeLessThan(FX_ONE / 8);
    // Facing east (angle 0), stored as angle + 1.
    expect(units.every((h) => w.cols.face[slotOf(h)] === 1)).toBe(true);
  });

  it('forms a single line and a narrow column', () => {
    const w = world();
    const a = cluster(w, 10, 10, 10);
    const b = cluster(w, 8, 10, 40);
    march(w, a, 30, 0, LINE);
    march(w, b, 30, 0, COLUMN);
    settle(w, [...a, ...b]);
    expect(distinct(a.map((h) => px(w, h)))).toHaveLength(1);
    expect(distinct(a.map((h) => py(w, h)))).toHaveLength(10);
    expect(distinct(b.map((h) => px(w, h)))).toHaveLength(4);
    expect(distinct(b.map((h) => py(w, h)))).toHaveLength(2);
  });

  it('puts infantry in front of ranged soldiers', () => {
    const w = world();
    // Archers start ahead of the spearmen, yet end up behind them.
    const archers = cluster(w, 4, 14, 20, ARCHER);
    const spears = cluster(w, 4, 10, 20, SPEAR);
    march(w, [...archers, ...spears], 26, 0);
    settle(w, [...archers, ...spears]);
    const backmostSpear = Math.min(...spears.map((h) => px(w, h)));
    const foremostArcher = Math.max(...archers.map((h) => px(w, h)));
    expect(backmostSpear).toBeGreaterThan(foremostArcher);
  });

  it('keeps each unit on its side, so paths do not cross', () => {
    const w = world();
    const units = Array.from({ length: 6 }, (_, i) => unit(w, SPEAR, 10, 20 + i * 2));
    march(w, units, 30, 0, LINE);
    settle(w, units);
    const ys = units.map((h) => py(w, h));
    expect([...ys].sort((a, b) => a - b)).toEqual(ys);
  });

  it('moves spots off blocked ground onto open, reachable, separate tiles', () => {
    const rows = Array.from({ length: 40 }, (_, y) => Array.from({ length: 40 }, (_, x) => (x >= 22 && x <= 24 && y !== 5 ? '#' : '.')).join(''));
    const terrain: Terrain = { width: 40, height: 40, tiles: Uint8Array.from(rows.join('').split('').map((ch) => (ch === '#' ? TILE.mountain : TILE.open))), starts: [] };
    const w = world(terrain);
    const units = cluster(w, 12, 4, 18);
    // A line facing east right in front of the wall: its ends would stand in it.
    move(w, units, 20, 20, LINE);
    stepN(w, 3);
    const region = regionAt(w.nav.grid, 20, 20);
    const tiles = units.map((h) => {
      const s = slotOf(h);
      const tx = tileOfFx(w.cols.moveX[s]!);
      const ty = tileOfFx(w.cols.moveY[s]!);
      expect(passable(w.nav.grid, tx, ty)).toBe(true);
      expect(regionAt(w.nav.grid, tx, ty)).toBe(region);
      return ty * 40 + tx;
    });
    // Neighbours stand closer than a tile, so two may share one; never more.
    const perTile = new Map<number, number>();
    for (const t of tiles) perTile.set(t, (perTile.get(t) ?? 0) + 1);
    expect(Math.max(...perTile.values())).toBeLessThanOrEqual(2);
    settle(w, units);
  });

  it('a lone unit still walks to the exact point and holds no facing', () => {
    const w = world();
    const h = unit(w, SPEAR, 10, 10);
    submitCommand(w, 0, { kind: 'move', units: [h], x: fxFromInt(30) + 123, y: fxFromInt(12) + 456 });
    settle(w, [h]);
    expect([px(w, h), py(w, h)]).toEqual([fxFromInt(30) + 123, fxFromInt(12) + 456]);
    expect(w.cols.face[slotOf(h)]).toBe(0);
  });

  it('queued moves line up at the last waypoint, facing the last leg', () => {
    const w = world();
    const units = cluster(w, 6, 10, 10);
    march(w, units, 20, 0);
    stepN(w, 3);
    const cx = Math.floor(units.reduce((a, h) => a + w.cols.destX[slotOf(h)]!, 0) / units.length);
    const cy = Math.floor(units.reduce((a, h) => a + w.cols.destY[slotOf(h)]!, 0) / units.length);
    submitCommand(w, 0, { kind: 'move', units, x: cx, y: cy + fxFromInt(25), queue: true, formation: STANDARD });
    settle(w, units);
    stepN(w, 5);
    settle(w, units);
    // The last leg runs south (+y): ranks share a y, facing a quarter turn.
    expect(distinct(units.map((h) => py(w, h)))).toHaveLength(2);
    expect(units.every((h) => w.cols.face[slotOf(h)] === 1024 + 1)).toBe(true);
    expect(Math.abs(units.reduce((a, h) => a + py(w, h), 0) / units.length - (cy + fxFromInt(25)))).toBeLessThan(FX_ONE / 4);
  });

  it('a re-ordered group keeps one shared flow field (regression)', () => {
    const w = world();
    const units = cluster(w, 9, 5, 5);
    move(w, units, 50, 50);
    stepN(w, 10);
    move(w, units, 50, 10);
    stepN(w, 3);
    expect(w.nav.flows).toHaveLength(1);
    expect(w.nav.flows[0]!.refs).toBe(units.filter((h) => w.cols.navMode[slotOf(h)] === NAV_FLOW).length);
    expect(units.some((h) => w.cols.navMode[slotOf(h)] === NAV_FLOW)).toBe(true);
  });
});

describe('re-forming', () => {
  it('a standing group re-forms where it stands and keeps its facing', () => {
    const w = world();
    const units = cluster(w, 8, 10, 30);
    march(w, units, 20, 0);
    settle(w, units);
    const cx = units.reduce((a, h) => a + px(w, h), 0) / units.length;
    submitCommand(w, 0, { kind: 'formation', units, formation: LINE });
    settle(w, units);
    expect(distinct(units.map((h) => px(w, h)))).toHaveLength(1);
    expect(Math.abs(px(w, units[0]!) - cx)).toBeLessThan(FX_ONE / 4);
    expect(units.every((h) => w.cols.face[slotOf(h)] === 1)).toBe(true);
  });

  it('a marching group re-forms on the way to its goal', () => {
    const w = world();
    const units = cluster(w, 8, 10, 30);
    march(w, units, 40, 0);
    stepN(w, 20);
    submitCommand(w, 0, { kind: 'formation', units, formation: COLUMN });
    settle(w, units);
    // A column marching east: two files abreast (about one gap wide), four ranks deep.
    const spread = (vs: number[]): number => Math.max(...vs) - Math.min(...vs);
    expect(spread(units.map((h) => py(w, h)))).toBeLessThan(FX_ONE + FX_ONE / 4);
    expect(spread(units.map((h) => px(w, h)))).toBeGreaterThan(2 * FX_ONE);
    expect(Math.min(...units.map((h) => px(w, h)))).toBeGreaterThan(fxFromInt(45));
  });

  it('leaves citizens alone', () => {
    const w = world();
    const citizens = cluster(w, 3, 10, 10, CITIZEN);
    const before = citizens.map((h) => [px(w, h), py(w, h)]);
    submitCommand(w, 0, { kind: 'formation', units: citizens, formation: LINE });
    stepN(w, 20);
    expect(citizens.map((h) => [px(w, h), py(w, h)])).toEqual(before);
  });
});

describe('formation state', () => {
  it('encodes the formation with the queue flag; a default move encodes as before', () => {
    const cmds: Command[] = [
      { kind: 'move', units: [1, 2], x: 10, y: 20 },
      { kind: 'move', units: [1, 2], x: 10, y: 20, queue: true },
      { kind: 'attackMove', units: [3], x: 1, y: 2, queue: true, formation: COLUMN },
      { kind: 'move', units: [4], x: 5, y: 6, formation: LINE },
      { kind: 'formation', units: [7, 8], formation: LINE },
    ];
    for (const cmd of cmds) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)).toEqual([cmd, out.length]);
    }
    const plain: number[] = [];
    encodeCommand({ kind: 'move', units: [1], x: 10, y: 20, queue: true }, plain);
    expect(plain.at(-1)).toBe(1);
  });

  it('shows units standing in formation with its facing', () => {
    const w = world();
    const units = cluster(w, 6, 10, 10);
    march(w, units, 0, 30);
    settle(w, units);
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    writeRenderSnapshot(w, 0, out);
    for (const h of units) {
      const meta = out[slotOf(h) * ENT_STRIDE + ENT_META]!;
      expect(metaInFormation(meta)).toBe(true);
      expect(metaFacing(meta)).toBeCloseTo(Math.PI / 2, 5);
    }
  });

  it('survives a snapshot mid-march and continues identically', () => {
    const run = (split: number | null): string => {
      let w = world();
      const units = cluster(w, 12, 5, 5);
      move(w, units, 50, 40, LINE);
      for (let t = 0; t < 600; t++) {
        if (t === split) w = restoreWorld(snapshotWorld(w));
        step(w);
      }
      return hashState(w);
    };
    expect(run(120)).toBe(run(null));
  });
});
