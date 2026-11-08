import { describe, expect, it } from 'vitest';
import { COMBAT, REVOLT, STABILITY, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL, C_UNIT } from '../ecs/columns.js';
import { handleOf, slotOf } from '../ecs/entities.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { atWar } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { createWorld, despawn, rebelSide, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { rebelsOf } from './revolt.js';
import { recomputeTerritory } from './territory.js';
import { matchWinner } from './victory.js';

const CITY = buildingKindIndex('city_center');
const SPEAR = unitKindIndex('spearman');
const SECOND = 20;

function setup(capital = false): { w: World; city: number; slot: number } {
  const w = createWorld({ seed: 5, map: { width: 96, height: 96 }, playerCount: 2 });
  w.sides.smartCitizens[0] = 0;
  w.sides.smartCitizens[1] = 0;
  w.sides.stock[0] = 100000000;
  const city = spawnBuilding(w, 0, CITY, 40, 40, { complete: true });
  if (capital) w.cols.mask[slotOf(city)] = w.cols.mask[slotOf(city)]! | C_CAPITAL;
  recomputeTerritory(w);
  return { w, city, slot: slotOf(city) };
}

/** Holds the city in revolt by keeping conquest pressure at its peak. */
function holdInRevolt(w: World, slot: number, ticks: number): void {
  for (let i = 0; i < ticks; i++) {
    w.cols.conquest[slot] = 0xffff;
    w.cols.stability[slot] = STABILITY.revoltBelow - 5;
    stepN(w, 1);
  }
}

function rebels(w: World): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === rebelSide(w)) out.push(s);
  }
  return out;
}

