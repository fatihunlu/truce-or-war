import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, BUILDING_UPGRADES, CLERGY, CLERGY_KIND, ECONOMY, UNIT_KINDS, HERO, HERO_KIND, NATIONS, RELIGIONS, STABILITY, buildingNameKey, clergyNameKey, religionOf, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { stepN } from '../step.js';
import { buildingKindIndex, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { createMatch } from '../replay.js';
import { PLAIN_NATION } from '../testing.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { rawRates } from './economy.js';
import { checkTrain, popCap } from './production.js';
import { dealDamage } from './combat.js';
import { findHeroes } from './hero.js';
import { TEMPLE_KIND, bestTempleLevel, clergyArmor, clergyLimit, findClergy, templeFaithMilli, templeLevel, worshippers } from './religion.js';
import { stabilityParts } from './stability.js';
import { assignedWorkers } from './tasks.js';
import { recomputeTerritory } from './territory.js';
import { checkBuildingUpgrade } from './upgrades.js';

const CITY = buildingKindIndex('city_center');
const CITIZEN = unitKindIndex('citizen');
const FAITH = resourceIndex('faith');
const WEALTH = resourceIndex('wealth');
const TEMPLE = BUILDING_KINDS[TEMPLE_KIND]!;
const LEVELS = BUILDING_UPGRADES['temple']![0]!.levels;

function world(age = 0): World {
  const w = createWorld({ seed: 4, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.nation.fill(PLAIN_NATION);
  w.sides.age[0] = age;
  w.sides.smartCitizens.fill(0);
  return w;
}

function citizen(w: World, x: number, y: number): number {
  return spawnUnit(w, { kind: CITIZEN, owner: 0, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, 0, CITIZEN) });
}

/** A capital and a finished temple beside it, with `workers` citizens sent to the temple. */
function withTemple(workers = 4, age = 0): { w: World; city: number; temple: number } {
  const w = world(age);
  const city = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  w.cols.mask[slotOf(city)] = w.cols.mask[slotOf(city)]! | C_CAPITAL;
  w.cols.stability[slotOf(city)] = 60;
  const temple = spawnBuilding(w, 0, TEMPLE_KIND, 26, 19, { complete: true, city });
  if (workers > 0) submitCommand(w, 0, { kind: 'work', units: Array.from({ length: workers }, (_, i) => citizen(w, 25, 16 + i)), target: temple });
  stepN(w, 200);
  return { w, city, temple };
}

describe('Faith and the temple (decision 0084)', () => {
  it('is a resource with no starting stock, and every nation has one of the religions', () => {
    expect(ECONOMY.startingStock.faith).toBe(0);
    for (let n = 0; n < NATIONS.length; n++) expect(RELIGIONS).toContain(religionOf(n));
    expect(religionOf(PLAIN_NATION)).toBeUndefined();
  });

  it('names the temple after the nation’s religion, and keeps the plain name without one', () => {
    for (let n = 0; n < NATIONS.length; n++) expect(buildingNameKey(TEMPLE, n)).toBe(`religion.${religionOf(n)}.temple`);
    expect(buildingNameKey(TEMPLE, PLAIN_NATION)).toBe(TEMPLE.nameKey);
    expect(buildingNameKey(BUILDING_KINDS[CITY]!, 0)).toBe(BUILDING_KINDS[CITY]!.nameKey);
  });

  it('stands once per city, from the Ancient age', () => {
    expect(TEMPLE.perCity).toBe(1);
    const { w } = withTemple(0);
    recomputeTerritory(w);
    expect(checkPlacement(w, 0, TEMPLE_KIND, 14, 24).code).toBe('place.perCityLimit');
  });

  it('brings Faith from its worshippers, at most four of them', () => {
    const one = withTemple(1);
    const rate1 = rawRates(one.w)[FAITH]!;
    expect(rate1).toBeGreaterThan(0);
    const six = withTemple(6);
    expect(assignedWorkers(six.w, six.temple)).toBe(TEMPLE.workers!.max);
    expect(TEMPLE.workers!.max).toBe(4);
    expect(Math.abs(rawRates(six.w)[FAITH]! - rate1 * 4)).toBeLessThanOrEqual(4);
    expect(rawRates(withTemple(0).w)[FAITH]).toBe(0);
  });

  it('brings more Faith with each level', () => {
    const { w, temple } = withTemple(4);
    const base = rawRates(w)[FAITH]!;
    const b = slotOf(temple);
    w.cols.upPath[b] = 1;
    let last = base;
    for (let level = 1; level <= LEVELS.length; level++) {
      w.cols.upTier[b] = level;
      expect(templeLevel(w, b)).toBe(level);
      expect(templeFaithMilli(w, b)).toBe(LEVELS.slice(0, level).reduce((s, l) => s + (l.faithMilli ?? 0), 0));
      const rate = rawRates(w)[FAITH]!;
      expect(rate).toBeGreaterThan(last);
      last = rate;
    }
    // Four levels of 15% each: 60% more, within rounding.
    expect(Math.abs(last - Math.floor((base * (1000 + templeFaithMilli(w, b))) / 1000))).toBeLessThanOrEqual(4);
  });

  it('levels cost Wealth and Faith, one per age, and make the temple sturdier', () => {
    for (const l of LEVELS) {
      expect(l.cost.wealth).toBeGreaterThan(0);
      expect(l.cost.faith).toBeGreaterThan(0);
    }
    const { w, temple } = withTemple(0);
    const b = slotOf(temple);
    const hp0 = maxHp(w, b);
    w.sides.stock[WEALTH] = 0;
    w.sides.stock[FAITH] = 0;
    expect(checkBuildingUpgrade(w, 0, temple, 0)).toBe('upgrade.cannotAfford');
    w.sides.stock[WEALTH] = 5000 * MILLI;
    w.sides.stock[FAITH] = 5000 * MILLI;
    expect(checkBuildingUpgrade(w, 0, temple, 0)).toBe('ok');
    const wealth = w.sides.stock[WEALTH]!;
    const faith = w.sides.stock[FAITH]!;
    submitCommand(w, 0, { kind: 'upgradeBuilding', units: [], building: temple, path: 0 });
    stepN(w, LEVELS[0]!.ticks + 5);
    expect(templeLevel(w, b)).toBe(1);
    expect(w.sides.stock[WEALTH]).toBeLessThan(wealth);
    expect(w.sides.stock[FAITH]).toBeLessThan(faith);
    expect(maxHp(w, b)).toBe(hp0 + LEVELS[0]!.hp!);
    // The second level waits for the Classical age.
    expect(checkBuildingUpgrade(w, 0, temple, 0)).toBe('upgrade.age');
    w.sides.age[0] = 1;
    expect(checkBuildingUpgrade(w, 0, temple, 0)).toBe('ok');
  });

  it('settles its city a little for each worshipper', () => {
    const none = withTemple(0);
    expect(stabilityParts(none.w, slotOf(none.city)).faith).toBe(0);
    const { w, city } = withTemple(4);
    expect(worshippers(w, slotOf(city))).toBe(4);
    const parts = stabilityParts(w, slotOf(city));
    expect(parts.faith).toBeGreaterThan(0);
    expect(parts.faith).toBeLessThanOrEqual(4 * STABILITY.perWorshipper);
  });

  it('tells the side’s best temple', () => {
    const { w, city } = withTemple(0);
    expect(bestTempleLevel(w, 0)).toBe(0);
    const second = spawnBuilding(w, 0, TEMPLE_KIND, 14, 26, { complete: true, city });
    w.cols.upPath[slotOf(second)] = 1;
    w.cols.upTier[slotOf(second)] = 3;
    expect(bestTempleLevel(w, 0)).toBe(3);
    expect(bestTempleLevel(w, 1)).toBe(0);
  });

  it('raises the population limit to 160', () => {
    expect(ECONOMY.maxPopCap).toBe(160);
    const w = world();
    w.sides.popCap[0] = 255;
    expect(popCap(w, 0)).toBe(160);
  });

  it('shows every level of temple in the religion scenario', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, scenario: 'religion' });
    const levels: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === 0 && w.cols.kind[s] === TEMPLE_KIND) levels.push(templeLevel(w, s));
    expect(levels.sort()).toEqual([0, 1, 2, 3, 4]);
    stepN(w, 100);
    expect(rawRates(w)[FAITH]).toBeGreaterThan(0);
  });
});

