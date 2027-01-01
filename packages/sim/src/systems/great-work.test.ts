import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, GREAT_WORK_CHOICES, GREAT_WORK_KIND, RESOURCES, RESOURCE_COUNT, VICTORY, unitKindIndex, type ResourceId } from '@truce-or-war/content';
import { INPUT_DELAY_TICKS, TICK_RATE, greatWorkBuilt, greatWorkChoice, greatWorkStood, ENT_HANDLE, ENT_STRIDE, ENT_WORKS } from '@truce-or-war/protocol';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { handleOf, slotOf } from '../ecs/entities.js';
import { buildingKindIndex, countBuildings, removeBuilding, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { buildDigest } from '../digest.js';
import { createMatch } from '../replay.js';
import { GREAT_WORK_LEFT } from '../scenario.js';
import { MILLI } from '../sides.js';
import { restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { tileCenter } from '../nav/grid.js';
import { unitSpeed } from '../units/stats.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { isVisible } from './fog.js';
import { recomputeTerritory } from './territory.js';
import { hasWon, matchWinner, scoreOf, victoryReason } from './victory.js';

const CITY = buildingKindIndex('city_center');
const CITIZEN = unitKindIndex('citizen');
const LAST = AGES.length - 1;

interface Options {
  readonly sides?: number;
  readonly teams?: readonly number[];
  readonly victories?: readonly string[];
}

function world(o: Options = {}): World {
  const w = createWorld({ seed: 6, map: { width: 96, height: 96 }, playerCount: o.sides ?? 2, ...(o.teams ? { teams: o.teams } : {}), ...(o.victories ? { victories: o.victories } : {}) });
  const at = [[14, 14], [74, 74], [14, 74], [74, 14]] as const;
  for (let p = 0; p < w.playerCount; p++) {
    const h = spawnBuilding(w, p, CITY, at[p]![0], at[p]![1], { complete: true });
    w.cols.mask[slotOf(h)] = w.cols.mask[slotOf(h)]! | C_CAPITAL;
    w.sides.age[p] = LAST;
    for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[p * RESOURCE_COUNT + r] = 4000 * MILLI;
  }
  recomputeTerritory(w);
  return w;
}

function capitalOf(w: World, p: number): number {
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_CAPITAL) !== 0 && w.cols.origOwner[s] === p) return s;
  return -1;
}

/** A finished Great Work beside the capital of `p`. */
function greatWork(w: World, p: number, choice = 0): number {
  const city = capitalOf(w, p);
  const h = spawnBuilding(w, p, GREAT_WORK_KIND, w.cols.tileX[city]!, w.cols.tileY[city]! + 7, { complete: true, city: handleOf(w.entities, city) });
  w.cols.greatWork[slotOf(h)] = choice + 1;
  return h;
}

function crew(w: World, p: number, x: number, y: number, n = 6): number[] {
  return Array.from({ length: n }, (_, i) => spawnUnit(w, { kind: CITIZEN, owner: p, x: tileCenter(x + i), y: tileCenter(y), speed: unitSpeed(w, p, CITIZEN) }));
}

/** Lets a command that was just given take effect. */
const order = (w: World): void => stepN(w, INPUT_DELAY_TICKS + 1);

const stock = (w: World, p: number, r: ResourceId): number => Math.floor(w.sides.stock[p * RESOURCE_COUNT + RESOURCES.indexOf(r)]! / MILLI);

