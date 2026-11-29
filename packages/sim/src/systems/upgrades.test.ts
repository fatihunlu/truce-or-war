import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, BUILDING_UPGRADES, RESOURCE_COUNT, UNIT_UPGRADES, unitKindIndex } from '@truce-or-war/content';
import { slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, despawn, spawnUnit, type World } from '../world.js';
import { recomputeTerritory } from './territory.js';
import { unitArmor, unitAttack, unitMaxHp, unitSpeed } from '../units/stats.js';
import { dealDamage } from './combat.js';
import { buildingAttack, buildingLevel, buildingPath, checkBuildingUpgrade, checkUnitUpgrade, unitLevel } from './upgrades.js';

const CITY = buildingKindIndex('city_center');
const BARRACKS = buildingKindIndex('barracks');
const TOWER = buildingKindIndex('tower');
const SPEAR = unitKindIndex('spearman');
const SWORD = unitKindIndex('swordsman');
const SPEAR_LEVELS = UNIT_UPGRADES['spearman']!;
const TOWER_PATHS = BUILDING_UPGRADES['tower']!;
const ARCHERY = TOWER_PATHS.findIndex((p) => p.id === 'archery');
const BOMBARD = TOWER_PATHS.findIndex((p) => p.id === 'bombard');

function base(): { w: World; barracks: number; tower: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  const barracks = spawnBuilding(w, 0, BARRACKS, 24, 19, { complete: true, city: capital });
  const tower = spawnBuilding(w, 0, TOWER, 30, 30, { complete: true });
  recomputeTerritory(w);
  for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 100000 * MILLI;
  return { w, barracks, tower };
}

const stock = (w: World): number[] => Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));

describe('soldier upgrades (decision 0050)', () => {
  it("one level per age from the unit's own age, worked out over time, raising existing units too", () => {
    const { w, barracks } = base();
    const h = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(30), y: fxFromInt(24), speed: unitSpeed(w, 0, SPEAR) });
    const hp0 = unitMaxHp(w, 0, SPEAR);
    const atk0 = unitAttack(w, 0, SPEAR);
    expect(checkUnitUpgrade(w, 0, barracks, SPEAR)).toBe('ok');
    submitCommand(w, 0, { kind: 'upgradeUnit', units: [], building: barracks, unit: SPEAR });
    stepN(w, 3);
    expect(checkUnitUpgrade(w, 0, barracks, SPEAR)).toBe('upgrade.busy');
    stepN(w, SPEAR_LEVELS[0]!.ticks);
    expect(unitLevel(w, 0, SPEAR)).toBe(1);
    expect(unitMaxHp(w, 0, SPEAR)).toBe(hp0 + SPEAR_LEVELS[0]!.hp);
    expect(unitAttack(w, 0, SPEAR)).toBe(atk0 + SPEAR_LEVELS[0]!.attack);
    expect(unitArmor(w, 0, SPEAR)).toBe(SPEAR_LEVELS[0]!.armor);
    // The spearman already in the field got the new hit points too.
    expect(w.cols.hp[slotOf(h)]).toBe(unitMaxHp(w, 0, SPEAR));
    // Level 2 needs the next age.
    expect(checkUnitUpgrade(w, 0, barracks, SPEAR)).toBe('upgrade.age');
    w.sides.age[0] = 1;
    expect(checkUnitUpgrade(w, 0, barracks, SPEAR)).toBe('ok');
  });

  it('a later unit starts its levels in its own age, and only a building that trains it can work them out', () => {
    const { w, barracks } = base();
    expect(checkUnitUpgrade(w, 0, barracks, SWORD)).toBe('upgrade.age');
    w.sides.age[0] = 1;
    expect(checkUnitUpgrade(w, 0, barracks, SWORD)).toBe('ok');
    expect(checkUnitUpgrade(w, 0, barracks, unitKindIndex('light_cavalry'))).toBe('upgrade.notHere');
    expect(checkUnitUpgrade(w, 0, barracks, unitKindIndex('citizen'))).toBe('upgrade.none');
    expect(checkUnitUpgrade(w, 1, barracks, SPEAR)).toBe('upgrade.notHere');
  });

  it('refunds a cancelled level, and one whose building is lost', () => {
    const { w, barracks } = base();
    const before = stock(w);
    submitCommand(w, 0, { kind: 'upgradeUnit', units: [], building: barracks, unit: SPEAR });
    stepN(w, 10);
    expect(stock(w)).not.toEqual(before);
    submitCommand(w, 0, { kind: 'cancelUnitUpgrade', units: [], unit: SPEAR });
    stepN(w, 3);
    expect(stock(w)).toEqual(before);
    submitCommand(w, 0, { kind: 'upgradeUnit', units: [], building: barracks, unit: SPEAR });
    stepN(w, 10);
    despawn(w, barracks);
    stepN(w, 2);
    expect(stock(w)).toEqual(before);
    expect(unitLevel(w, 0, SPEAR)).toBe(0);
  });

  it('armor takes off every hit, and a hit always does at least 1', () => {
    const { w } = base();
    const h = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(30), y: fxFromInt(24), speed: 0 });
    const s = slotOf(h);
    w.sides.unitLevel[SPEAR] = 2;
    const armor = unitArmor(w, 0, SPEAR);
    expect(armor).toBeGreaterThan(0);
    const hp = w.cols.hp[s]!;
    dealDamage(w, 1, armor + 5, {}, s);
    expect(w.cols.hp[s]).toBe(hp - 5);
    dealDamage(w, 1, 1, {}, s);
    expect(w.cols.hp[s]).toBe(hp - 6);
  });
});

