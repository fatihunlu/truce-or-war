import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_UPGRADES, UNIT_KINDS } from '@truce-or-war/content';
import { C_BUILDING, C_UNIT } from './ecs/columns.js';
import { buildingKindIndex } from './buildings/buildings.js';
import { createMatch } from './replay.js';
import { atWar } from './sides.js';
import { hashState } from './state.js';
import { stepN } from './step.js';
import type { World } from './world.js';

const alive = (w: World, s: number): boolean => w.entities.alive[s] === 1;
const unitsOf = (w: World, p: number, id: string): number => {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (alive(w, s) && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && UNIT_KINDS[w.cols.kind[s]!]!.id === id) n++;
  return n;
};

describe('the siege scenario (decision 0072)', () => {
  it('puts side 0 in the last age at war, with a top-level Workshop and a column of every engine', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, scenario: 'siege' });
    expect(w.sides.age[0]).toBe(AGES.length - 1);
    expect(atWar(w.sides, 0, 1)).toBe(true);
    let shop = -1;
    for (let s = 0; s < w.entities.highWater; s++) if (alive(w, s) && w.cols.owner[s] === 0 && (w.cols.mask[s]! & C_BUILDING) !== 0 && w.cols.kind[s] !== undefined && w.cols.upPath[s] === 1 && w.cols.upTier[s] === BUILDING_UPGRADES['siege_workshop']![0]!.levels.length) shop = s;
    expect(shop).toBeGreaterThanOrEqual(0);
    for (const [id, n] of [['ram', 2], ['catapult', 2], ['trebuchet', 2], ['siege_cannon', 1], ['field_gun', 1]] as const) expect(unitsOf(w, 0, id), id).toBe(n);
  });

  it('the column\'s engines bring down the outworks and the capital with their own shots, the same on every run', () => {
    const run = (): { shots: number; outworks: number; capital: number; hash: string } => {
      const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, scenario: 'siege' });
      let shots = 0;
      const foe = w.terrain.starts[1]!;
      let heart = -1;
      for (let s = 0; s < w.entities.highWater; s++) if (alive(w, s) && w.cols.owner[s] === 1 && w.cols.kind[s] === buildingKindIndex('city_center') && (w.cols.mask[s]! & C_BUILDING) !== 0) heart = s;
      expect(heart, `a capital at ${foe.x}, ${foe.y}`).toBeGreaterThanOrEqual(0);
      // Until the capital is open to capture; its soldiers take it moments later.
      for (let t = 0; t < 20 * 90 && w.cols.hp[heart]! > 0; t++) {
        const before = w.shots.length;
        stepN(w, 1);
        if (w.shots.length > before) shots++;
      }
      let outworks = 0;
      let capital = -1;
      for (let s = 0; s < w.entities.highWater; s++) {
        if (!alive(w, s) || (w.cols.mask[s]! & C_BUILDING) === 0 || w.cols.owner[s] !== 1) continue;
        if (w.cols.kind[s] === buildingKindIndex('city_center')) capital = w.cols.hp[s]!;
        else outworks++;
      }
      return { shots, outworks, capital, hash: hashState(w) };
    };
    const a = run();
    // Stones and balls were loosed, the tower and the barracks are down, and the capital waits for capture at 0 hit points.
    expect(a.shots).toBeGreaterThan(5);
    expect(a.outworks).toBe(0);
    expect(a.capital).toBe(0);
    expect(run().hash).toBe(a.hash);
  });
});
