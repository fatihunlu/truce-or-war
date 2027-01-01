import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, UNIT_KINDS } from '@truce-or-war/content';
import { ENT_STRIDE, ENT_WORKS, FX_ONE, META_FLAG_BUILDING, META_FLAG_CONSTRUCTING, META_FLAG_WORKING, META_WORK_SHIFT, UNIT_HOLDS, UNIT_PATROLS, WORK_INSIDE, packExtra, packMeta } from '@truce-or-war/protocol';
import { ControlGroups, UnitGrid, applyPick, armyOf, attackTarget, centroid, citizenTarget, countByKind, foreignUnitAt, prune, standingOf, unitsInRect, type SnapshotView } from './selection.js';

/** Units as [handle, owner, kind, x, z] in tile units. */
function snap(units: [number, number, number, number, number][]): SnapshotView {
  const ents = new Int32Array(units.length * ENT_STRIDE);
  units.forEach(([h, owner, kind, x, z], i) => {
    ents.set([h, Math.round(x * FX_ONE), Math.round(z * FX_ONE), packMeta(owner, kind, 0)], i * ENT_STRIDE);
  });
  return { ents, count: units.length };
}

const S = snap([
  [101, 0, 1, 10.5, 10.5],
  [102, 0, 1, 11.2, 10.4],
  [103, 0, 2, 30.5, 30.5],
  [201, 1, 1, 10.6, 10.6], // enemy on top of ours
  [0, 0, 1, 12, 12], // empty slot
]);

/** Identity projection: one tile = 10 pixels. */
const toScreen = (x: number, z: number) => ({ x: x * 10, y: z * 10, inFront: true });

describe('police officers', () => {
  const OFFICER = UNIT_KINDS.findIndex((k) => k.role === 'police');
  it('cannot be picked or box-selected', () => {
    const s = snap([[301, 0, OFFICER, 20.5, 20.5], [302, 0, 1, 21, 20.5]]);
    const grid = new UnitGrid(64, 64, 16);
    grid.build(s, 0);
    expect(grid.nearest(20.5, 20.5, 0.4)).toBe(0);
    expect(grid.nearest(21, 20.5, 0.4)).toBe(302);
    expect(unitsInRect(s, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, toScreen)).toEqual([302]);
  });
});

describe('the whole army (decision 0090)', () => {
  const id = (name: string): number => UNIT_KINDS.findIndex((k) => k.id === name);
  const s = snap([
    [1, 0, id('spearman'), 10, 10],
    [2, 0, id('archer'), 90, 90],
    [3, 0, id('citizen'), 11, 10],
    [4, 0, id('scout'), 12, 10],
    [5, 1, id('spearman'), 13, 10],
  ]);
  const screen = { x0: 0, y0: 0, x1: 640, y1: 480 };

  it('is every soldier, on screen or anywhere, without citizens, scouts or other sides', () => {
    expect(armyOf(s, 0, screen, toScreen)).toEqual([1]);
    expect(armyOf(s, 0, null, toScreen)).toEqual([1, 2]);
  });
});

describe('the standing order on the command card (decision 0091)', () => {
  const soldier = UNIT_KINDS.findIndex((k) => k.role === 'military');
  const orders = (...works: number[]): SnapshotView => {
    const view = snap(works.map((_, i) => [i + 1, 0, i === 2 ? 0 : soldier, 10 + i, 10]));
    works.forEach((w, i) => { view.ents[i * ENT_STRIDE + ENT_WORKS] = w; });
    return view;
  };

  it('shows when every selected soldier has it, whatever the citizens with them do', () => {
    expect(standingOf(orders(UNIT_HOLDS, UNIT_HOLDS, 0), 0, new Set([1, 2, 3]))).toBe('hold');
    expect(standingOf(orders(UNIT_PATROLS, UNIT_PATROLS), 0, new Set([1, 2]))).toBe('patrol');
    expect(standingOf(orders(UNIT_HOLDS, UNIT_PATROLS), 0, new Set([1, 2]))).toBeNull();
    expect(standingOf(orders(UNIT_HOLDS, 0), 0, new Set([1, 2]))).toBeNull();
    expect(standingOf(orders(UNIT_HOLDS, 0), 0, new Set([1]))).toBe('hold');
    expect(standingOf(orders(UNIT_HOLDS), 0, new Set())).toBeNull();
  });
});

