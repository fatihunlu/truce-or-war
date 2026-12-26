import { describe, expect, it } from 'vitest';
import { AGES, CLERGY_KIND, HERO_KIND, MISSIONARY, MISSIONARY_KIND, NATIONS, UNIT_KINDS, canBeWonOver, missionaryNameKey, religionOf, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { MILLI, MISSION_SLOTS, RELATION_ALLIANCE, RELATION_WAR, RELATION_WIDTH, setRelation } from '../sides.js';
import { PLAIN_NATION } from '../testing.js';
import { formOf, unitMaxHp, unitSpeed } from '../units/stats.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { relationScore } from './diplomacy.js';
import { armyOf, checkGatherIntel, checkWinOver, missionaryLimit, missionsAway, returnOdds } from './missionary.js';
import { checkTrain, popUsed } from './production.js';
import { TEMPLE_KIND } from './religion.js';
import { TASK_WIN_OVER } from './tasks.js';
import { createMatch } from '../replay.js';
import { buildDigest } from '../digest.js';
import { bestTempleLevel } from './religion.js';

const CITY = buildingKindIndex('city_center');
const SPEARMAN = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const MEDIEVAL = AGES.findIndex((a) => a.id === 'medieval');
const nation = (id: string): number => NATIONS.findIndex((n) => n.id === id);

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) });
}