describe('a Great Work (decision 0092)', () => {
  it('is built by citizens as the one that was chosen, at the price of Culture, Faith and materials', () => {
    const w = world();
    const units = crew(w, 0, 14, 20);
    const culture = stock(w, 0, 'culture');
    submitCommand(w, 0, { kind: 'build', units, building: GREAT_WORK_KIND, tileX: 14, tileY: 21, choice: 2 });
    order(w);
    expect(countBuildings(w, 0, GREAT_WORK_KIND)).toBe(1);
    expect(culture - stock(w, 0, 'culture')).toBe(BUILDING_KINDS[GREAT_WORK_KIND]!.cost.culture);
    const [begun] = buildDigest(w, 1, 0).match.greatWorks;
    // The others are told at once, but not where until they have seen the place.
    expect(begun).toMatchObject({ owner: 0, choice: 2, seconds: 0, tileX: -1, tileY: -1 });
    expect(begun!.builtMilli).toBeLessThan(1000);
    stepN(w, 110 * TICK_RATE);
    const [done] = buildDigest(w, 1, 0).match.greatWorks;
    expect(done).toMatchObject({ owner: 0, choice: 2, builtMilli: 1000 });
    expect(done!.tileX).toBeGreaterThan(0);
    expect(done!.seconds).toBeGreaterThan(0);
  });

  it('takes an unknown choice for the first', () => {
    for (const choice of [GREAT_WORK_CHOICES, -1, 0.5]) {
      const w = world();
      submitCommand(w, 0, { kind: 'build', units: crew(w, 0, 14, 20, 1), building: GREAT_WORK_KIND, tileX: 14, tileY: 21, choice });
      order(w);
      expect(buildDigest(w, 0, 0).match.greatWorks[0]!.choice).toBe(0);
    }
  });

  it('keeps its choice through a replay', () => {
    const cmd = { kind: 'build', units: [7], building: GREAT_WORK_KIND, tileX: 3, tileY: 4, choice: 2 } as const;
    const farm = { kind: 'build', units: [7], building: 1, tileX: 3, tileY: 4 } as const;
    for (const c of [cmd, farm]) {
      const out: number[] = [];
      encodeCommand(c, out);
      expect(decodeCommand(out, 0)).toEqual([c, out.length]);
    }
  });

  it('wins once it has stood four minutes', () => {
    expect(VICTORY.greatWorkHoldTicks).toBe(4 * 60 * TICK_RATE);
    const w = world();
    greatWork(w, 1);
    stepN(w, VICTORY.greatWorkHoldTicks - 40);
    expect(matchWinner(w)).toBe(-1);
    stepN(w, 80);
    expect(matchWinner(w)).toBe(1);
    expect(victoryReason(w, 1)).toBe('culture');
    expect(buildDigest(w, 0, 0).match).toMatchObject({ winner: 1, winners: [1], reason: 'culture' });
  });

  it('does not count while it is being built', () => {
    const w = world();
    const s = slotOf(greatWork(w, 0));
    w.cols.mask[s] = w.cols.mask[s]! & ~C_COMPLETE;
    stepN(w, 200);
    expect(w.cols.holdTicks[s]).toBe(0);
  });

  it('is gone with its count when destroyed, and any of the three may be begun again', () => {
    const w = world();
    const h = greatWork(w, 0, 1);
    stepN(w, 1000);
    expect(checkPlacement(w, 0, GREAT_WORK_KIND, 22, 14).code).toBe('place.onePerSide');
    removeBuilding(w, h);
    expect(buildDigest(w, 0, 0).match.greatWorks).toEqual([]);
    expect(checkPlacement(w, 0, GREAT_WORK_KIND, 22, 14).code).toBe('ok');
    const again = greatWork(w, 0, 2);
    expect(w.cols.holdTicks[slotOf(again)]).toBe(0);
    stepN(w, VICTORY.greatWorkHoldTicks - 100);
    expect(matchWinner(w)).toBe(-1);
  });

  it('falls with its city instead of going to the captor', () => {
    const w = world({ victories: ['culture'] });
    greatWork(w, 1);
    stepN(w, 400);
    captureCity(w, capitalOf(w, 1), 0);
    expect(countBuildings(w, 0, GREAT_WORK_KIND)).toBe(0);
    expect(countBuildings(w, 1, GREAT_WORK_KIND)).toBe(0);
    stepN(w, VICTORY.greatWorkHoldTicks);
    expect(matchWinner(w)).toBe(-1);
  });

  it('opens in the last age, and only where the match is played for Culture', () => {
    const w = world();
    w.sides.age[0] = LAST - 1;
    expect(checkPlacement(w, 0, GREAT_WORK_KIND, 14, 21).code).toBe('place.age');
    const conquest = world({ victories: ['conquest'] });
    expect(checkPlacement(conquest, 0, GREAT_WORK_KIND, 14, 21).code).toBe('place.victoryOff');
    expect(buildDigest(conquest, 0, 0).build.some((b) => b.building === GREAT_WORK_KIND)).toBe(false);
    expect(buildDigest(w, 0, 0).build.some((b) => b.building === GREAT_WORK_KIND)).toBe(true);
  });

  it('costs Culture without taking any score', () => {
    const w = world();
    w.sides.earned[RESOURCES.indexOf('culture')] = 3000 * MILLI;
    const before = scoreOf(w, 0).culture;
    submitCommand(w, 0, { kind: 'build', units: crew(w, 0, 14, 20, 1), building: GREAT_WORK_KIND, tileX: 14, tileY: 21 });
    order(w);
    expect(countBuildings(w, 0, GREAT_WORK_KIND)).toBe(1);
    expect(scoreOf(w, 0).culture).toBeGreaterThanOrEqual(before);
  });

  it('is seen by every side once finished, wherever it stands', () => {
    const w = world();
    const s = slotOf(greatWork(w, 1));
    w.cols.mask[s] = w.cols.mask[s]! & ~C_COMPLETE;
    const x = w.cols.tileX[s]! + 2;
    const y = w.cols.tileY[s]! + 2;
    stepN(w, 40);
    expect(isVisible(w, 0, x, y)).toBe(false);
    w.cols.mask[s] = w.cols.mask[s]! | C_COMPLETE;
    stepN(w, 40);
    expect(isVisible(w, 0, x, y)).toBe(true);
  });

  it('tells the renderer which one it is, how far it is built and how long it has stood', () => {
    const w = world();
    const h = greatWork(w, 0, 2);
    const s = slotOf(h);
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    const word = (): number => {
      writeRenderSnapshot(w, 0, out);
      expect(out[s * ENT_STRIDE + ENT_HANDLE]).toBe(h);
      return out[s * ENT_STRIDE + ENT_WORKS]!;
    };
    w.cols.holdTicks[s] = VICTORY.greatWorkHoldTicks / 4;
    expect([greatWorkChoice(word()), greatWorkBuilt(word()), greatWorkStood(word())]).toEqual([2, 1000, 250]);
    w.cols.mask[s] = w.cols.mask[s]! & ~C_COMPLETE;
    w.cols.holdTicks[s] = 0;
    w.cols.progress[s] = BUILDING_KINDS[GREAT_WORK_KIND]!.buildTicks / 2;
    expect([greatWorkChoice(word()), greatWorkBuilt(word()), greatWorkStood(word())]).toEqual([2, 500, 0]);
  });

  it('keeps its choice, its count and the ways to win through a save', () => {
    const w = world({ victories: ['culture'] });
    const s = slotOf(greatWork(w, 0, 1));
    stepN(w, 400);
    const back = restoreWorld(snapshotWorld(w), undefined, w.victories);
    expect(back.victories).toEqual(['culture']);
    expect(back.cols.greatWork[s]).toBe(2);
    expect(back.cols.holdTicks[s]).toBe(w.cols.holdTicks[s]);
  });
});