describe('workers inside a building', () => {
  const inside = packMeta(0, 0, META_FLAG_WORKING | (WORK_INSIDE << META_WORK_SHIFT));
  const ents = new Int32Array(ENT_STRIDE);
  ents.set([401, Math.round(20.5 * FX_ONE), Math.round(20.5 * FX_ONE), inside]);
  const s: SnapshotView = { ents, count: 1 };

  it('cannot be clicked or box-selected, but still count once selected from the panel', () => {
    const grid = new UnitGrid(64, 64, 16);
    grid.build(s, 0);
    expect(grid.nearest(20.5, 20.5, 0.4)).toBe(0);
    expect(unitsInRect(s, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, toScreen)).toEqual([]);
    expect(countByKind(s, 0, new Set([401]))).toEqual([[0, 1]]);
  });
});

describe('click picking', () => {
  it('picks the nearest own unit within the radius and never an enemy', () => {
    const g = new UnitGrid(64, 64, 16);
    g.build(S, 0);
    expect(g.nearest(10.6, 10.6, 1)).toBe(101);
    expect(g.nearest(11.1, 10.4, 1)).toBe(102);
    expect(g.nearest(20, 20, 1)).toBe(0);
    g.build(S, 1);
    expect(g.nearest(10.5, 10.5, 1)).toBe(201);
  });
});

describe('box selection', () => {
  it('selects own units inside the rectangle in any drag direction', () => {
    expect(unitsInRect(S, 0, { x0: 120, y0: 120, x1: 90, y1: 90 }, toScreen)).toEqual([101, 102]);
    expect(unitsInRect(S, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, toScreen)).toEqual([101, 102, 103]);
  });

  it('a box selects clergy and missionaries with the army, not with the citizens (owner request)', () => {
    const kind = (id: string): number => UNIT_KINDS.findIndex((k) => k.id === id);
    const mixed = snap([
      [1, 0, kind('citizen'), 5.5, 5.5],
      [2, 0, kind('spearman'), 6.5, 5.5],
      [3, 0, kind('clergy'), 7.5, 5.5],
      [4, 0, kind('missionary'), 8.5, 5.5],
    ]);
    expect(unitsInRect(mixed, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, toScreen)).toEqual([2, 3, 4]);
    expect(unitsInRect(mixed, 0, { x0: 70, y0: 50, x1: 100, y1: 60 }, toScreen)).toEqual([3, 4]);
  });

  it('a box with soldiers selects only the soldiers; without them it selects the citizens', () => {
    const CITIZEN = UNIT_KINDS.findIndex((k) => k.role === 'citizen');
    const SPEAR = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
    const SCOUT = UNIT_KINDS.findIndex((k) => k.role === 'scout');
    const mixed = snap([
      [1, 0, CITIZEN, 5.5, 5.5],
      [2, 0, SPEAR, 6.5, 5.5],
      [3, 0, CITIZEN, 7.5, 5.5],
      [4, 0, SPEAR, 8.5, 5.5],
      [5, 0, SCOUT, 9.5, 5.5],
    ]);
    const all = { x0: 0, y0: 0, x1: 640, y1: 640 };
    expect(unitsInRect(mixed, 0, all, toScreen)).toEqual([2, 4]);
    expect(unitsInRect(mixed, 0, { x0: 50, y0: 50, x1: 60, y1: 60 }, toScreen)).toEqual([1]);
    expect(unitsInRect(mixed, 0, { x0: 70, y0: 50, x1: 100, y1: 60 }, toScreen)).toEqual([4]);
    expect(unitsInRect(mixed, 0, { x0: 90, y0: 50, x1: 100, y1: 60 }, toScreen)).toEqual([5]);
    // Select-same-type still picks citizens when asked for them.
    expect(unitsInRect(mixed, 0, all, toScreen, CITIZEN)).toEqual([1, 3]);
  });

  it('filters by kind for double-click select-same-type', () => {
    expect(unitsInRect(S, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, toScreen, 2)).toEqual([103]);
  });

  it('ignores points behind the camera', () => {
    expect(unitsInRect(S, 0, { x0: 0, y0: 0, x1: 640, y1: 640 }, (x, z) => ({ x, y: z, inFront: false }))).toEqual([]);
  });
});