describe('revolt', () => {
  it('spawns no rebels at or above the revolt threshold', () => {
    const { w, slot } = setup();
    w.cols.stability[slot] = STABILITY.revoltBelow;
    stepN(w, SECOND * 2);
    expect(rebels(w)).toHaveLength(0);
  });

  it('spawns a first wave at once below the threshold, then waves on a timer', () => {
    const { w, city, slot } = setup();
    holdInRevolt(w, slot, 2);
    expect(rebelsOf(w, city)).toBe(REVOLT.rebelsPerWave);
    holdInRevolt(w, slot, REVOLT.waveTicks + SECOND);
    expect(rebelsOf(w, city)).toBeGreaterThan(REVOLT.rebelsPerWave);
  });

  it('sends larger waves in later ages, within the per-city cap', () => {
    const { w, city, slot } = setup();
    w.sides.age[0] = 3;
    holdInRevolt(w, slot, 2);
    expect(rebelsOf(w, city)).toBe(REVOLT.rebelsPerWave + 3 * REVOLT.rebelsPerAge);
    for (let i = 0; i < 8; i++) holdInRevolt(w, slot, REVOLT.waveTicks);
    expect(rebelsOf(w, city)).toBeLessThanOrEqual(REVOLT.maxRebelsPerCity);
  });

  it('makes rebels hostile to every side, with no attrition on anyone\'s land', () => {
    const { w } = setup();
    expect(atWar(w.sides, 0, rebelSide(w))).toBe(true);
    expect(atWar(w.sides, 1, rebelSide(w))).toBe(true);
    expect(atWar(w.sides, 0, 1)).toBe(false);
    // On the city's land, but out of the city centre's reach.
    const kind = unitKindIndex('rebel');
    const r = slotOf(spawnUnit(w, { kind, owner: rebelSide(w), x: fxFromInt(53), y: fxFromInt(41), speed: 0 }));
    expect(w.territory[41 * w.map.width + 53]).toBe(0);
    const hp = w.cols.hp[r]!;
    expect(hp).toBe(unitMaxHp(w, rebelSide(w), kind));
    stepN(w, SECOND * 5);
    expect(w.cols.hp[r]).toBe(hp);
  });

  it('ends when stability recovers, and the timer restarts', () => {
    const { w, city, slot } = setup();
    holdInRevolt(w, slot, SECOND * 10);
    expect(w.cols.revolt[slot]).toBeGreaterThan(0);
    w.cols.stability[slot] = STABILITY.revoltBelow + 10;
    w.cols.conquest[slot] = 0;
    stepN(w, SECOND + 1);
    expect(w.cols.revolt[slot]).toBe(0);
    const before = rebelsOf(w, city);
    stepN(w, REVOLT.waveTicks * 2);
    expect(rebelsOf(w, city)).toBeLessThanOrEqual(before);
    expect(w.cols.owner[slot]).toBe(0);
  });

  it('makes an unresolved revolt cost the city: it becomes independent', () => {
    const { w, slot } = setup();
    const farm = spawnBuilding(w, 0, buildingKindIndex('farm'), 46, 40, { complete: true, city: handleOf(w.entities, slot) });
    holdInRevolt(w, slot, REVOLT.loseAfterTicks + SECOND);
    expect(w.cols.owner[slot]).toBe(rebelSide(w));
    expect(w.cols.owner[slotOf(farm)]).toBe(rebelSide(w));
    expect(w.territory[41 * w.map.width + 41]).toBe(rebelSide(w));
  });

  it('does not end the match when a capital becomes independent', () => {
    const { w, slot } = setup(true);
    holdInRevolt(w, slot, REVOLT.loseAfterTicks + SECOND);
    expect(w.cols.owner[slot]).toBe(rebelSide(w));
    stepN(w, SECOND * 120);
    expect(matchWinner(w)).toBe(-1);
    expect(w.cols.holdTicks[slot]).toBe(0);
  });

  it('lets a side retake an independent city by capture', () => {
    const { w, slot } = setup();
    holdInRevolt(w, slot, REVOLT.loseAfterTicks + SECOND);
    for (const r of rebels(w)) despawn(w, handleOf(w.entities, r));
    const speed = unitSpeed(w, 1, SPEAR);
    for (let i = 0; i < 4; i++) spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(38 + i) + FX_ONE / 2, y: fxFromInt(38), speed });
    w.cols.hp[slot] = 0;
    stepN(w, SECOND + 1);
    expect(w.cols.owner[slot]).toBe(1);
    expect(w.cols.stability[slot]).toBeLessThanOrEqual(STABILITY.capturedStart);
    expect(w.cols.assimilate[slot]).toBeGreaterThan(0);
    expect(w.cols.assimilate[slot]).toBeLessThanOrEqual(COMBAT.assimilateTicks);
  });

  it('stays deterministic through snapshot and restore mid-revolt', () => {
    const { w, slot } = setup();
    holdInRevolt(w, slot, SECOND * 5);
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    stepN(w, SECOND * 20);
    stepN(r, SECOND * 20);
    expect(hashState(r)).toBe(hashState(w));
  });

  it('must outnumber a rebel garrison to retake the city', () => {
    const { w, slot } = setup();
    holdInRevolt(w, slot, REVOLT.loseAfterTicks + SECOND);
    expect(rebels(w).length).toBeGreaterThan(0);
    spawnUnit(w, { kind: SPEAR, owner: 1, x: fxFromInt(38) + FX_ONE / 2, y: fxFromInt(38), speed: 0 });
    for (const r of rebels(w)) {
      w.cols.posX[r] = fxFromInt(46);
      w.cols.posY[r] = fxFromInt(46);
      w.cols.order[r] = 0;
    }
    w.cols.hp[slot] = 0;
    stepN(w, 2);
    expect(w.cols.owner[slot]).toBe(rebelSide(w));
  });

  it('does not let captureCity leave the old revolt running', () => {
    const { w, slot } = setup();
    holdInRevolt(w, slot, SECOND * 5);
    captureCity(w, slot, 1);
    expect(w.cols.revolt[slot]).toBe(0);
  });
});
