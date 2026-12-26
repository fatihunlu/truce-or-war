import { describe, expect, it } from 'vitest';
import { AGES, CITY_WORKS, RESOURCES } from '@truce-or-war/content';
import { plainNations } from './testing.js';
import { capitalSlot } from './buildings/cities.js';
import { buildingKindIndex, countBuildings } from './buildings/buildings.js';
import { createMatch } from './replay.js';
import { setWorkLevel, workInProgress, workLevel } from './systems/city-works.js';
import { cappedRate, rawRates } from './systems/economy.js';
import { stepN } from './step.js';
import { TICK_RATE } from '@truce-or-war/protocol';

describe('the city showcase (decision 0073)', () => {
  it('starts every side in the last age with the same full city, from no additions to all of them', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'works' });
    plainNations(w);
    const built = (p: number): number => CITY_WORKS.filter((_, k) => workLevel(w, capitalSlot(w, p), k) > 0).length;
    for (let p = 0; p < 4; p++) {
      expect(w.sides.age[p]).toBe(AGES.length - 1);
      for (const [id, n] of [['farm', 6], ['university', 1], ['market', 1], ['culture_center', 1], ['woodcutter_camp', 2], ['mine', 1]] as const) expect(countBuildings(w, p, buildingKindIndex(id)), `${id} of ${p}`).toBe(n);
    }
    expect([0, 1, 2, 3].map(built)).toEqual([0, 2, 4, CITY_WORKS.length]);
    expect([0, 1, 2, 3].map((p) => workInProgress(w, capitalSlot(w, p)).work)).toEqual([-1, 2, 4, -1]);
  });

  // The "before and after" of the v0.6.0 release notes is this city.
  it('shows before and after: the six additions raise a full city by about a tenth', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'works' });
    plainNations(w);
    stepN(w, 60 * TICK_RATE);
    const incomes = (): number[] => {
      const raw = rawRates(w);
      return RESOURCES.map((_, r) => cappedRate(w, raw, 0, r));
    };
    expect(incomes()).toEqual([432, 300, 120, 90, 60, 90, 0]);
    CITY_WORKS.forEach((_, k) => setWorkLevel(w, capitalSlot(w, 0), k, 1));
    expect(incomes()).toEqual([475, 330, 138, 103, 72, 103, 0]);
  });
});
