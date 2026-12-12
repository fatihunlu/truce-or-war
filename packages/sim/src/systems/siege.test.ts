import { describe, expect, it } from 'vitest';
import { BUILDING_UPGRADES, RESOURCE_COUNT, SIEGE, UNIT_KINDS, UNIT_UPGRADES, unitKindIndex } from '@truce-or-war/content';
import { handleOf, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { recomputeTerritory } from './territory.js';
import { unitAttack, unitMaxHp, unitRange, unitSpeed } from '../units/stats.js';
import { commandAttack, dealDamage } from './combat.js';
import { checkBuildingUpgrade } from './upgrades.js';
import { checkTrain, frontTicks, train, unitPrice } from './production.js';
import { DEPLOY_PACKING, SIEGE_WORKSHOP_KIND, sideRepairMilli } from './siege.js';

const CITY = buildingKindIndex('city_center');
const BARRACKS = buildingKindIndex('barracks');
const WORKSHOP = SIEGE_WORKSHOP_KIND;
const RAM = unitKindIndex('ram');
const CATAPULT = unitKindIndex('catapult');
const TREBUCHET = unitKindIndex('trebuchet');
const CANNON = unitKindIndex('siege_cannon');
const SCOUT = unitKindIndex('scout');
const SPEAR = unitKindIndex('spearman');
const LIGHT_CAVALRY = unitKindIndex('light_cavalry');
const ARCHER = unitKindIndex('archer');
const WORKS = BUILDING_UPGRADES['siege_workshop']![0]!;

function rich(w: World, players = 2): void {
  for (let p = 0; p < players; p++) for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[p * RESOURCE_COUNT + r] = 100000 * MILLI;
}

/** Side 0's capital with a finished Workshop, in the Classical age. */
function home(): { w: World; capital: number; workshop: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 10, 10, { complete: true });
  const workshop = spawnBuilding(w, 0, WORKSHOP, 15, 10, { complete: true, city: capital });
  recomputeTerritory(w);
  rich(w);
  w.sides.age[0] = 1;
  return { w, capital, workshop };
}

/** Two sides at war on open ground, with an enemy Barracks whose footprint spans tiles 30-32 by 20-22. */
function field(): { w: World; barracks: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  setRelation(w.sides, 0, 1, RELATION_WAR);
  const barracks = spawnBuilding(w, 1, BARRACKS, 30, 20, { complete: true });
  return { w, barracks };
}

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

const hp = (w: World, h: number): number => w.cols.hp[slotOf(h)]!;
const target = (w: World, h: number): number => w.cols.target[slotOf(h)]!;

/** Steps until side 0 has a shot in flight; returns the ticks it took. */
function untilShot(w: World, limit = 400): number {
  for (let i = 1; i <= limit; i++) {
    step(w);
    if (w.shots.length > 0) return i;
  }
  throw new Error('no shot');
}

describe('the Siege Workshop (decision 0072)', () => {
  it('is locked in the first age and opens in the Classical age, one per city', () => {
    const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
    const capital = spawnBuilding(w, 0, CITY, 10, 10, { complete: true });
    recomputeTerritory(w);
    rich(w);
    expect(checkPlacement(w, 0, WORKSHOP, 15, 10).code).toBe('place.age');
    w.sides.age[0] = 1;
    expect(checkPlacement(w, 0, WORKSHOP, 15, 10).code).toBe('ok');
    spawnBuilding(w, 0, WORKSHOP, 15, 10, { complete: true, city: capital });
    expect(checkPlacement(w, 0, WORKSHOP, 15, 15).code).toBe('place.perCityLimit');
  });

  it('trains engines of the age reached, and the Fort trains none', () => {
    const { w, workshop } = home();
    expect(checkTrain(w, 0, workshop, RAM)).toBe('ok');
    expect(checkTrain(w, 0, workshop, CATAPULT)).toBe('ok');
    expect(checkTrain(w, 0, workshop, TREBUCHET)).toBe('train.age');
    expect(checkTrain(w, 0, workshop, CANNON)).toBe('train.age');
    w.sides.age[0] = 3;
    expect(checkTrain(w, 0, workshop, CANNON)).toBe('ok');
    const fort = spawnBuilding(w, 0, buildingKindIndex('fort'), 30, 30, { complete: true });
    expect(checkTrain(w, 0, fort, RAM)).toBe('train.notTrainable');
  });

  it('has no engine limit: population holds engines back', () => {
    const { w, workshop } = home();
    w.sides.popCap[0] = 7;
    expect(train(w, 0, workshop, RAM, 5)).toBe(3);
    expect(checkTrain(w, 0, workshop, RAM)).toBe('train.popCap');
    expect(UNIT_KINDS[RAM]!.pop).toBe(2);
    expect(UNIT_KINDS[CATAPULT]!.pop).toBe(3);
    expect(UNIT_KINDS[TREBUCHET]!.pop).toBe(4);
    expect(UNIT_KINDS[CANNON]!.pop).toBe(4);
  });

  it('levels run one per age from the Classical, speed up training and, at the Arsenal, lower the price here', () => {
    const { w, workshop } = home();
    const ws = slotOf(workshop);
    const base = UNIT_KINDS[RAM]!.trainTicks;
    expect(checkBuildingUpgrade(w, 0, workshop, 0)).toBe('ok');
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: workshop, path: 0 });
    stepN(w, WORKS.levels[0]!.ticks + 5);
    expect(w.cols.upTier[ws]).toBe(1);
    // Level 2 needs the Medieval age.
    expect(checkBuildingUpgrade(w, 0, workshop, 0)).toBe('upgrade.age');
    train(w, 0, workshop, RAM, 1);
    expect(frontTicks(w, ws)).toBe(Math.floor((base * (1000 - WORKS.levels[0]!.trainMilli!)) / 1000));
    const before = unitPrice(w, 0, CATAPULT, workshop);
    w.cols.upTier[ws] = 3;
    const after = unitPrice(w, 0, CATAPULT, workshop);
    expect(after[1]).toBeLessThan(before[1]!);
    expect(after[1]).toBe(Math.floor((before[1]! * 900) / 1000));
    // The discount is the Workshop's own: elsewhere the price stands.
    expect(unitPrice(w, 0, CATAPULT)).toEqual(before);
  });
});