describe('selection updates', () => {
  it('replaces, adds, and toggles with Shift', () => {
    const cur = new Set([101]);
    expect([...applyPick(cur, [102], false)]).toEqual([102]);
    expect([...applyPick(cur, [102, 103], true)].sort()).toEqual([101, 102, 103]);
    expect([...applyPick(cur, [101], true)]).toEqual([]);
  });

  it('prunes dead units from selections and control groups', () => {
    expect([...prune(new Set([101, 999]), new Set([101, 102]))]).toEqual([101]);
    const groups = new ControlGroups();
    groups.assign(3, new Set([101, 103]));
    groups.pruneAll(new Set([103]));
    expect([...groups.get(3)]).toEqual([103]);
    expect(groups.get(4).size).toBe(0);
  });

  it('counts selected units by kind and finds their centre', () => {
    const sel = new Set([101, 102, 103, 201]);
    expect(countByKind(S, 0, sel)).toEqual([[1, 2], [2, 1]]);
    const c = centroid(S, 0, new Set([101, 103]))!;
    expect(c.x).toBeCloseTo(20.5, 3);
    expect(centroid(S, 0, new Set([999]))).toBeNull();
  });
});

describe('hovering an own building with citizens selected', () => {
  const CITIZEN = UNIT_KINDS.findIndex((k) => k.role === 'citizen');
  const SOLDIER = UNIT_KINDS.findIndex((k) => k.role !== 'citizen' && k.role !== 'police');
  const CAMP = BUILDING_KINDS.findIndex((k) => k.id === 'woodcutter_camp');
  const BARRACKS = BUILDING_KINDS.findIndex((k) => k.id === 'barracks');

  /** A citizen (1), a soldier (2), and buildings [handle, owner, kind, x, z, flags, hp per mille]. */
  function scene(buildings: [number, number, number, number, number, number, number][]): SnapshotView {
    const rows: number[][] = [
      [1, 5 * FX_ONE, 5 * FX_ONE, packMeta(0, CITIZEN, 0), packExtra(1000, 0, false)],
      [2, 6 * FX_ONE, 5 * FX_ONE, packMeta(0, SOLDIER, 0), packExtra(1000, 0, false)],
      ...buildings.map(([h, owner, kind, x, z, flags, hp]) => [h, x * FX_ONE, z * FX_ONE, packMeta(owner, kind, META_FLAG_BUILDING | flags), packExtra(hp, 0, false)]),
    ];
    const ents = new Int32Array(rows.length * ENT_STRIDE);
    rows.forEach((r, i) => ents.set(r, i * ENT_STRIDE));
    return { ents, count: rows.length };
  }
  const camp = (flags = 0, hp = 1000, owner = 0) => scene([[50, owner, CAMP, 20, 20, flags, hp]]);
  const places = (workers: number) => [{ handle: 50, workers, slots: 5 }];

  it('offers work while the building has a free place, and says when it is full', () => {
    expect(citizenTarget(camp(), 0, new Set([1]), 20, 20, places(2))).toMatchObject({ handle: 50, kind: CAMP, action: 'work', workers: 2, slots: 5 });
    expect(citizenTarget(camp(), 0, new Set([1]), 20, 20, places(5))).toMatchObject({ action: 'full', workers: 5 });
  });

  it('offers building on a foundation and repair on a damaged building, like the simulation', () => {
    expect(citizenTarget(camp(META_FLAG_CONSTRUCTING, 300), 0, new Set([1]), 20, 20, [])).toMatchObject({ action: 'build' });
    expect(citizenTarget(camp(0, 600), 0, new Set([1]), 20, 20, places(5))).toMatchObject({ action: 'repair' });
  });

  it('stays quiet without citizens, off the building, on a building with no work, or on a foreign one', () => {
    expect(citizenTarget(camp(), 0, new Set([2]), 20, 20, places(0))).toBeNull();
    expect(citizenTarget(camp(), 0, new Set(), 20, 20, places(0))).toBeNull();
    expect(citizenTarget(camp(), 0, new Set([1]), 25, 25, places(0))).toBeNull();
    expect(citizenTarget(scene([[60, 0, BARRACKS, 20, 20, 0, 1000]]), 0, new Set([1]), 20, 20, [])).toBeNull();
    expect(citizenTarget(camp(0, 1000, 1), 0, new Set([1]), 20, 20, places(0))).toBeNull();
  });

  it('a mixed selection still offers work to its citizens', () => {
    expect(citizenTarget(camp(), 0, new Set([1, 2]), 20, 20, places(0))).toMatchObject({ action: 'work' });
  });
});

