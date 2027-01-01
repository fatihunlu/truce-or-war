import { describe, expect, it } from 'vitest';
import { ENT_EXTRA, ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, extraAge, extraAttacking, extraDress, extraEngaged, extraTargetDistance, metaFacing, metaKind, metaOwner } from '@truce-or-war/protocol';
import { slotOf } from './ecs/entities.js';
import { fxFromInt } from './math/fixed.js';
import { passable } from './nav/grid.js';
import { spawnStartingUnits } from './scenario.js';
import { stepN } from './step.js';
import { writeRenderSnapshot } from './view.js';
import { createWorld, spawnUnit } from './world.js';
import { MAP_GEN, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { RELATION_WAR, setRelation } from './sides.js';
import { submitCommand } from './commands.js';

describe('render snapshot', () => {
  it('includes own units and hides enemy units outside the viewer fog', () => {
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
    const mine = spawnUnit(w, { kind: 1, owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: 0 });
    const near = spawnUnit(w, { kind: 2, owner: 1, x: fxFromInt(12), y: fxFromInt(10), speed: 0 });
    const far = spawnUnit(w, { kind: 2, owner: 1, x: fxFromInt(50), y: fxFromInt(50), speed: 0 });
    stepN(w, 1);
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    const count = writeRenderSnapshot(w, 0, out);
    expect(count).toBe(3);
    const at = (h: number) => slotOf(h) * ENT_STRIDE;
    expect(out[at(mine) + ENT_HANDLE]).toBe(mine);
    expect(out[at(mine) + ENT_X]).toBe(fxFromInt(10));
    expect(metaOwner(out[at(mine) + ENT_META]!)).toBe(0);
    expect(metaKind(out[at(mine) + ENT_META]!)).toBe(1);
    expect(out[at(near) + ENT_HANDLE]).toBe(near);
    expect(out[at(far) + ENT_HANDLE]).toBe(0);
  });

  it('shows a fighter engaged with its target between blows, facing it, with the distance (cosmetic)', () => {
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const archer = spawnUnit(w, { kind: unitKindIndex('archer'), owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: 0 });
    const target = spawnUnit(w, { kind: unitKindIndex('citizen'), owner: 1, x: fxFromInt(14), y: fxFromInt(10), speed: 0 });
    submitCommand(w, 0, { kind: 'attack', units: [archer], target });
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    let struck = false;
    let between = false;
    for (let t = 0; t < 80; t++) {
      stepN(w, 1);
      writeRenderSnapshot(w, 0, out);
      const o = slotOf(archer) * ENT_STRIDE;
      const extra = out[o + ENT_EXTRA]!;
      if (!extraEngaged(extra)) continue;
      // Facing +x (toward the target) and about 4 tiles away.
      expect(metaFacing(out[o + ENT_META]!)).toBeCloseTo(0, 1);
      expect(extraTargetDistance(extra)).toBeCloseTo(4, 0);
      if (extraAttacking(extra)) struck = true;
      else between = true;
    }
    expect(struck && between).toBe(true);
  });
});

describe('what a soldier looks like (decision 0086)', () => {
  it('follows its side\'s age for the dress and the levels bought for the gear, whoever looks', () => {
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
    const kind = unitKindIndex('spearman');
    const [mine, theirs] = [0, 1].map((owner) => spawnUnit(w, { kind, owner, x: fxFromInt(10 + owner * 2), y: fxFromInt(10), speed: 0 })) as [number, number];
    w.sides.age[0] = 3;
    w.sides.age[1] = 2;
    w.sides.unitLevel[UNIT_KINDS.length + kind] = 1;
    stepN(w, 1);
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    writeRenderSnapshot(w, 0, out);
    const extra = (h: number): number => out[slotOf(h) * ENT_STRIDE + ENT_EXTRA]!;
    expect([extraDress(extra(mine)), extraAge(extra(mine))]).toEqual([3, 0]);
    expect([extraDress(extra(theirs)), extraAge(extra(theirs))]).toEqual([2, 1]);
  });
});

describe('starting units', () => {
  it('spawns the requested count per side on passable tiles, deterministically', () => {
    const make = () => {
      const w = createWorld({ seed: 8, map: { width: 256, height: 256 }, playerCount: 4, mapGen: MAP_GEN });
      return { w, sides: spawnStartingUnits(w, 125) };
    };
    const { w, sides } = make();
    expect(sides.map((s) => s.length)).toEqual([125, 125, 125, 125]);
    expect(w.entities.count).toBe(500);
    for (const side of sides) {
      for (const h of side) {
        const s = slotOf(h);
        expect(passable(w.nav.grid, w.cols.posX[s]! >> 16, w.cols.posY[s]! >> 16)).toBe(true);
      }
    }
    expect(Array.from(make().w.cols.posX.slice(0, 500))).toEqual(Array.from(w.cols.posX.slice(0, 500)));
  });
});

describe('work flags in the render snapshot', () => {
  it('marks working citizens with the work type and facing toward the building', async () => {
    const { buildingKindIndex, spawnBuilding } = await import('./buildings/buildings.js');
    const { recomputeTerritory } = await import('./systems/territory.js');
    const { submitCommand } = await import('./commands.js');
    const p = await import('@truce-or-war/protocol');
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 1 });
    w.sides.smartCitizens[0] = 0;
    const city = spawnBuilding(w, 0, buildingKindIndex('city_center'), 19, 19, { complete: true });
    recomputeTerritory(w);
    const farm = spawnBuilding(w, 0, buildingKindIndex('farm'), 24, 20, { complete: true, city });
    const site = spawnBuilding(w, 0, buildingKindIndex('market'), 14, 24, { complete: false, city });
    const farmer = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(29), y: fxFromInt(21), speed: 8192 });
    const builder = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(18), y: fxFromInt(25), speed: 8192 });
    const walker = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(30), y: fxFromInt(30), speed: 8192 });
    submitCommand(w, 0, { kind: 'work', units: [farmer], target: farm });
    submitCommand(w, 0, { kind: 'work', units: [builder], target: site });
    submitCommand(w, 0, { kind: 'move', units: [walker], x: fxFromInt(60), y: fxFromInt(60) });
    stepN(w, 120);
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    writeRenderSnapshot(w, 0, out);
    const meta = (h: number) => out[slotOf(h) * ENT_STRIDE + ENT_META]!;
    expect(p.metaFlags(meta(farmer)) & p.META_FLAG_WORKING).toBe(p.META_FLAG_WORKING);
    expect(p.metaWork(meta(farmer))).toBe(p.WORK_FARM);
    expect(p.metaWork(meta(builder))).toBe(p.WORK_BUILD);
    expect(p.metaFlags(meta(walker)) & p.META_FLAG_WORKING).toBe(0);
    // The farmer stands east of the farm, so it faces roughly -x (half a turn).
    const facing = p.metaFacing(meta(farmer));
    expect(Math.abs(facing - Math.PI)).toBeLessThan(Math.PI / 3);
  });
});
