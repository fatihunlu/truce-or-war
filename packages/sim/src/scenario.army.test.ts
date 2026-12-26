import { describe, expect, it } from 'vitest';
import { AGES, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING } from './ecs/columns.js';
import { createMatch } from './replay.js';
import { stepN } from './step.js';
import { unitLevel, unitLevelCount } from './systems/upgrades.js';

describe('the army showcase (decision 0085)', () => {
  it('parades every land unit of every side, each side a level below the last, and has two lines fight', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'army' });
    const count = (p: number, kind: number): number => {
      let n = 0;
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_BUILDING) === 0 && w.cols.owner[s] === p && w.cols.kind[s] === kind) n++;
      return n;
    };
    for (let p = 0; p < 4; p++) {
      expect(w.sides.age[p]).toBe(AGES.length - 1);
      for (const id of ['spearman', 'archer', 'swordsman', 'musketeer', 'light_cavalry', 'heavy_cavalry', 'scout']) {
        const kind = unitKindIndex(id);
        expect(count(p, kind), `${id} of ${p}`).toBeGreaterThanOrEqual(6);
        expect(unitLevel(w, p, kind)).toBe(Math.min(4 - p, unitLevelCount(kind)));
      }
      for (const id of ['ram', 'catapult', 'trebuchet', 'siege_cannon']) expect(count(p, unitKindIndex(id)), `${id} of ${p}`).toBeGreaterThanOrEqual(1);
    }
    const all = (p: number): number => UNIT_KINDS.reduce((n, _, k) => n + count(p, k), 0);
    const before = all(1);
    stepN(w, 30 * TICK_RATE);
    expect(all(1)).toBeLessThan(before);
  });
});