describe('the ways to win (decision 0092)', () => {
  it('plays all of them unless told otherwise, and never none', () => {
    expect(world().victories).toEqual(['conquest', 'culture']);
    expect(world({ victories: ['culture'] }).victories).toEqual(['culture']);
    expect(world({ victories: [] }).victories).toEqual(['conquest', 'culture']);
    expect(createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, victories: ['conquest'] }).world.victories).toEqual(['conquest']);
  });

  it('does not count a captured capital in a match played for Culture alone', () => {
    const w = world({ victories: ['culture'] });
    captureCity(w, capitalOf(w, 1), 0);
    stepN(w, VICTORY.capitalHoldTicks + 100);
    expect(matchWinner(w)).toBe(-1);
    expect(buildDigest(w, 0, 0).match.capitals).toEqual([]);
  });
});

describe('a team wins together (decision 0092)', () => {
  const teams = [0, 0, 1, 1];

  it('by a capital', () => {
    const w = world({ sides: 4, teams });
    captureCity(w, capitalOf(w, 2), 1);
    stepN(w, VICTORY.capitalHoldTicks + 40);
    expect(matchWinner(w)).toBe(1);
    expect([0, 1, 2, 3].map((p) => hasWon(w, p))).toEqual([true, true, false, false]);
    expect([victoryReason(w, 1), victoryReason(w, 0), victoryReason(w, 2)]).toEqual(['capital', 'team', 'none']);
  });

  it('by a Great Work', () => {
    const w = world({ sides: 4, teams });
    greatWork(w, 3);
    stepN(w, VICTORY.greatWorkHoldTicks + 40);
    expect(buildDigest(w, 0, 0).match).toMatchObject({ winner: 3, winners: [2, 3], reason: 'culture' });
  });

  it('by its scores added up, though the best single score is on the other team', () => {
    const w = world({ sides: 4, teams });
    const food = RESOURCES.indexOf('food');
    const earn = (p: number, n: number): void => void (w.sides.earned[p * RESOURCE_COUNT + food] = n * MILLI);
    earn(0, 9000);
    earn(2, 6000);
    earn(3, 7000);
    w.tick = VICTORY.timeLimitTicks;
    stepN(w, 20);
    expect(buildDigest(w, 0, 0).match).toMatchObject({ winner: 3, winners: [2, 3], reason: 'score' });
  });

  it("starts no count when it frees a teammate's capital", () => {
    const w = world({ sides: 4, teams });
    const s = capitalOf(w, 1);
    captureCity(w, s, 2);
    stepN(w, 200);
    expect(w.cols.holdTicks[s]).toBe(200);
    captureCity(w, s, 0);
    stepN(w, VICTORY.capitalHoldTicks + 40);
    expect(w.cols.holdTicks[s]).toBe(0);
    expect(matchWinner(w)).toBe(-1);
    expect(buildDigest(w, 0, 0).match.capitals).toEqual([]);
  });
});

describe('the Great Work showcase', () => {
  it('has one about to win, one being built and one just begun, and a crew for the player', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'greatwork' });
    step(w);
    const d = buildDigest(w, 0, 0);
    expect(d.match.greatWorks.map((g) => [g.owner, g.builtMilli === 1000])).toEqual([[1, true], [2, false], [3, false]]);
    expect(d.match.greatWorks[0]!.seconds).toBeCloseTo(VICTORY.greatWorkHoldTicks / TICK_RATE - GREAT_WORK_LEFT, -1);
    stepN(w, 20 * TICK_RATE);
    const later = buildDigest(w, 0, 0).match.greatWorks;
    expect(later.find((g) => g.owner === 2)!.builtMilli).toBeGreaterThan(550);
    stepN(w, GREAT_WORK_LEFT * TICK_RATE);
    expect(buildDigest(w, 0, 0).match).toMatchObject({ winner: 1, reason: 'culture' });
  });
});
