import { describe, expect, it } from 'vitest';
import { BUILDING_UPGRADES, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { ENT_EXTRA, ENT_HANDLE, ENT_STRIDE, extraLevel, extraPath } from '@truce-or-war/protocol';
import { C_BUILDING, C_UNIT } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { createMatch } from './replay.js';
import { hashState } from './state.js';
import { stepN } from './step.js';
import { HARBOR_KIND, harborBoats, harborTowers } from './systems/harbor.js';
import { fishersAt } from './systems/fishing.js';
import { cargoOf } from './systems/transport.js';
import { writeRenderSnapshot } from './view.js';
import type { World } from './world.js';

const harborsOf = (w: World, p: number): number[] => {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_BUILDING) !== 0 && w.cols.kind[s] === HARBOR_KIND && w.cols.owner[s] === p) out.push(s);
  return out;
};

describe('the sea scenario (decision 0069)', () => {
  it('gives every side a Harbor, one level lower per side, with its boats at work and a loaded transport', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, map: 'sapphire_isles', scenario: 'harbor' });
    const top = BUILDING_UPGRADES['harbor']![0]!.levels.length;
    const transport = unitKindIndex('transport_ship');
    for (let p = 0; p < 4; p++) {
      const [b] = harborsOf(w, p);
      expect(b, `side ${p}`).toBeDefined();
      expect(w.cols.upTier[b!]).toBe(top - p);
      // Each is in the age that opens this level, with the levels its ships can have there (decision 0086).
      expect(w.sides.age[p]).toBe(top - p - 1);
      expect(w.sides.unitLevel[p * UNIT_KINDS.length + transport]).toBe(top - p);
      expect(harborTowers(w, b!) > 0).toBe(top - p > 0);
      expect(fishersAt(w, handleOf(w.entities, b!))).toBe(harborBoats(w, b!));
      let carried = 0;
      for (let s = 0; s < w.entities.highWater; s++) {
        if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && w.cols.kind[s] === transport) carried += cargoOf(w, handleOf(w.entities, s)).length;
      }
      expect(carried).toBe(3);
    }
  });

  it('shows each Harbor with the look of its level', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, map: 'sapphire_isles', scenario: 'harbor' });
    const out = new Int32Array(w.entities.highWater * ENT_STRIDE + ENT_STRIDE);
    writeRenderSnapshot(w, -1, out);
    for (let p = 0; p < 4; p++) {
      const h = handleOf(w.entities, harborsOf(w, p)[0]!);
      let extra = -1;
      for (let i = 0; i * ENT_STRIDE < out.length; i++) if (out[i * ENT_STRIDE + ENT_HANDLE] === h) extra = out[i * ENT_STRIDE + ENT_EXTRA]!;
      expect(extraLevel(extra), `side ${p}`).toBe(w.cols.upTier[harborsOf(w, p)[0]!]);
      expect(extraPath(extra)).toBe(0);
    }
  });

  it('is the same world from the same seed and runs on', () => {
    const setup = { seed: 2, playerCount: 2, unitsPerSide: 0, map: 'sapphire_isles', scenario: 'harbor' as const };
    const a = createMatch(setup).world;
    const b = createMatch(setup).world;
    expect(hashState(a)).toBe(hashState(b));
    stepN(a, 200);
    stepN(b, 200);
    expect(hashState(a)).toBe(hashState(b));
  });
});
