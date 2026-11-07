import { describe, expect, it } from 'vitest';
import { COMBAT, UNIT_KINDS, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { capitalSlot, isAssimilating } from '../buildings/cities.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { rawRates } from './economy.js';
import { recomputeTerritory } from './territory.js';

const SPEAR = unitKindIndex('spearman');
const CITIZEN = unitKindIndex('citizen');
const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');

function world(): World {
  const w = createWorld({ seed: 4, map: { width: 96, height: 96 }, playerCount: 3 });
  for (let p = 0; p < 3; p++) w.sides.smartCitizens[p] = 0;
  return w;
}

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

function war(w: World, a: number, b: number): void {
  submitCommand(w, a, { kind: 'declareWar', units: [], target: b });
  stepN(w, 3);
}

/** Side 1's capital at (60, 60) with a farm, territory claimed. */
function enemyCity(w: World): { city: number; farm: number } {
  const city = spawnBuilding(w, 1, CITY, 59, 59, { complete: true });
  w.cols.mask[slotOf(city)] = w.cols.mask[slotOf(city)]! | C_CAPITAL;
  const farm = spawnBuilding(w, 1, FARM, 64, 59, { complete: true, city });
  recomputeTerritory(w);
  return { city, farm };
}

describe('attrition', () => {
  it('wears down units on another side\'s territory, at the configured rate', () => {
    const w = world();
    enemyCity(w);
    const u = unit(w, SPEAR, 0, 55, 60); // inside side 1's borders
    const full = unitMaxHp(w, 0, SPEAR);
    stepN(w, 20 * 10);
    const perSec = Math.max(1, Math.floor((full * COMBAT.attritionPerSecMilli) / 1000));
    expect(w.cols.hp[slotOf(u)]).toBe(full - 10 * perSec);
  });

  it('spares units on own and unowned land, and kills eventually', () => {
    const w = world();
    enemyCity(w);
    const own = unit(w, SPEAR, 1, 55, 60);
    const wild = unit(w, SPEAR, 0, 5, 5);
    const intruder = unit(w, CITIZEN, 0, 56, 60);
    stepN(w, 20 * 200);
    expect(w.cols.hp[slotOf(own)]).toBe(unitMaxHp(w, 1, SPEAR));
    expect(w.cols.hp[slotOf(wild)]).toBe(unitMaxHp(w, 0, SPEAR));
    expect(isAlive(w.entities, intruder)).toBe(false);
  });
});

describe('capture', () => {
  it('needs the city centre at zero hit points', () => {
    const w = world();
    const { city } = enemyCity(w);
    war(w, 0, 1);
    unit(w, SPEAR, 0, 62, 63);
    stepN(w, 40);
    expect(w.cols.owner[slotOf(city)]).toBe(1);
  });

  it('needs war and superior strength in the radius', () => {
    // Attackers west and defenders east of the city: inside the radius, out of each other's sight.
    const w = world();
    const { city } = enemyCity(w);
    w.cols.hp[slotOf(city)] = 0;
    unit(w, SPEAR, 0, 52, 60);
    stepN(w, 40);
    expect(w.cols.owner[slotOf(city)]).toBe(1); // Neutral: no capture

    const w2 = world();
    const c2 = enemyCity(w2).city;
    w2.cols.hp[slotOf(c2)] = 0;
    unit(w2, SPEAR, 0, 52, 60);
    unit(w2, SPEAR, 1, 69, 60);
    unit(w2, SPEAR, 1, 69, 61);
    war(w2, 0, 1);
    stepN(w2, 40);
    expect(w2.cols.owner[slotOf(c2)]).toBe(1); // one soldier against two

    const w3 = world();
    const c3 = enemyCity(w3).city;
    w3.cols.hp[slotOf(c3)] = 0;
    unit(w3, SPEAR, 0, 52, 60);
    unit(w3, SPEAR, 0, 52, 61);
    unit(w3, SPEAR, 1, 69, 60);
    war(w3, 0, 1);
    stepN(w3, 40);
    expect(w3.cols.owner[slotOf(c3)]).toBe(0); // two against one
  });

  it('transfers the city and its buildings, then assimilates', () => {
    const w = world();
    const { city, farm } = enemyCity(w);
    war(w, 0, 1);
    w.cols.hp[slotOf(city)] = 0;
    unit(w, SPEAR, 0, 62, 63);
    unit(w, SPEAR, 0, 63, 63);
    const worker = unit(w, CITIZEN, 1, 64, 61);
    submitCommand(w, 1, { kind: 'work', units: [worker], target: farm });
    stepN(w, 40);
    const c = slotOf(city);
    expect(w.cols.owner[c]).toBe(0);
    expect(w.cols.owner[slotOf(farm)]).toBe(0);
    expect(w.cols.hp[c]).toBeGreaterThan(0);
    expect(w.territory[60 * 96 + 60]).toBe(0);
    expect(isAssimilating(w, slotOf(farm))).toBe(true);
    // The old owner's worker lost its task; the new owner gets nothing while it assimilates.
    expect(w.cols.taskTarget[slotOf(worker)]).toBe(0);
    expect(rawRates(w)[resourceIndex('food')]).toBe(0);
    stepN(w, COMBAT.assimilateTicks + 20);
    expect(isAssimilating(w, slotOf(farm))).toBe(false);
  });

  it('keeps a captured capital as the founder\'s, not the captor\'s own', () => {
    const w = world();
    const { city } = enemyCity(w);
    war(w, 0, 1);
    w.cols.hp[slotOf(city)] = 0;
    unit(w, SPEAR, 0, 62, 63);
    stepN(w, 40);
    expect(w.cols.owner[slotOf(city)]).toBe(0);
    expect(w.cols.origOwner[slotOf(city)]).toBe(1);
    expect(capitalSlot(w, 0)).toBe(-1);
    expect(capitalSlot(w, 1)).toBe(-1);
  });

  it('can be captured by fighting it down', () => {
    const w = world();
    const { city } = enemyCity(w);
    war(w, 0, 1);
    w.cols.hp[slotOf(city)] = 200;
    const army = Array.from({ length: 6 }, (_, i) => unit(w, SPEAR, 0, 50 + i, 70));
    submitCommand(w, 0, { kind: 'attackMove', units: army, x: fxFromInt(60), y: fxFromInt(60) });
    stepN(w, 1500);
    expect(w.cols.owner[slotOf(city)]).toBe(0);
    expect(UNIT_KINDS[SPEAR]!.role).toBe('military');
  });
});
