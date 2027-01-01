import { describe, expect, it } from 'vitest';
import { RESOURCE_COUNT, VICTORY, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { MILLI } from '../sides.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { buildDigest } from '../digest.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { unitSpeed } from '../units/stats.js';
import { captureCity } from './capture.js';
import { recomputeTerritory } from './territory.js';
import { matchWinner, scoreOf, victoryReason } from './victory.js';

const CITY = buildingKindIndex('city_center');
const SPEAR = unitKindIndex('spearman');

function world(size = 96): World {
  return createWorld({ seed: 6, map: { width: size, height: size }, playerCount: 2 });
}

function capital(w: World, owner: number, x: number, y: number): number {
  const h = spawnBuilding(w, owner, CITY, x, y, { complete: true });
  w.cols.mask[slotOf(h)] = w.cols.mask[slotOf(h)]! | C_CAPITAL;
  return h;
}

describe('capital victory', () => {
  it('takes two minutes of holding an enemy capital', () => {
    expect(VICTORY.capitalHoldTicks).toBe(2 * 60 * 20);
    const w = world();
    capital(w, 0, 10, 10);
    const enemy = capital(w, 1, 70, 70);
    recomputeTerritory(w);
    captureCity(w, slotOf(enemy), 0);
    stepN(w, VICTORY.capitalHoldTicks - 40);
    expect(matchWinner(w)).toBe(-1);
    stepN(w, 80);
    expect(matchWinner(w)).toBe(0);
    expect(victoryReason(w, 0)).toBe('capital');
  });

  it('restarts the timer when the founder takes its capital back', () => {
    const w = world();
    capital(w, 0, 10, 10);
    const enemy = capital(w, 1, 70, 70);
    recomputeTerritory(w);
    captureCity(w, slotOf(enemy), 0);
    stepN(w, VICTORY.capitalHoldTicks - 100);
    captureCity(w, slotOf(enemy), 1);
    stepN(w, 40);
    expect(w.cols.holdTicks[slotOf(enemy)]).toBe(0);
    captureCity(w, slotOf(enemy), 0);
    stepN(w, 200);
    expect(matchWinner(w)).toBe(-1);
  });
});

describe('land', () => {
  it('wins nothing by itself, however much a side owns (decision 0088)', () => {
    const w = world(64);
    capital(w, 0, 30, 30);
    capital(w, 1, 2, 2);
    w.sides.borderBonus[0] = 10; // a 26-tile radius covers well over half of a 64x64 map
    recomputeTerritory(w);
    stepN(w, VICTORY.capitalHoldTicks + 200);
    expect(matchWinner(w)).toBe(-1);
  });
});

describe('captured capitals in the digest', () => {
  it('tells every side who holds whose capital and for how long, a bystander too', () => {
    const w = createWorld({ seed: 6, map: { width: 96, height: 96 }, playerCount: 3 });
    capital(w, 0, 10, 10);
    const taken = capital(w, 1, 70, 70);
    capital(w, 2, 10, 70);
    recomputeTerritory(w);
    for (const p of [0, 1, 2]) expect(buildDigest(w, p, 0).match.capitals).toEqual([]);
    captureCity(w, slotOf(taken), 0);
    stepN(w, 200);
    for (const p of [0, 1, 2]) {
      const { capitals, capitalNeedSeconds } = buildDigest(w, p, 0).match;
      expect(capitalNeedSeconds).toBe(VICTORY.capitalHoldTicks / 20);
      expect(capitals).toHaveLength(1);
      expect(capitals[0]).toMatchObject({ holder: 0, founder: 1, seconds: 10 });
    }
    // Where it stands is told only to a side that has explored the place.
    expect(buildDigest(w, 0, 0).match.capitals[0]!.tileX).toBeGreaterThan(0);
    expect(buildDigest(w, 2, 0).match.capitals[0]).toMatchObject({ tileX: -1, tileY: -1 });
    captureCity(w, slotOf(taken), 1);
    expect(buildDigest(w, 2, 0).match.capitals).toEqual([]);
  });
});

describe('score victory', () => {
  it('goes to the highest score at the time limit', () => {
    const w = world();
    capital(w, 0, 10, 10);
    capital(w, 1, 70, 70);
    recomputeTerritory(w);
    w.sides.earned[RESOURCE_COUNT + resourceIndex('food')] = 5000 * MILLI;
    w.tick = VICTORY.timeLimitTicks - 40;
    stepN(w, 20);
    expect(matchWinner(w)).toBe(-1);
    stepN(w, 40);
    expect(matchWinner(w)).toBe(1);
    expect(victoryReason(w, 1)).toBe('score');
  });

  it('breaks ties toward the lower side', () => {
    const w = world();
    w.tick = VICTORY.timeLimitTicks;
    stepN(w, 20);
    expect(matchWinner(w)).toBe(0);
  });

  it('adds economy, culture, territory, military and age', () => {
    const w = world();
    const s = VICTORY.score;
    w.sides.earned[resourceIndex('food')] = 1000 * MILLI;
    w.sides.earned[resourceIndex('culture')] = 100 * MILLI;
    w.sides.killValue[0] = 500;
    w.sides.age[0] = 2;
    const score = scoreOf(w, 0, 300);
    expect(score.economy).toBe(1000 / s.gatheredPerPoint);
    expect(score.culture).toBe(100 / s.culturePerPoint);
    expect(score.territory).toBe(300 / s.tilesPerPoint);
    expect(score.military).toBe(500 / s.killValuePerPoint);
    expect(score.age).toBe(2 * s.agePoints);
    expect(score.total).toBe(score.economy + score.culture + score.territory + score.military + score.age);
  });

  it('credits the value of destroyed enemies to the killer', () => {
    const w = world();
    const a = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(20) + FX_ONE / 2, y: fxFromInt(20) + FX_ONE / 2, speed: unitSpeed(w, 0, SPEAR) });
    spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(21) + FX_ONE / 2, y: fxFromInt(20) + FX_ONE / 2, speed: unitSpeed(w, 1, SPEAR) });
    void a;
    submitCommand(w, 0, { kind: 'declareWar', units: [], target: 1 });
    stepN(w, 800);
    expect(w.sides.killValue[0]! + w.sides.killValue[1]!).toBe(75); // one spearman (50 + 25) died
  });
});

describe('match end', () => {
  it('stops the simulation once someone has won', () => {
    const w = world();
    w.sides.victory[1] = 2;
    const u = spawnUnit(w, { kind: SPEAR, owner: 0, x: fxFromInt(20), y: fxFromInt(20), speed: unitSpeed(w, 0, SPEAR) });
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(40), y: fxFromInt(20) });
    const x = w.cols.posX[slotOf(u)];
    stepN(w, 100);
    expect(w.cols.posX[slotOf(u)]).toBe(x);
    expect(w.tick).toBe(100);
  });
});