describe('siege engines (decision 0072)', () => {
  it('a ram strikes buildings only: it ignores units and takes no order against one', () => {
    const { w, barracks } = field();
    const ram = unit(w, RAM, 0, 26, 21);
    const scout = unit(w, SCOUT, 1, 27, 21);
    stepN(w, 40);
    expect(target(w, ram)).toBe(0);
    commandAttack(w, 0, [slotOf(ram)], scout);
    expect(target(w, ram)).toBe(0);
    commandAttack(w, 0, [slotOf(ram)], barracks);
    expect(target(w, ram)).toBe(barracks);
    const before = hp(w, barracks);
    stepN(w, 400);
    expect(hp(w, barracks)).toBeLessThan(before);
    expect(hp(w, scout)).toBe(unitMaxHp(w, 1, SCOUT));
  });

  it('an engine takes a building before a nearer unit', () => {
    const { w, barracks } = field();
    const cat = unit(w, CATAPULT, 0, 24, 21);
    unit(w, SCOUT, 1, 20, 21);
    stepN(w, 20);
    expect(target(w, cat)).toBe(barracks);
  });

  it('cannot strike inside its minimum reach', () => {
    const { w } = field();
    const cat = unit(w, CATAPULT, 0, 10, 10);
    const scout = unit(w, SCOUT, 1, 12, 10);
    stepN(w, 120);
    expect(target(w, cat)).toBe(0);
    expect(w.shots.length).toBe(0);
    expect(hp(w, scout)).toBe(unitMaxHp(w, 1, SCOUT));
  });

  it('its shot flies: a unit that steps aside is missed, a building is always hit', () => {
    const { w, barracks } = field();
    const cat = unit(w, CATAPULT, 0, 10, 10);
    const scout = unit(w, SCOUT, 1, 16, 10);
    untilShot(w);
    expect(target(w, cat)).toBe(scout);
    // The scout steps three tiles aside, out of the blast.
    w.cols.posY[slotOf(scout)] = w.cols.posY[slotOf(scout)]! + 3 * FX_ONE;
    stepN(w, UNIT_KINDS[CATAPULT]!.flightTicks!);
    expect(w.shots.length).toBe(0);
    expect(hp(w, scout)).toBe(unitMaxHp(w, 1, SCOUT));

    const { w: w2, barracks: b2 } = field();
    unit(w2, CATAPULT, 0, 24, 21);
    const before = hp(w2, b2);
    untilShot(w2);
    expect(hp(w2, b2)).toBe(before);
    stepN(w2, UNIT_KINDS[CATAPULT]!.flightTicks!);
    expect(hp(w2, b2)).toBe(before - Math.floor((unitAttack(w2, 0, CATAPULT) * UNIT_KINDS[CATAPULT]!.bonus.building!) / 1000));
    expect(barracks).toBeGreaterThan(0);
  });

  it('a unit that stands still where the shot lands takes it in full', () => {
    const { w } = field();
    unit(w, CATAPULT, 0, 10, 10);
    const spear = unit(w, SPEAR, 1, 16, 10);
    w.cols.speed[slotOf(spear)] = 0;
    untilShot(w);
    stepN(w, UNIT_KINDS[CATAPULT]!.flightTicks!);
    expect(hp(w, spear)).toBeLessThan(unitMaxHp(w, 1, SPEAR));
  });

  it('a trebuchet sets up before it shoots, and packs up before it moves', () => {
    const { w } = field();
    const k = UNIT_KINDS[TREBUCHET]!;
    const treb = unit(w, TREBUCHET, 0, 20, 21);
    const ticks = untilShot(w);
    expect(ticks).toBeGreaterThan(k.deployTicks!);
    const s = slotOf(treb);
    expect(w.cols.deploy[s]).toBe(k.deployTicks);
    const x = w.cols.posX[s];
    submitCommand(w, 0, { kind: 'move', units: [treb], x: fxFromInt(10), y: fxFromInt(21) });
    stepN(w, k.packTicks!);
    expect(w.cols.deploy[s]).toBeGreaterThan(DEPLOY_PACKING - 1);
    expect(w.cols.posX[s]).toBe(x);
    stepN(w, 20);
    expect(w.cols.deploy[s]).toBe(0);
    expect(w.cols.posX[s]).toBeLessThan(x!);
  });

  it('a trebuchet reaches further than any defence, and its levels add reach', () => {
    expect(UNIT_KINDS[TREBUCHET]!.rangeMilli).toBeGreaterThan(10000);
    const { w } = field();
    const base = unitRange(w, 0, CATAPULT);
    w.sides.unitLevel[0 * UNIT_KINDS.length + CATAPULT] = 2;
    expect(unitRange(w, 0, CATAPULT)).toBe(base + 2 * UNIT_UPGRADES['catapult']![0]!.rangeTenths! * 100);
    expect(UNIT_UPGRADES['ram']![0]!.rangeTenths).toBeUndefined();
  });

  it('riders and swords break engines; arrows barely scratch them', () => {
    const { w } = field();
    const ram = unit(w, RAM, 0, 10, 10);
    const t = slotOf(ram);
    const full = hp(w, ram);
    dealDamage(w, 1, 10, UNIT_KINDS[LIGHT_CAVALRY]!.bonus, t);
    expect(full - hp(w, ram)).toBe(20);
    const mid = hp(w, ram);
    dealDamage(w, 1, 10, UNIT_KINDS[ARCHER]!.bonus, t);
    expect(mid - hp(w, ram)).toBe(3);
  });

  it('engines do not count toward taking a city', () => {
    const { w } = field();
    const city = spawnBuilding(w, 1, CITY, 40, 40, { complete: true });
    recomputeTerritory(w);
    w.cols.hp[slotOf(city)] = 0;
    for (let i = 0; i < 4; i++) unit(w, RAM, 0, 38 + i, 38);
    stepN(w, 60);
    expect(w.cols.owner[slotOf(city)]).toBe(1);
    unit(w, SPEAR, 0, 38, 44);
    stepN(w, 60);
    expect(w.cols.owner[slotOf(city)]).toBe(0);
  });
});

