import { describe, expect, it } from 'vitest';
import { RESOURCES, RESOURCE_COUNT, STABILITY, TECHS, resourceIndex, stabilityState, unitKindIndex } from '@truce-or-war/content';
import { plainNations } from '../testing.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, atWar, setRelation } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { step, stepN } from '../step.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { cityOutputMilli, citySlots } from '../buildings/cities.js';
import { createMatch } from '../replay.js';
import { unitSpeed } from '../units/stats.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { rawRates } from './economy.js';
import { queueKinds } from './production.js';
import { hungerSecondsLeft, stabilityParts, starving } from './stability.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const SPEAR = unitKindIndex('spearman');
const CITIZEN = unitKindIndex('citizen');
const FOOD = resourceIndex('food');
const WEALTH = resourceIndex('wealth');
const SECOND = 20;

function setup(): { w: World; city: number; slot: number } {
  const w = createWorld({ seed: 2, map: { width: 96, height: 96 }, playerCount: 2 });
  plainNations(w);
  w.sides.smartCitizens[0] = 0;
  w.sides.smartCitizens[1] = 0;
  const city = spawnBuilding(w, 0, CITY, 30, 30, { complete: true });
  recomputeTerritory(w);
  w.sides.stock[FOOD] = 1000 * MILLI;
  return { w, city, slot: slotOf(city) };
}

function soldier(w: World, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind: SPEAR, owner, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: 0 });
}

describe('stability thresholds', () => {
  it('names the three states at their exact boundaries', () => {
    expect(stabilityState(100)).toBe('calm');
    expect(stabilityState(STABILITY.calmAt)).toBe('calm');
    expect(stabilityState(STABILITY.calmAt - 1)).toBe('unrest');
    expect(stabilityState(STABILITY.revoltBelow)).toBe('unrest');
    expect(stabilityState(STABILITY.revoltBelow - 1)).toBe('revolt');
    expect(stabilityState(0)).toBe('revolt');
  });

  it('applies full output when Calm, reduced in Unrest, and less in Revolt', () => {
    const { w, city, slot } = setup();
    const market = spawnBuilding(w, 0, buildingKindIndex('market'), 36, 30, { complete: true, city });
    const rate = (): number => rawRates(w)[WEALTH]!;
    w.cols.stability[slot] = STABILITY.calmAt;
    expect(cityOutputMilli(w, slotOf(market))).toBe(1000);
    expect(rate()).toBe(60);
    w.cols.stability[slot] = STABILITY.calmAt - 1;
    expect(cityOutputMilli(w, slotOf(market))).toBe(STABILITY.unrestOutputMilli);
    expect(rate()).toBe(45);
    w.cols.stability[slot] = STABILITY.revoltBelow - 1;
    expect(cityOutputMilli(w, slotOf(market))).toBe(STABILITY.revoltOutputMilli);
    expect(rate()).toBe(24);
  });

  it('slows training in an unsettled city', () => {
    const train = (stability: number): number => {
      const { w, city, slot } = setup();
      submitCommand(w, 0, { kind: 'train', units: [], building: city, unit: CITIZEN, count: 1 });
      step(w);
      step(w);
      step(w);
      let ticks = 0;
      while (queueKinds(w, slot).length > 0 && ticks < 2000) {
        w.cols.stability[slot] = stability;
        step(w);
        ticks++;
      }
      return ticks;
    };
    const calm = train(80);
    const unrest = train(45);
    expect(unrest).toBeGreaterThan(calm);
    expect(Math.abs(unrest * 3 - calm * 4)).toBeLessThanOrEqual(8);
  });
});

