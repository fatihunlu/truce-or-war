import { describe, expect, it } from 'vitest';
import { AGES, HERO, HERO_HALL_KIND, HERO_KIND, RESOURCE_COUNT, UNIT_KINDS, takesAura, unitKindIndex } from '@truce-or-war/content';
import { buildingKindIndex, buildingSlot, countBuildings, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { buildDigest } from '../digest.js';
import { C_CAPITAL } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { createMatch } from '../replay.js';
import { MILLI, RELATION_WAR, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { unitArmor, unitAttack, unitMaxHp, unitSpeed } from '../units/stats.js';
import { createWorld, despawn, entityAlive, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { dealDamage } from './combat.js';
import { auraAttack, inHeroAura } from './hero.js';
import { cancelTrain, checkTrain, popUsed, queueKinds, train } from './production.js';
import { applyEffects } from './research.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const SPEAR = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const CAVALRY = unitKindIndex('light_cavalry');
const K = UNIT_KINDS[HERO_KIND]!;

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

const hp = (w: World, h: number): number => w.cols.hp[slotOf(h)]!;

/** Side 0 with a capital at (10, 10) and a second city at (34, 10), rich. */
function home(): { w: World; capital: number; town: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 10, 10, { complete: true });
  w.cols.mask[slotOf(capital)]! |= C_CAPITAL;
  const town = spawnBuilding(w, 0, CITY, 40, 10, { complete: true });
  recomputeTerritory(w);
  for (let p = 0; p < 2; p++) for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[p * RESOURCE_COUNT + r] = 5000 * MILLI;
  return { w, capital, town };
}

function withHall(): { w: World; capital: number; hall: number } {
  const { w, capital } = home();
  return { w, capital, hall: spawnBuilding(w, 0, HERO_HALL_KIND, 16, 10, { complete: true, city: capital }) };
}

describe('the Hall of Heroes (decision 0076)', () => {
  it('stands in the capital only, one per side', () => {
    const { w, capital } = home();
    expect(checkPlacement(w, 0, HERO_HALL_KIND, 16, 10).code).toBe('ok');
    expect(checkPlacement(w, 0, HERO_HALL_KIND, 46, 10).code).toBe('place.notCapital');
    const entry = (): string => buildDigest(w, 0, 0).build[HERO_HALL_KIND]!.code;
    expect(entry()).toBe('ok');
    spawnBuilding(w, 0, HERO_HALL_KIND, 16, 10, { complete: false, city: capital });
    expect(checkPlacement(w, 0, HERO_HALL_KIND, 16, 14).code).toBe('place.perCityLimit');
    expect(entry()).toBe('place.perCityLimit');
  });

  it('falls with the capital: the captor gets neither the Hall nor the right to build one there', () => {
    const { w, capital, hall } = withHall();
    train(w, 0, hall, HERO_KIND, 1);
    captureCity(w, slotOf(capital), 1);
    expect(buildingSlot(w, hall)).toBe(-1);
    expect(countBuildings(w, 1, HERO_HALL_KIND)).toBe(0);
    expect(checkPlacement(w, 1, HERO_HALL_KIND, 16, 10).code).toBe('place.notCapital');
    // The side that lost its capital has nowhere to build one, until it takes the capital back.
    expect(checkPlacement(w, 0, HERO_HALL_KIND, 46, 10).code).toBe('place.notCapital');
    expect(buildDigest(w, 0, 0).build[HERO_HALL_KIND]!.code).toBe('place.notCapital');
    captureCity(w, slotOf(capital), 0);
    expect(checkPlacement(w, 0, HERO_HALL_KIND, 16, 10).code).toBe('ok');
  });
});

describe('the hero', () => {
  it('is one per side, the one in training included, and can be trained again once it falls', () => {
    const { w, hall } = withHall();
    const wealth = w.sides.stock[4]!;
    expect(train(w, 0, hall, HERO_KIND, 3)).toBe(1);
    expect(queueKinds(w, slotOf(hall))).toEqual([HERO_KIND]);
    expect(popUsed(w, 0)).toBe(K.pop);
    expect(checkTrain(w, 0, hall, HERO_KIND)).toBe('train.heroLimit');
    cancelTrain(w, 0, hall, 0);
    expect(w.sides.stock[4]).toBe(wealth);
    train(w, 0, hall, HERO_KIND, 1);
    stepN(w, K.trainTicks + 1);
    const hero = buildDigest(w, 0, 0).hero!;
    expect(hero).toMatchObject({ hp: K.hp, maxHp: K.hp, attack: K.attack, armor: 0, steadied: 0, aboard: false });
    expect(checkTrain(w, 0, hall, HERO_KIND)).toBe('train.heroLimit');
    despawn(w, hero.handle);
    expect(buildDigest(w, 0, 0).hero).toBeNull();
    expect(checkTrain(w, 0, hall, HERO_KIND)).toBe('ok');
  });

  it('grows with the age of its side, on the field too, and buys no levels', () => {
    const { w } = home();
    const h = unit(w, HERO_KIND, 0, 20, 20);
    for (let a = 1; a < AGES.length; a++) {
      applyEffects(w, 0, AGES[a]!.effects, () => (w.sides.age[0] = a));
      expect(unitMaxHp(w, 0, HERO_KIND)).toBe(K.hp + a * HERO.perAge.hp);
      expect(hp(w, h)).toBe(unitMaxHp(w, 0, HERO_KIND));
      expect(unitAttack(w, 0, HERO_KIND)).toBe(K.attack + a * HERO.perAge.attack);
      expect(unitArmor(w, 0, HERO_KIND)).toBe(a * HERO.perAge.armor);
    }
  });
});

describe("the hero's aura", () => {
  it('reaches soldiers of its own side within range, and nobody else', () => {
    const { w } = home();
    const hero = unit(w, HERO_KIND, 0, 20, 30);
    const at = (kind: number, owner: number, dx: number): boolean => inHeroAura(w, slotOf(unit(w, kind, owner, 20 + dx, 30)));
    expect(at(SPEAR, 0, HERO.auraTiles)).toBe(true);
    expect(at(SPEAR, 0, HERO.auraTiles + 1)).toBe(false);
    expect(at(CAVALRY, 0, 2)).toBe(true);
    expect(at(SPEAR, 1, 2)).toBe(false);
    for (const id of ['citizen', 'scout', 'ram', 'archer_ship']) expect(at(unitKindIndex(id), 0, 2), id).toBe(false);
    expect(inHeroAura(w, slotOf(hero))).toBe(false);
    expect(buildDigest(w, 0, 0).hero!.steadied).toBe(2);
  });

  it('makes hits heavier and wounds lighter while the hero lives', () => {
    const { w } = home();
    const hero = unit(w, HERO_KIND, 0, 20, 30);
    const s = slotOf(unit(w, SPEAR, 0, 22, 30));
    const base = unitAttack(w, 0, SPEAR);
    expect(auraAttack(w, s, base)).toBe(Math.round((base * (1000 + HERO.auraAttackMilli)) / 1000));
    expect(auraAttack(w, s, base)).toBeGreaterThan(base);
    const before = w.cols.hp[s]!;
    dealDamage(w, 1, 10, {}, s);
    expect(before - w.cols.hp[s]!).toBe(10 - HERO.auraArmor);
    dealDamage(w, 1, 1, {}, s);
    expect(before - w.cols.hp[s]!).toBe(11 - HERO.auraArmor);
    despawn(w, hero);
    expect(auraAttack(w, s, base)).toBe(base);
    dealDamage(w, 1, 10, {}, s);
    expect(before - w.cols.hp[s]!).toBe(21 - HERO.auraArmor);
  });

  it('helps every soldier it can reach: no own soldier is left without a gain by rounding', () => {
    const { w } = home();
    unit(w, HERO_KIND, 0, 20, 30);
    UNIT_KINDS.forEach((k, kind) => {
      if (!takesAura(kind) || k.id === 'rebel') return;
      const s = slotOf(unit(w, kind, 0, 21, 30));
      const base = unitAttack(w, 0, kind);
      expect(auraAttack(w, s, base), k.id).toBeGreaterThan(base);
    });
  });

  it('tells in a fight between equals', () => {
    const fight = (hero: boolean): number => {
      const { w } = home();
      setRelation(w.sides, 0, 1, RELATION_WAR);
      const a = [0, 1, 2, 3].map((i) => unit(w, SPEAR, 0, 24 + i, 40));
      [0, 1, 2, 3].forEach((i) => unit(w, SPEAR, 1, 24 + i, 42));
      // Near enough to help; kept out of the fight itself.
      if (hero) unit(w, HERO_KIND, 0, 24, 35);
      const h = w.entities.highWater - 1;
      for (let t = 0; t < 400; t++) {
        step(w);
        if (hero) {
          w.cols.posY[h] = fxFromInt(35);
          w.cols.cooldown[h] = 100;
        }
      }
      return a.filter((x) => entityAlive(w, x)).length;
    };
    expect(fight(true)).toBeGreaterThan(fight(false));
  });

  it('is not kept in state: a saved battle goes on the same', () => {
    const { w } = home();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    unit(w, HERO_KIND, 0, 24, 38);
    for (let i = 0; i < 4; i++) {
      unit(w, SPEAR, 0, 24 + i, 40);
      unit(w, ARCHER, 1, 24 + i, 44);
    }
    stepN(w, 60);
    const copy = restoreWorld(snapshotWorld(w));
    stepN(w, 200);
    stepN(copy, 200);
    expect(hashState(copy)).toBe(hashState(w));
  });
});

describe('the hero showcase', () => {
  it('gives every side a Hall and a hero with soldiers around it, each in an age of its own', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'heroes' });
    for (let p = 0; p < 4; p++) {
      expect(w.sides.age[p]).toBe(p);
      expect(countBuildings(w, p, HERO_HALL_KIND)).toBe(1);
      expect(buildDigest(w, p, 0).hero!.steadied).toBeGreaterThan(5);
    }
  });
});