describe('tower paths (decision 0051)', () => {
  it('the first level picks a path for good; one level per age', () => {
    const { w, tower } = base();
    const t = slotOf(tower);
    const hp0 = maxHp(w, t);
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: tower, path: ARCHERY });
    stepN(w, 3);
    expect(buildingPath(w, t)).toBe(ARCHERY);
    expect(checkBuildingUpgrade(w, 0, tower, BOMBARD)).toBe('upgrade.otherPath');
    stepN(w, TOWER_PATHS[ARCHERY]!.levels[0]!.ticks);
    expect(buildingLevel(w, t)).toBe(1);
    expect(maxHp(w, t)).toBe(hp0 + TOWER_PATHS[ARCHERY]!.levels[0]!.hp);
    const atk = buildingAttack(w, t)!;
    const base0 = BUILDING_KINDS[TOWER]!.attack!;
    expect(atk.damage).toBe(base0.damage + TOWER_PATHS[ARCHERY]!.levels[0]!.damage);
    expect(atk.rangeTiles).toBe(base0.rangeTiles + TOWER_PATHS[ARCHERY]!.levels[0]!.rangeTiles);
    expect(checkBuildingUpgrade(w, 0, tower, ARCHERY)).toBe('upgrade.age');
    expect(checkBuildingUpgrade(w, 0, tower, BOMBARD)).toBe('upgrade.otherPath');
  });

  it('cancelling the first level frees the path and refunds it', () => {
    const { w, tower } = base();
    const before = stock(w);
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: tower, path: BOMBARD });
    stepN(w, 5);
    submitCommand(w, 0, { kind: 'cancelBuildingUpgrade', units: [], building: tower });
    stepN(w, 3);
    expect(stock(w)).toEqual(before);
    expect(buildingPath(w, slotOf(tower))).toBe(-1);
    expect(checkBuildingUpgrade(w, 0, tower, ARCHERY)).toBe('ok');
  });

  it('a bombard blast also strikes enemy units around its target', () => {
    const { w, tower } = base();
    const t = slotOf(tower);
    w.cols.upPath[t] = BOMBARD + 1;
    w.cols.upTier[t] = 1;
    setRelation(w.sides, 0, 1, RELATION_WAR);
    // Two enemies side by side in reach, a third far from them.
    const a = spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(35), y: fxFromInt(31), speed: 0 });
    const b = spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(35) + fxFromInt(1) / 2, y: fxFromInt(31), speed: 0 });
    const far = spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(30), y: fxFromInt(36), speed: 0 });
    const full = w.cols.hp[slotOf(a)]!;
    stepN(w, 40);
    expect(w.cols.hp[slotOf(a)]).toBeLessThan(full);
    expect(w.cols.hp[slotOf(b)]).toBeLessThan(full);
    expect(w.cols.hp[slotOf(far)]).toBeLessThanOrEqual(full);
    expect(buildingAttack(w, t)!.splashTenths).toBeGreaterThan(0);
  });

  it('levels survive a snapshot, and the commands round-trip', () => {
    const { w, tower, barracks } = base();
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: tower, path: ARCHERY });
    submitCommand(w, 0, { kind: 'upgradeUnit', units: [], building: barracks, unit: SPEAR });
    stepN(w, 20);
    expect(hashState(restoreWorld(snapshotWorld(w)))).toBe(hashState(w));
    for (const cmd of [
      { kind: 'upgradeUnit', units: [], building: 5, unit: 2 },
      { kind: 'cancelUnitUpgrade', units: [], unit: 2 },
      { kind: 'upgradeBuilding', units: [], building: 7, path: 1 },
      { kind: 'cancelBuildingUpgrade', units: [], building: 7 },
    ] as const) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)[0]).toEqual(cmd);
    }
  });
});
