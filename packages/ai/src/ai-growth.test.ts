/** How an AI side grows, over whole stretches of a match. */
import { describe, expect, it } from 'vitest';
import { CLERGY_KIND, RESOURCES, TECHS, resourceIndex } from '@truce-or-war/content';
import { buildingKindIndex, citySlots, countBuildings, type World } from '@truce-or-war/sim';
import { MIN, run } from './testing.js';

const AIS = [1, 2, 3];

describe('scripted opponent: growth', () => {
  it('builds an economy, researches and reaches the Classical age within 8 minutes', () => {
    const libraries = (w: World, p: number): number => countBuildings(w, p, buildingKindIndex('library'));
    const techs = (w: World, p: number): number => w.sides.techs.slice(p * TECHS.length, (p + 1) * TECHS.length).reduce((n, t) => n + t, 0);
    const { w } = run(1, 8, {}, (m) => AIS.every((p) => m.sides.age[p]! >= 1 && libraries(m, p) >= 1 && techs(m, p) >= 2));
    for (const p of AIS) {
      expect(w.sides.age[p], `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(libraries(w, p), `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(techs(w, p), `side ${p}`).toBeGreaterThanOrEqual(2);
      expect(w.sides.smartCitizens[p]).toBe(0); // it assigns its own citizens
    }
  });

  it('builds a Culture Center with artists, a Police Station and a temple with worshippers and clergy (decision 0084)', () => {
    /** What side `p` has of each. */
    const has = (w: World, p: number): Record<string, number> => {
      let clergy = 0;
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === p && w.cols.kind[s] === CLERGY_KIND) clergy++;
      const buildings = ['temple', 'culture_center', 'police_station'].map((id) => [id, countBuildings(w, p, buildingKindIndex(id))] as const);
      return { ...Object.fromEntries(buildings), clergy, faith: w.sides.stock[p * RESOURCES.length + resourceIndex('faith')]! };
    };
    const { w } = run(1, 16, { warAtTick: 40 * MIN }, (m) => AIS.every((p) => Object.values(has(m, p)).every((n) => n > 0)));
    for (const p of AIS) for (const [what, n] of Object.entries(has(w, p))) expect(n, `side ${p} ${what}`).toBeGreaterThan(0);
  }, 60_000);

  it('founds a second city soon after the Classical age, even while it saves for the next one (decision 0081)', () => {
    const { w } = run(1, 12, { warAtTick: 40 * MIN }, (m) => AIS.every((p) => citySlots(m, p).length >= 2));
    for (const p of AIS) expect(citySlots(w, p).length, `side ${p}`).toBeGreaterThanOrEqual(2);
  }, 60_000);
});