describe('Siege Works gains for the side (decision 0072)', () => {
  it("the Engineers' Hall mends idle engines on own land only", () => {
    const { w, workshop } = home();
    const ws = slotOf(workshop);
    w.cols.upPath[ws] = 1;
    w.cols.upTier[ws] = 1;
    const ram = unit(w, RAM, 0, 14, 16);
    const away = unit(w, RAM, 0, 55, 55);
    w.cols.hp[slotOf(ram)] = 100;
    w.cols.hp[slotOf(away)] = 100;
    stepN(w, 100);
    expect(hp(w, ram)).toBe(100);
    w.cols.upTier[ws] = 2;
    expect(sideRepairMilli(w, 0)).toBe(WORKS.levels[1]!.repairMilli);
    stepN(w, 200);
    const max = unitMaxHp(w, 0, RAM);
    const perSecond = Math.floor((max * WORKS.levels[1]!.repairMilli! * SIEGE.repairEveryTicks) / (1000 * 20));
    expect(hp(w, ram)).toBeGreaterThanOrEqual(100 + 9 * perSecond);
    expect(hp(w, away)).toBe(100);
  });

  it('the Arsenal gives every engine heavy shot against buildings', () => {
    const run = (tier: number): number => {
      const { w, workshop } = home();
      w.cols.upPath[slotOf(workshop)] = 1;
      w.cols.upTier[slotOf(workshop)] = tier;
      setRelation(w.sides, 0, 1, RELATION_WAR);
      const barracks = spawnBuilding(w, 1, BARRACKS, 40, 40, { complete: true });
      const ram = unit(w, RAM, 0, 39, 41);
      commandAttack(w, 0, [slotOf(ram)], barracks);
      const before = hp(w, barracks);
      stepN(w, 120);
      return before - hp(w, barracks);
    };
    const plain = run(2);
    const heavy = run(3);
    expect(plain).toBeGreaterThan(0);
    expect(heavy * 1000).toBe(plain * (1000 + WORKS.levels[2]!.siegeDamageMilli!));
  });
});

describe('siege determinism (decision 0072)', () => {
  it('a snapshot with shots in flight and an engine setting up restores to the same hash', () => {
    const { w } = field();
    unit(w, CATAPULT, 0, 24, 21);
    const treb = unit(w, TREBUCHET, 0, 20, 23);
    untilShot(w);
    expect(w.shots.length).toBeGreaterThan(0);
    expect(w.cols.deploy[slotOf(treb)]).toBeGreaterThan(0);
    const copy = restoreWorld(snapshotWorld(w));
    expect(hashState(copy)).toBe(hashState(w));
    stepN(w, 200);
    stepN(copy, 200);
    expect(hashState(copy)).toBe(hashState(w));
    expect(handleOf(w.entities, slotOf(treb))).toBe(treb);
  });
});