const SPEARMAN = unitKindIndex('spearman');

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

/** A temple at `level` and, far from it, a wounded spearman of side 0 with its clergy beside it (none if `clergy` is false). */
function field(level = 0, clergy = true): { w: World; temple: number; soldier: number; priest: number } {
  const { w, temple } = withTemple(0);
  const b = slotOf(temple);
  w.cols.upPath[b] = level > 0 ? 1 : 0;
  w.cols.upTier[b] = level;
  const soldier = unit(w, SPEARMAN, 0, 60, 60);
  w.cols.hp[slotOf(soldier)] = 20;
  const priest = clergy ? unit(w, CLERGY_KIND, 0, 62, 60) : 0;
  return { w, temple, soldier, priest };
}

/** Steps through the next healing pulse, and no further one. */
function pulse(w: World): void {
  stepN(w, ((CLERGY.pulseTicks - (w.tick % CLERGY.pulseTicks)) % CLERGY.pulseTicks) + 1);
}

describe('clergy (decision 0084)', () => {
  it('are one unarmed kind, trained at the temple, named by the religion', () => {
    expect(UNIT_KINDS[CLERGY_KIND]!.attack).toBe(0);
    expect(TEMPLE.trains).toEqual(['clergy', 'missionary']);
    for (let n = 0; n < NATIONS.length; n++) expect(clergyNameKey(n)).toBe(`religion.${religionOf(n)}.clergy`);
    expect(clergyNameKey(PLAIN_NATION)).toBe('unit.clergy.name');
  });

  it('heal wounded soldiers nearby in pulses, never past full health', () => {
    const { w, soldier } = field();
    const s = slotOf(soldier);
    pulse(w);
    expect(w.cols.hp[s]).toBe(20 + CLERGY.heal[0]!);
    pulse(w);
    expect(w.cols.hp[s]).toBe(20 + 2 * CLERGY.heal[0]!);
    w.cols.hp[s] = unitMaxHp(w, 0, SPEARMAN) - 1;
    pulse(w);
    expect(w.cols.hp[s]).toBe(unitMaxHp(w, 0, SPEARMAN));
  });

  it('heal nobody without clergy, far away, or of another side', () => {
    const none = field(0, false);
    pulse(none.w);
    expect(none.w.cols.hp[slotOf(none.soldier)]).toBe(20);
    const far = field();
    const s = slotOf(far.soldier);
    far.w.cols.posX[s] = fxFromInt(60 + CLERGY.reachTiles + 4);
    pulse(far.w);
    expect(far.w.cols.hp[s]).toBe(20);
    const other = field();
    other.w.cols.owner[slotOf(other.priest)] = 1;
    pulse(other.w);
    expect(other.w.cols.hp[slotOf(other.soldier)]).toBe(20);
  });

  /** Side 0's spearmen and one of its clergy at (50, 60), a line of side 1 at `enemyX`. */
  function march(enemyX: number): { w: World; army: number[]; priest: number; enemies: number[] } {
    const { w } = withTemple(0);
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const army = Array.from({ length: 8 }, (_, i) => unit(w, SPEARMAN, 0, 50, 57 + i));
    const priest = unit(w, CLERGY_KIND, 0, 48, 60);
    const enemies = Array.from({ length: 6 }, (_, i) => unit(w, SPEARMAN, 1, enemyX, 58 + i));
    for (const e of enemies) w.cols.hp[slotOf(e)] = 400;
    return { w, army, priest, enemies };
  }
  const x = (w: World, h: number): number => w.cols.posX[slotOf(h)]! / FX_ONE;

  it('go along when an army they are with is told to attack, and stay behind the fighting', () => {
    const { w, army, priest, enemies } = march(56);
    submitCommand(w, 0, { kind: 'attack', units: [...army, priest], target: enemies[2]! });
    stepN(w, 160);
    expect(x(w, priest)).toBeGreaterThan(50);
    const front = Math.max(...army.filter((h) => isAlive(w.entities, h)).map((h) => x(w, h)));
    expect(x(w, priest)).toBeLessThan(front - 1);
    expect(isAlive(w.entities, priest)).toBe(true);
  });

  it('do not set out on their own when nobody with them can attack', () => {
    const { w, priest, enemies } = march(56);
    const at = x(w, priest);
    submitCommand(w, 0, { kind: 'attack', units: [priest], target: enemies[2]! });
    stepN(w, 60);
    expect(x(w, priest)).toBe(at);
  });

  it('stop behind a fight on an attack-move, and walk on once it is won', () => {
    const { w, army, priest, enemies } = march(58);
    submitCommand(w, 0, { kind: 'attackMove', units: [...army, priest], x: fxFromInt(75), y: fxFromInt(60) });
    stepN(w, 200);
    expect(x(w, priest)).toBeLessThan(58);
    for (const e of enemies) if (isAlive(w.entities, e)) w.cols.hp[slotOf(e)] = 1;
    stepN(w, 600);
    expect(x(w, priest)).toBeGreaterThan(70);
  });

  it('re-form with the soldiers', () => {
    const { w, army, priest } = march(90);
    submitCommand(w, 0, { kind: 'formation', units: [...army, priest], formation: 1 });
    stepN(w, 3);
    expect(w.cols.face[slotOf(priest)]).toBe(w.cols.face[slotOf(army[0]!)]);
    expect(w.cols.face[slotOf(priest)]).not.toBe(0);
  });

  it('heal less with an enemy close by', () => {
    const { w, soldier } = field();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    const foe = unit(w, CITIZEN, 1, 66, 62);
    w.cols.cooldown[slotOf(foe)] = 60000;
    pulse(w);
    expect(w.cols.hp[slotOf(soldier)]).toBe(20 + CLERGY.healInBattle[0]!);
    expect(CLERGY.healInBattle[0]).toBeLessThan(CLERGY.heal[0]!);
  });

  it('do not heal citizens, engines or ships, and two clergy do not heal twice', () => {
    const { w, soldier } = field();
    const worker = unit(w, CITIZEN, 0, 61, 61);
    w.cols.hp[slotOf(worker)] = 10;
    const ram = unit(w, unitKindIndex('ram'), 0, 61, 59);
    w.cols.hp[slotOf(ram)] = 10;
    unit(w, CLERGY_KIND, 0, 59, 60);
    pulse(w);
    expect(w.cols.hp[slotOf(worker)]).toBe(10);
    expect(w.cols.hp[slotOf(ram)]).toBe(10);
    expect(w.cols.hp[slotOf(soldier)]).toBe(20 + CLERGY.heal[0]!);
  });

  it('grow with the side’s best temple', () => {
    for (let level = 0; level <= 4; level++) {
      const { w, soldier } = field(level);
      pulse(w);
      expect(w.cols.hp[slotOf(soldier)], `level ${level}`).toBe(20 + CLERGY.heal[level]!);
      findClergy(w);
      expect(clergyArmor(w, slotOf(soldier))).toBe(CLERGY.auraArmor[level]);
    }
    expect(CLERGY.heal[4]).toBeGreaterThan(CLERGY.heal[0]!);
    expect(CLERGY.auraArmor[4]).toBeGreaterThan(CLERGY.auraArmor[0]!);
  });

  it('take something off every hit, and with a hero near the larger of the two applies', () => {
    const hit = (level: number, priest: boolean, hero: boolean): number => {
      const { w, soldier } = field(level, priest);
      const s = slotOf(soldier);
      if (hero) unit(w, HERO_KIND, 0, 61, 61);
      w.cols.hp[s] = 100;
      findHeroes(w);
      findClergy(w);
      dealDamage(w, 1, 30, {}, s);
      return 100 - w.cols.hp[s]!;
    };
    const plain = hit(0, false, false);
    expect(hit(0, true, false)).toBe(plain - CLERGY.auraArmor[0]!);
    expect(hit(0, false, true)).toBe(plain - HERO.auraArmor);
    expect(hit(0, true, true)).toBe(plain - Math.max(HERO.auraArmor, CLERGY.auraArmor[0]!));
    expect(hit(4, true, true)).toBe(plain - Math.max(HERO.auraArmor, CLERGY.auraArmor[4]!));
    expect(CLERGY.auraArmor[4]).toBeGreaterThan(HERO.auraArmor);
  });

  it('are kept to one per temple, two for a temple from the third level', () => {
    const { w, temple } = withTemple(0);
    w.sides.stock[FAITH] = 5000 * MILLI;
    w.sides.stock[resourceIndex('food')] = 5000 * MILLI;
    expect(clergyLimit(w, 0)).toBe(CLERGY.perTemple);
    expect(checkTrain(w, 0, temple, CLERGY_KIND)).toBe('ok');
    submitCommand(w, 0, { kind: 'train', units: [], building: temple, unit: CLERGY_KIND, count: 1 });
    stepN(w, 3);
    // The one in training counts.
    expect(checkTrain(w, 0, temple, CLERGY_KIND)).toBe('train.clergyLimit');
    w.cols.upPath[slotOf(temple)] = 1;
    w.cols.upTier[slotOf(temple)] = CLERGY.perGrandTemple.level;
    expect(clergyLimit(w, 0)).toBe(CLERGY.perGrandTemple.count);
    expect(checkTrain(w, 0, temple, CLERGY_KIND)).toBe('ok');
    expect(clergyLimit(w, 1)).toBe(0);
  });
});