describe('hovering an enemy with soldiers selected', () => {
  const CITIZEN = UNIT_KINDS.findIndex((k) => k.role === 'citizen');
  const SPEAR = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
  const TOWER = BUILDING_KINDS.findIndex((k) => k.id === 'tower');
  const ents = new Int32Array(6 * ENT_STRIDE);
  const at = (x: number) => Math.round(x * FX_ONE);
  ents.set([1, at(5.5), at(5.5), packMeta(0, SPEAR, 0)], 0);
  ents.set([2, at(6.5), at(5.5), packMeta(0, CITIZEN, 0)], ENT_STRIDE);
  ents.set([3, at(10.5), at(10.5), packMeta(1, SPEAR, 0)], 2 * ENT_STRIDE);
  ents.set([4, at(20), at(20), packMeta(1, TOWER, META_FLAG_BUILDING), packExtra(1000, 0, false)], 3 * ENT_STRIDE);
  ents.set([5, at(30.5), at(30.5), packMeta(2, SPEAR, 0)], 4 * ENT_STRIDE);
  const s = { ents, count: 5 };
  const war = (side: number) => side === 1;

  it('offers an attack on an enemy unit or building of a side at war', () => {
    expect(attackTarget(s, 0, new Set([1]), 10.6, 10.4, 0.8, war)).toEqual({ handle: 3, kind: SPEAR, owner: 1, building: false });
    expect(attackTarget(s, 0, new Set([1, 2]), 20.2, 19.8, 0.8, war)).toEqual({ handle: 4, kind: TOWER, owner: 1, building: true });
  });

  it('stays quiet with only citizens, off any enemy, or over a side not at war', () => {
    expect(attackTarget(s, 0, new Set([2]), 10.6, 10.4, 0.8, war)).toBeNull();
    expect(attackTarget(s, 0, new Set([1]), 40, 40, 0.8, war)).toBeNull();
    expect(attackTarget(s, 0, new Set([1]), 30.5, 30.5, 0.8, war)).toBeNull();
  });
});

// Regression (decision 0069): a click on a ship's bow or stern missed it, since a ship is longer than the pick radius.
describe('picking ships', () => {
  const GALLEY = UNIT_KINDS.findIndex((k) => k.id === 'archer_ship');
  const SPEAR = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
  const s = snap([[501, 0, GALLEY, 20.5, 20.5], [502, 0, SPEAR, 30.5, 30.5], [601, 1, GALLEY, 40.5, 40.5]]);

  it('picks an own ship from a click toward its bow, where a soldier would be missed', () => {
    const g = new UnitGrid(64, 64, 16);
    g.build(s, 0);
    expect(g.nearest(21.7, 20.5, 0.9)).toBe(501);
    expect(g.nearest(31.7, 30.5, 0.9)).toBe(0);
  });

  it('targets an enemy ship the same way', () => {
    const t = attackTarget(s, 0, new Set([501]), 41.7, 40.5, 0.9, () => true);
    expect(t?.handle).toBe(601);
  });
});

describe('clicking another side\'s unit (decision 0071)', () => {
  const SPEAR = UNIT_KINDS.findIndex((k) => k.id === 'spearman');
  const TOWER = BUILDING_KINDS.findIndex((k) => k.id === 'tower');
  const at = (x: number) => Math.round(x * FX_ONE);
  const ents = new Int32Array(5 * ENT_STRIDE);
  ents.set([1, at(5.5), at(5.5), packMeta(0, SPEAR, 0)], 0);
  ents.set([2, at(10.5), at(10.5), packMeta(1, SPEAR, 0)], ENT_STRIDE);
  ents.set([3, at(11.3), at(10.5), packMeta(2, SPEAR, 0)], 2 * ENT_STRIDE);
  ents.set([4, at(20.5), at(20.5), packMeta(1, TOWER, META_FLAG_BUILDING)], 3 * ENT_STRIDE);
  ents.set([5, at(30.5), at(30.5), packMeta(1, SPEAR, META_FLAG_WORKING | (WORK_INSIDE << META_WORK_SHIFT))], 4 * ENT_STRIDE);
  const s = { ents, count: 5 };

  it('names the nearest unit of another side, with its side and kind', () => {
    expect(foreignUnitAt(s, 0, 10.6, 10.4, 0.8)).toEqual({ handle: 2, owner: 1, kind: SPEAR });
    expect(foreignUnitAt(s, 0, 11.2, 10.5, 0.8)).toEqual({ handle: 3, owner: 2, kind: SPEAR });
  });

  it('leaves out own units, buildings, units inside and empty ground', () => {
    expect(foreignUnitAt(s, 0, 5.5, 5.5, 0.8)).toBeNull();
    expect(foreignUnitAt(s, 0, 20.5, 20.5, 0.8)).toBeNull();
    expect(foreignUnitAt(s, 0, 30.5, 30.5, 0.8)).toBeNull();
    expect(foreignUnitAt(s, 0, 50, 50, 0.8)).toBeNull();
  });
});
