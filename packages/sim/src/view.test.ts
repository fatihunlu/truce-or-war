import { describe, expect, it } from 'vitest';
import { ENT_HANDLE, ENT_META, ENT_STRIDE, ENT_X, metaKind, metaOwner } from '@truce-or-war/protocol';
import { slotOf } from './ecs/entities.js';
import { fxFromInt } from './math/fixed.js';
import { passable } from './nav/grid.js';
import { spawnStartingUnits } from './scenario.js';
import { stepN } from './step.js';
import { writeRenderSnapshot } from './view.js';
import { createWorld, spawnUnit } from './world.js';
import { MAP_GEN } from '@truce-or-war/content';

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