describe('stability movement', () => {
  it('drifts one point per second toward its target', () => {
    const { w, slot } = setup();
    expect(w.cols.stability[slot]).toBe(STABILITY.start);
    stepN(w, SECOND + 1);
    expect(w.cols.stability[slot]).toBe(STABILITY.start - 2);
    stepN(w, SECOND * 30);
    expect(w.cols.stability[slot]).toBe(STABILITY.base);
  });

  it('is raised by artists in the local Culture Center, and only the local one', () => {
    const { w, city, slot } = setup();
    const centre = spawnBuilding(w, 0, buildingKindIndex('culture_center'), 36, 30, { complete: true, city });
    const other = spawnBuilding(w, 0, CITY, 60, 60, { complete: true });
    const artists = [0, 1, 2].map((i) => spawnUnit(w, { kind: CITIZEN, owner: 0, x: fxFromInt(35), y: fxFromInt(30 + i), speed: unitSpeed(w, 0, CITIZEN) }));
    submitCommand(w, 0, { kind: 'work', units: artists, target: centre });
    stepN(w, 40);
    expect(stabilityParts(w, slot).culture).toBe(3 * STABILITY.perArtist);
    expect(stabilityParts(w, slotOf(other)).culture).toBe(0);
  });

  it('is raised by research', () => {
    const { w, slot } = setup();
    w.sides.stabilityBonus[0] = 8;
    expect(stabilityParts(w, slot).research).toBe(8);
    expect(stabilityParts(w, slot).target).toBe(STABILITY.base + 8);
    expect(TECHS.some((t) => t.effects.some((e) => e.kind === 'stability'))).toBe(true);
  });

  it('is lowered by a recent conquest, fading with time', () => {
    const { w, slot } = setup();
    captureCity(w, slot, 1);
    expect(w.cols.stability[slot]).toBe(STABILITY.capturedStart);
    expect(stabilityParts(w, slot).conquest).toBe(STABILITY.conquestPenalty);
    stepN(w, Math.floor(STABILITY.conquestTicks / 2));
    const half = stabilityParts(w, slot).conquest;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(STABILITY.conquestPenalty);
    stepN(w, STABILITY.conquestTicks);
    expect(stabilityParts(w, slot).conquest).toBe(0);
  });

  it('is lowered by starvation only when both stock and income are short', () => {
    const { w } = setup();
    w.sides.stock[FOOD] = 0;
    expect(starving(w, 0)).toBe(true);
    const raw = new Int32Array(2 * RESOURCE_COUNT);
    raw[RESOURCES.indexOf('food')] = STABILITY.starvationIncomeBelow;
    expect(starving(w, 0, raw)).toBe(false);
  });

  it('forgives a short dip: starving costs stability only after the grace time, and stops when fed (regression: unrest in the first minute)', () => {
    const { w, slot } = setup();
    const before = w.cols.stability[slot]!;
    w.sides.stock[FOOD] = 0;
    stepN(w, (STABILITY.starvationGraceSeconds - 5) * 20);
    expect(stabilityParts(w, slot).starvation).toBe(0);
    expect(hungerSecondsLeft(w, 0)).toBeGreaterThan(0);
    expect(w.cols.stability[slot]).toBeGreaterThanOrEqual(Math.min(before, STABILITY.base));
    stepN(w, 10 * 20);
    expect(hungerSecondsLeft(w, 0)).toBe(0);
    expect(stabilityParts(w, slot).starvation).toBe(STABILITY.starvationPenalty);
    w.sides.stock[FOOD] = 500 * 1000;
    stepN(w, 21);
    expect(hungerSecondsLeft(w, 0)).toBe(-1);
    expect(stabilityParts(w, slot).starvation).toBe(0);
  });

  it('is lowered by enemy soldiers nearby, capped, and by war nearby', () => {
    const { w, slot } = setup();
    soldier(w, 1, 34, 34);
    expect(stabilityParts(w, slot).enemies).toBe(0); // Neutral sides do not press.
    setRelation(w.sides, 0, 1, RELATION_WAR);
    expect(stabilityParts(w, slot).enemies).toBe(STABILITY.perEnemySoldier);
    expect(stabilityParts(w, slot).war).toBe(STABILITY.warNearPenalty);
    for (let i = 0; i < 20; i++) soldier(w, 1, 33 + (i % 4), 36 + (i >> 2));
    expect(stabilityParts(w, slot).enemies).toBe(STABILITY.enemyPressureCap);
  });

  it('counts war but not enemy pressure beyond the inner radius', () => {
    const { w, slot } = setup();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    soldier(w, 1, 50, 31);
    const p = stabilityParts(w, slot);
    expect(p.enemies).toBe(0);
    expect(p.war).toBe(STABILITY.warNearPenalty);
  });

  it('adds revolt pressure below the revolt threshold', () => {
    const { w, slot } = setup();
    expect(stabilityParts(w, slot).revolt).toBe(0);
    w.cols.stability[slot] = STABILITY.revoltBelow - 1;
    expect(stabilityParts(w, slot).revolt).toBe(STABILITY.revoltPenalty);
  });

  it('survives snapshot and restore mid-drift', () => {
    const { w, slot } = setup();
    captureCity(w, slot, 1);
    stepN(w, 100);
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    stepN(w, 200);
    stepN(r, 200);
    expect(hashState(r)).toBe(hashState(w));
  });
});

describe('the conquered-city scenario', () => {
  it('starts a captured city in unrest, under attack, at war, and is deterministic', () => {
    const make = (): World => createMatch({ seed: 3, playerCount: 4, unitsPerSide: 0, scenario: 'unrest' }).world;
    const w = make();
    const cities = citySlots(w, 0);
    expect(cities).toHaveLength(2);
    const conquered = cities.find((s) => w.cols.origOwner[s] === 1)!;
    expect(w.cols.stability[conquered]).toBe(STABILITY.capturedStart);
    expect(w.cols.conquest[conquered]).toBe(STABILITY.conquestTicks);
    expect(atWar(w.sides, 0, 1)).toBe(true);
    const other = make();
    stepN(w, 600);
    stepN(other, 600);
    expect(hashState(w)).toBe(hashState(other));
    expect(w.cols.stability[conquered]).toBeLessThan(STABILITY.capturedStart);
  });
});