/** Two sides in the Medieval age, each with a capital; side 0 has a temple at `level` and a missionary in the field. */
function world(level = 4): { w: World; temple: number; missionary: number } {
  const w = createWorld({ seed: 7, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.nation.fill(PLAIN_NATION);
  w.sides.smartCitizens.fill(0);
  w.sides.age.fill(MEDIEVAL);
  const home = spawnBuilding(w, 0, CITY, 15, 15, { complete: true });
  w.cols.mask[slotOf(home)] = w.cols.mask[slotOf(home)]! | C_CAPITAL;
  const foe = spawnBuilding(w, 1, CITY, 75, 75, { complete: true });
  w.cols.mask[slotOf(foe)] = w.cols.mask[slotOf(foe)]! | C_CAPITAL;
  const temple = spawnBuilding(w, 0, TEMPLE_KIND, 22, 15, { complete: true, city: home });
  w.cols.upPath[slotOf(temple)] = level > 0 ? 1 : 0;
  w.cols.upTier[slotOf(temple)] = level;
  return { w, temple, missionary: unit(w, MISSIONARY_KIND, 0, 40, 40) };
}

const send = (w: World, missionary: number, target = 1): void => {
  submitCommand(w, 0, { kind: 'gatherIntel', units: [missionary], target });
  stepN(w, 3);
};

const count = (w: World, owner: number, kind: number): number => {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === owner && w.cols.kind[s] === kind) n++;
  return n;
};

describe('missionaries (decision 0084)', () => {
  it('are one unarmed kind from the Medieval age, trained at the temple, named by the religion', () => {
    const k = UNIT_KINDS[MISSIONARY_KIND]!;
    expect([k.attack, k.age]).toEqual([0, 'medieval']);
    for (let n = 0; n < NATIONS.length; n++) expect(missionaryNameKey(n)).toBe(`religion.${religionOf(n)}.missionary`);
    expect(missionaryNameKey(PLAIN_NATION)).toBe('unit.missionary.name');
  });

  it('wait for a temple with a skill to give, then one per temple, those away included', () => {
    const { w, temple, missionary } = world(1);
    w.sides.stock[resourceIndex('faith')] = 5000 * MILLI;
    w.sides.stock[resourceIndex('wealth')] = 5000 * MILLI;
    expect(checkTrain(w, 0, temple, MISSIONARY_KIND)).toBe('train.templeLevel');
    w.cols.upTier[slotOf(temple)] = MISSIONARY.intelLevel;
    expect(missionaryLimit(w, 0)).toBe(MISSIONARY.perTemple);
    // The one in the field fills the temple's place; away on a mission, it still does.
    expect(checkTrain(w, 0, temple, MISSIONARY_KIND)).toBe('train.missionaryLimit');
    send(w, missionary);
    expect(missionsAway(w, 0)).toBe(1);
    expect(checkTrain(w, 0, temple, MISSIONARY_KIND)).toBe('train.missionaryLimit');
  });

  describe('gathering intelligence', () => {
    it('opens at its temple level, on a side that stands and is no ally', () => {
      const shut = world(MISSIONARY.intelLevel - 1);
      expect(checkGatherIntel(shut.w, 0, shut.missionary, 1)).toBe('faith.templeLevel');
      const { w, missionary } = world(MISSIONARY.intelLevel);
      expect(checkGatherIntel(w, 0, missionary, 1)).toBe('ok');
      expect(checkGatherIntel(w, 0, missionary, 0)).toBe('faith.target');
      expect(checkGatherIntel(w, 0, missionary, 5)).toBe('faith.target');
      setRelation(w.sides, 0, 1, RELATION_ALLIANCE);
      expect(checkGatherIntel(w, 0, missionary, 1)).toBe('faith.target');
      expect(checkGatherIntel(w, 1, missionary, 0)).toBe('faith.notMissionary');
    });

    it('takes the missionary off the map, and brings it back with a report in its time', () => {
      for (const level of [2, 3, 4]) {
        const { w, missionary } = world(level);
        for (let i = 0; i < 12; i++) unit(w, SPEARMAN, 1, 70 + (i % 4), 70 + Math.floor(i / 4));
        const pop = popUsed(w, 0);
        send(w, missionary);
        expect(isAlive(w.entities, missionary)).toBe(false);
        expect(count(w, 0, MISSIONARY_KIND)).toBe(0);
        // Away, it keeps its place in the population, so it never comes back past the limit.
        expect(popUsed(w, 0)).toBe(pop);
        // Sure to come back, for this test.
        w.sides.missionOdds.fill(1000);
        const away = MISSIONARY.intelTicks[level]!;
        stepN(w, away - 10);
        expect(count(w, 0, MISSIONARY_KIND), `level ${level}`).toBe(0);
        stepN(w, 15);
        expect(count(w, 0, MISSIONARY_KIND), `level ${level}`).toBe(1);
        expect(missionsAway(w, 0)).toBe(0);
        expect(w.sides.intelAt[1]).toBeGreaterThan(0);
        expect(w.sides.intelSoldiers[1]).toBe(12);
        expect(w.sides.intelStrength[1]).toBe(armyOf(w, 1).strength);
        expect(w.sides.intelAge[1]).toBe(MEDIEVAL);
      }
      expect(MISSIONARY.intelTicks[4]).toBeLessThan(MISSIONARY.intelTicks[2]!);
    });

    it('comes back more often with a better temple and a lead in ages, less often from a large army', () => {
      const odds = (level: number, lead: number, soldiers: number): number => {
        const { w } = world(level);
        w.sides.age[1] = MEDIEVAL - lead;
        for (let i = 0; i < soldiers; i++) unit(w, SPEARMAN, 1, 60 + (i % 10), 60 + Math.floor(i / 10));
        return returnOdds(w, 0, 1);
      };
      const b = MISSIONARY.back;
      expect(odds(2, 0, 0)).toBe(b.base);
      expect(odds(4, 0, 0)).toBe(b.base + 2 * b.perLevel);
      expect(odds(2, 1, 0)).toBe(b.base + b.perAgeLead);
      expect(odds(2, -1, 0)).toBe(b.base - b.perAgeLead);
      expect(odds(2, 0, b.freeSoldiers)).toBe(b.base);
      expect(odds(2, 0, b.freeSoldiers + 20)).toBe(b.base - 20 * b.perSoldier);
      expect(odds(2, 0, 200)).toBeGreaterThanOrEqual(b.min);
      expect(odds(4, 2, 0)).toBeLessThanOrEqual(b.max);
    });

    it('when caught, is lost: the target is told and relations drop, and no report comes', () => {
      const { w, missionary } = world(2);
      const before = relationScore(w.sides, 0, 1);
      send(w, missionary);
      w.sides.missionOdds.fill(0);
      stepN(w, MISSIONARY.intelTicks[2]! + 5);
      expect(count(w, 0, MISSIONARY_KIND)).toBe(0);
      expect(missionsAway(w, 0)).toBe(0);
      expect(w.sides.intelAt[1]).toBe(0);
      expect([w.sides.caughtFrom[1], w.sides.caughtSeq[1]]).toEqual([1, 1]);
      expect([w.sides.lostTo[0], w.sides.lostSeq[0]]).toEqual([2, 1]);
      expect(relationScore(w.sides, 0, 1)).toBe(Math.max(-100, before - MISSIONARY.relationDrop));
    });

    it('draws the outcome from the seeded stream: the same match, the same outcome', () => {
      const outcome = (): number[] => {
        const results: number[] = [];
        for (let i = 0; i < 6; i++) {
          const { w, missionary } = world(2);
          stepN(w, i * 7);
          send(w, missionary);
          stepN(w, MISSIONARY.intelTicks[2]! + 5);
          results.push(w.sides.intelAt[1]! > 0 ? 1 : 0);
        }
        return results;
      };
      expect(outcome()).toEqual(outcome());
      expect(MISSION_SLOTS).toBeGreaterThanOrEqual(4);
      expect(RELATION_WIDTH).toBeGreaterThan(1);
    });
  });

  describe('winning over', () => {
    /** Side 0's missionary beside a soldier of side 1, at war. */
    function duel(level = 4, kind = SPEARMAN): { w: World; missionary: number; soldier: number } {
      const { w, missionary } = world(level);
      setRelation(w.sides, 0, 1, RELATION_WAR);
      const soldier = unit(w, kind, 1, 43, 40);
      w.cols.cooldown[slotOf(soldier)] = 60000;
      return { w, missionary, soldier };
    }
    const start = (w: World, missionary: number, soldier: number): void => {
      submitCommand(w, 0, { kind: 'winOver', units: [missionary], target: soldier });
      stepN(w, 3);
    };

    it('opens at its temple level, at war only, and not on heroes, engines, ships, clergy or missionaries', () => {
      const shut = duel(MISSIONARY.winOverLevel - 1);
      expect(checkWinOver(shut.w, 0, shut.missionary, shut.soldier)).toBe('faith.templeLevel');
      const { w, missionary, soldier } = duel();
      expect(checkWinOver(w, 0, missionary, soldier)).toBe('ok');
      setRelation(w.sides, 0, 1, 0);
      expect(checkWinOver(w, 0, missionary, soldier)).toBe('faith.notAtWar');
      setRelation(w.sides, 0, 1, RELATION_WAR);
      for (const kind of [HERO_KIND, unitKindIndex('ram'), unitKindIndex('war_galley'), CLERGY_KIND, MISSIONARY_KIND, unitKindIndex('citizen')]) {
        if (kind < 0) continue;
        expect(canBeWonOver(kind), UNIT_KINDS[kind]!.id).toBe(false);
      }
      expect(checkWinOver(w, 0, missionary, unit(w, HERO_KIND, 1, 44, 41))).toBe('faith.cannotWinOver');
    });

    it('walks up, stands near the soldier for its time, and the soldier changes sides', () => {
      for (const level of [3, 4]) {
        const { w, missionary, soldier } = duel(level);
        start(w, missionary, soldier);
        expect(w.cols.task[slotOf(missionary)]).toBe(TASK_WIN_OVER);
        stepN(w, MISSIONARY.winOverTicks[level]! - 20);
        expect(w.cols.owner[slotOf(soldier)], `level ${level}`).toBe(1);
        stepN(w, 40);
        expect(w.cols.owner[slotOf(soldier)], `level ${level}`).toBe(0);
        expect(w.sides.wonOver[0]).toBe(1);
        expect(w.sides.wonAway[1]).toBe(1);
        // Then it must wait before the next.
        const next = unit(w, SPEARMAN, 1, 42, 42);
        w.cols.cooldown[slotOf(next)] = 60000;
        expect(checkWinOver(w, 0, missionary, next)).toBe('faith.wait');
        stepN(w, MISSIONARY.waitTicks);
        expect(checkWinOver(w, 0, missionary, next)).toBe('ok');
      }
      expect(MISSIONARY.winOverTicks[4]).toBeLessThan(MISSIONARY.winOverTicks[3]!);
    });

    it('told to attack and to win over, as a right click does: goes to win over if it can, else along with the army', () => {
      for (const level of [0, MISSIONARY.winOverLevel]) {
        const { w, missionary } = world(level);
        setRelation(w.sides, 0, 1, RELATION_WAR);
        const spear = unitKindIndex('spearman');
        const friend = unit(w, spear, 0, 41, 40);
        const enemy = unit(w, spear, 1, 46, 40);
        submitCommand(w, 0, { kind: 'attack', units: [friend, missionary], target: enemy });
        submitCommand(w, 0, { kind: 'winOver', units: [missionary], target: enemy });
        stepN(w, 5);
        const s = slotOf(missionary);
        expect(w.cols.task[s] === TASK_WIN_OVER).toBe(level >= MISSIONARY.winOverLevel);
        stepN(w, 30);
        expect(w.cols.posX[s]).toBeGreaterThan(fxFromInt(41));
      }
    });

    it('goes at half speed with an enemy clergy beside the soldier', () => {
      const { w, missionary, soldier } = duel(4);
      unit(w, CLERGY_KIND, 1, 44, 41);
      start(w, missionary, soldier);
      stepN(w, MISSIONARY.winOverTicks[4]! + 20);
      expect(w.cols.owner[slotOf(soldier)]).toBe(1);
      stepN(w, MISSIONARY.winOverTicks[4]!);
      expect(w.cols.owner[slotOf(soldier)]).toBe(0);
    });

    it('breaks off when the soldier walks away once begun', () => {
      const { w, missionary, soldier } = duel(3);
      start(w, missionary, soldier);
      stepN(w, 40);
      w.cols.posX[slotOf(soldier)] = fxFromInt(60);
      stepN(w, 2);
      expect(w.cols.task[slotOf(missionary)]).toBe(0);
      stepN(w, MISSIONARY.winOverTicks[3]!);
      expect(w.cols.owner[slotOf(soldier)]).toBe(1);
    });

    it('gives a special unit the new side’s form, its wounds within the new full health', () => {
      const { w, missionary } = world(4);
      w.sides.nation[1] = nation('england');
      setRelation(w.sides, 0, 1, RELATION_WAR);
      const bowman = unit(w, ARCHER, 1, 43, 40);
      w.cols.cooldown[slotOf(bowman)] = 60000;
      expect(formOf(w, 1, ARCHER)?.id).toBe('longbowman');
      expect(formOf(w, 0, ARCHER)?.id).toBe('archer');
      start(w, missionary, bowman);
      stepN(w, MISSIONARY.winOverTicks[4]! + 20);
      expect(w.cols.owner[slotOf(bowman)]).toBe(0);
      expect(w.cols.hp[slotOf(bowman)]).toBeLessThanOrEqual(unitMaxHp(w, 0, ARCHER));
    });
  });

  it('stand two to a side in the religion scenario, the temples high enough for both skills', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, scenario: 'religion' });
    for (const p of [0, 1]) {
      expect(count(w, p, MISSIONARY_KIND), `side ${p}`).toBe(2);
      expect(bestTempleLevel(w, p)).toBeGreaterThanOrEqual(MISSIONARY.winOverLevel);
    }
  });

  it('show in the digest: the chance to come back, missions on the way and the report (decision 0084)', () => {
    const { w, missionary } = world(2);
    const before = buildDigest(w, 0, -1);
    const rival = before.sides.find((x) => x.player === 1)!;
    expect(rival.intelCode).toBe('ok');
    expect(rival.intelOdds).toBe(returnOdds(w, 0, 1));
    expect(rival.intel).toBeNull();
    send(w, missionary);
    expect(buildDigest(w, 0, -1).faith.missions).toEqual([{ target: 1, seconds: expect.any(Number) }]);
    w.sides.missionOdds.fill(1000);
    stepN(w, MISSIONARY.intelTicks[2]! + 5);
    const after = buildDigest(w, 0, -1);
    expect(after.faith.missions).toEqual([]);
    expect(after.sides.find((x) => x.player === 1)!.intel).toMatchObject({ soldiers: 0, age: MEDIEVAL });
  });
});
