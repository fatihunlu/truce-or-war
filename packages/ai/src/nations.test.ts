import { describe, expect, it } from 'vitest';
import { NATIONS, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL, buildingKindIndex, createWorld, isAlive, slotOf, spawnBuilding, spawnUnit, step, submitCommand, unitSpeed, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';
import { fielded, leaningOf } from './nations.js';

const nation = (id: string): number => NATIONS.findIndex((n) => n.id === id);
const at = (v: number): number => v * 65536 + 32768;

/** Side 1 (the AI, of `id`) has riders idle beside a farm of side 0, far from its own capital. */
function besideFarm(id: string, riders: number): { w: World; farm: number; units: number[] } {
  const w = createWorld({ seed: 4, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.nation[1] = nation(id);
  w.sides.age[1] = 1;
  const city = (owner: number, x: number): number => {
    const h = spawnBuilding(w, owner, buildingKindIndex('city_center'), x, x, { complete: true });
    w.cols.mask[slotOf(h)] = w.cols.mask[slotOf(h)]! | C_CAPITAL;
    return h;
  };
  const enemy = city(0, 75);
  city(1, 15);
  const farm = spawnBuilding(w, 0, buildingKindIndex('farm'), 50, 50, { complete: true, city: enemy });
  const kind = unitKindIndex('light_cavalry');
  const units = Array.from({ length: riders }, (_, i) => spawnUnit(w, { kind, owner: 1, x: at(44 + (i % 3)), y: at(48 + Math.floor(i / 3)), speed: unitSpeed(w, 1, kind) }));
  submitCommand(w, 1, { kind: 'declareWar', units: [], target: 0 });
  for (let i = 0; i < 12; i++) step(w);
  return { w, farm, units };
}

/** The farm attacked by the AI's thinking in the next two minutes, or not. */
function raids(id: string, riders: number): boolean {
  const { w, farm } = besideFarm(id, riders);
  const ai = new AiPlayer(1, { ...DEFAULT_AI, waveMin: 99 });
  for (let i = 0; i < 20 * 120 && isAlive(w.entities, farm); i++) {
    for (const cmd of ai.think(w)) {
      if (cmd.kind === 'attack' && cmd.target === farm) return true;
      submitCommand(w, 1, cmd);
    }
    step(w);
  }
  return false;
}

describe('AI by nation (decision 0083)', () => {
  it('Mongolian riders burn what they stand beside, in company; other nations ride on', () => {
    expect(raids('mongolia', 6)).toBe(true);
    expect(raids('mongolia', 3)).toBe(false);
    expect(raids('japan', 6)).toBe(false);
  });

  it('razes the building and takes the loot', () => {
    const { w, farm, units } = besideFarm('mongolia', 6);
    const ai = new AiPlayer(1, { ...DEFAULT_AI, waveMin: 99 });
    for (let i = 0; i < 20 * 180 && isAlive(w.entities, farm); i++) {
      for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
      step(w);
    }
    expect(isAlive(w.entities, farm)).toBe(false);
    expect(w.sides.loot[1]).toBeGreaterThan(0);
    expect(units.filter((h) => isAlive(w.entities, h)).length).toBeGreaterThan(0);
  });

  it('values its own special unit from its age on, and leans toward its powers', () => {
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
    w.sides.nation[0] = nation('england');
    const archer = unitKindIndex('archer');
    w.sides.age[0] = 1;
    expect(fielded(w, 0, archer).extra).toBe(0);
    w.sides.age[0] = 2;
    expect(fielded(w, 0, archer).extra).toBeGreaterThan(0);
    expect(leaningOf(w, 0).build['harbor']).toBeGreaterThan(0);
    w.sides.nation[0] = nation('turkiye');
    expect(fielded(w, 0, unitKindIndex('light_cavalry')).extra).toBeGreaterThan(fielded(w, 0, unitKindIndex('spearman')).extra);
    w.sides.nation[0] = nation('mongolia');
    expect(leaningOf(w, 0).waveEveryMilli).toBeLessThan(1000);
    // Each nation's buildings follow its powers: Culture, research, fishing, land.
    for (const [id, building] of [['france', 'culture_center'], ['china', 'library'], ['japan', 'harbor'], ['russia', 'city_center']] as const) {
      w.sides.nation[0] = nation(id);
      expect(leaningOf(w, 0).build[building], id).toBeGreaterThan(0);
    }
    w.sides.nation[0] = nation('germany');
    w.sides.age[0] = 1;
    expect(fielded(w, 0, unitKindIndex('swordsman')).extra).toBeGreaterThan(fielded(w, 0, unitKindIndex('archer')).extra);
  });
});
