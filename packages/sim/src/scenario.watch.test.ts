import { describe, expect, it } from 'vitest';
import { AGES, POLICE, unitKindIndex } from '@truce-or-war/content';
import { ENT_EXTRA, ENT_HANDLE, ENT_STRIDE, extraAge } from '@truce-or-war/protocol';
import { handleOf } from './ecs/entities.js';
import { createMatch } from './replay.js';
import { POLICE_STATION, stationOf } from './systems/police.js';
import { writeRenderSnapshot } from './view.js';
import { spawnUnit } from './world.js';
import { FX_ONE } from './math/fixed.js';

describe('city watch showcase and looks (decision 0053)', () => {
  it('starts side p in age p with a finished top-tier Guardhouse in its capital', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'watch' });
    for (let p = 0; p < 4; p++) {
      expect(w.sides.age[p]).toBe(p % AGES.length);
      let station = -1;
      for (let s = 0; s < w.entities.highWater; s++) {
        if (w.entities.alive[s] === 1 && w.cols.kind[s] === POLICE_STATION && w.cols.owner[s] === p) station = s;
      }
      expect(station).toBeGreaterThanOrEqual(0);
      expect(w.cols.policeLevel[station]).toBe(POLICE.tiers.length - 1);
      // It belongs to the capital, so the city gets its watch.
      expect(stationOf(w, w.cols.city[station]!)).toBe(station);
    }
  });

  it('shows Guardhouses, officers and citizens in the age look of their side', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'watch' });
    const officer = spawnUnit(w, { kind: unitKindIndex('officer'), owner: 3, x: 20 * FX_ONE, y: 20 * FX_ONE, speed: 0 });
    const out = new Int32Array(w.entities.highWater * ENT_STRIDE + ENT_STRIDE);
    writeRenderSnapshot(w, -1, out);
    const extraOf = (handle: number): number => {
      for (let i = 0; i * ENT_STRIDE < out.length; i++) if (out[i * ENT_STRIDE + ENT_HANDLE] === handle) return out[i * ENT_STRIDE + ENT_EXTRA]!;
      throw new Error('not in the snapshot');
    };
    expect(extraAge(extraOf(officer))).toBe(3);
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && w.cols.kind[s] === POLICE_STATION) expect(extraAge(extraOf(handleOf(w.entities, s)))).toBe(w.cols.owner[s]);
    }
    // Citizens dress by their side's age (decision 0078), not by an upgrade level.
    const citizens = Array.from({ length: w.entities.highWater }, (_, s) => s).filter((s) => w.entities.alive[s] === 1 && w.cols.kind[s] === unitKindIndex('citizen'));
    expect(new Set(citizens.map((s) => w.cols.owner[s])).size).toBe(4);
    for (const s of citizens) expect(extraAge(extraOf(handleOf(w.entities, s)))).toBe(w.cols.owner[s]);
  });
});
