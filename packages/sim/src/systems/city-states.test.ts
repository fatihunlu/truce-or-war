import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, CITY_STATE, CITY_STATES, ECONOMY, RESOURCE_COUNT, REVOLT, STABILITY, UNIT_KINDS, cityStateIndex, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING, C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { handleOf, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { step, stepN } from '../step.js';
import { buildingKindIndex, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { limitedCities, citySlots } from '../buildings/cities.js';
import { MILLI, RELATION_WIDTH, atWar } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { PLAIN_NATION } from '../testing.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { createWorld, despawn, firstStateSide, rebelSide, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { checkGift, fillCityState, foundCityStates, guardSlots, guardsWanted, isBesieged, matchCityStates } from './city-states.js';
import { commerceLimit, rawRates } from './economy.js';
import { ORDER_ATTACK_MOVE, dealDamage } from './combat.js';
import { popUsed, unitPrice } from './production.js';
import { isFreeState, standingWith, stateCitySlot, statePower, stateTie } from './state-powers.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const TOWER = buildingKindIndex('tower');
const SPEAR = unitKindIndex('spearman');
const SWORD = unitKindIndex('swordsman');
const RAM = unitKindIndex('ram');
const WEALTH = resourceIndex('wealth');
const P = RELATION_WIDTH;

/** Two sides with a capital each in opposite corners, and a city-state in the middle of open ground. */
function world(id = 'ragusa'): { w: World; side: number; city: number } {
  const w = createWorld({ seed: 4, map: { width: 128, height: 128 }, playerCount: 2, stateSites: [{ x: 64, y: 64 }] });
  w.sides.nation.fill(PLAIN_NATION);
  for (let p = 0; p < 2; p++) {
    w.sides.smartCitizens[p] = 0;
    const at = p === 0 ? 12 : 112;
    spawnBuilding(w, p, CITY, at, at, { complete: true });
  }
  foundCityStates(w, 4);
  const side = firstStateSide(w);
  w.sides.cityState[side] = cityStateIndex(id) + 1;
  return { w, side, city: stateCitySlot(w, side) };
}

function units(w: World, owner: number, kind: number, x: number, y: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => spawnUnit(w, { kind, owner, x: fxFromInt(x + (i % 6)) + FX_ONE / 2, y: fxFromInt(y + Math.floor(i / 6)) + FX_ONE / 2, speed: unitSpeed(w, owner, kind) }));
}

function count(w: World, side: number, kind: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && c.owner[s] === side && (c.mask[s]! & C_BUILDING) !== 0 && c.kind[s] === kind) n++;
  return n;
}

function declare(w: World, from: number, to: number): void {
  submitCommand(w, from, { kind: 'declareWar', units: [], target: to });
  stepN(w, 3);
}

function gift(w: World, from: number, to: number): void {
  submitCommand(w, from, { kind: 'sendGift', units: [], target: to });
  stepN(w, 3);
}

/** Steps on to the next tick on which the once-a-second systems have run. */
function second(w: World, n = 1): void {
  const until = (Math.floor(w.tick / TICK_RATE) + n) * TICK_RATE + 1;
  while (w.tick < until) step(w);
}

/** Moves the clock forward without playing the time in between. */
function skipTo(w: World, tick: number): void {
  w.tick = tick;
  second(w);
}

const tilesOff = (w: World, a: number, b: number): number => Math.hypot(w.cols.posX[a]! - w.cols.posX[b]!, w.cols.posY[a]! - w.cols.posY[b]!) / FX_ONE;

describe('founding', () => {
  it('stands ready from the start: its centre, tower, buildings and guards, at peace with everyone', () => {
    const { w, side, city } = world();
    expect(w.cols.owner[city]).toBe(side);
    expect(isFreeState(w, side)).toBe(true);
    expect(count(w, side, TOWER)).toBe(CITY_STATE.towers[0]);
    for (const b of CITY_STATE.buildings) if (b.age === 0) expect(count(w, side, buildingKindIndex(b.id))).toBeGreaterThan(0);
    expect(guardSlots(w, side)).toHaveLength(CITY_STATE.guards[0]!);
    for (let p = 0; p < 2; p++) expect(atWar(w.sides, p, side)).toBe(false);
  });

  it('builds a temple in its age, but not in the cities of the ancient world', () => {
    const TEMPLE = buildingKindIndex('temple');
    for (const [id, temples] of [['ragusa', 1], ['carthage', 0], ['palmyra', 0]] as const) {
      const { w, side } = world(id);
      w.sides.age[side] = 2;
      fillCityState(w, side);
      expect(count(w, side, TEMPLE), id).toBe(temples);
      expect(count(w, side, buildingKindIndex('culture_center')), id).toBe(1);
    }
  });

  it('draws which ones are in the match from the seed, no two alike', () => {
    expect(matchCityStates(7, 4)).toEqual(matchCityStates(7, 4));
    const all = matchCityStates(7, CITY_STATES.length);
    expect(new Set(all).size).toBe(CITY_STATES.length);
    const firsts = new Set(Array.from({ length: 40 }, (_, seed) => matchCityStates(seed, 1)[0]));
    expect(firsts.size).toBe(CITY_STATES.length);
  });

  it('is part of the snapshot', () => {
    const { w, side } = world();
    second(w, 3);
    const back = restoreWorld(snapshotWorld(w));
    expect(back.stateCount).toBe(1);
    expect(hashState(back)).toBe(hashState(w));
    stepN(w, 300);
    stepN(back, 300);
    expect(hashState(back)).toBe(hashState(w));
    expect(isFreeState(back, side)).toBe(true);
  });
});

describe('a living city', () => {
  it('enters each age with the clock, and its guards with it', () => {
    const { w, side } = world();
    const guard = guardSlots(w, side).find((s) => w.cols.kind[s] === SPEAR)!;
    CITY_STATE.ageTicks.forEach((tick, age) => {
      skipTo(w, Math.ceil(tick / TICK_RATE) * TICK_RATE);
      expect(w.sides.age[side]).toBe(age);
      expect(w.cols.hp[guard]).toBe(unitMaxHp(w, side, SPEAR));
    });
  });

  it('adds guards, towers and buildings one at a time, and works on them without citizens', () => {
    const { w, side } = world();
    w.tick = CITY_STATE.ageTicks[1]!;
    second(w, (CITY_STATE.guardTicks / TICK_RATE) + 1);
    expect(guardSlots(w, side)).toHaveLength(CITY_STATE.guards[0]! + 1);
    expect(count(w, side, TOWER)).toBe(1);
    second(w, (CITY_STATE.rebuildTicks - CITY_STATE.guardTicks) / TICK_RATE + 1);
    expect(count(w, side, TOWER)).toBe(2);
    const site = Array.from({ length: w.entities.highWater }, (_, s) => s).find((s) => w.entities.alive[s] === 1 && w.cols.owner[s] === side && (w.cols.mask[s]! & (C_BUILDING | C_COMPLETE)) === C_BUILDING)!;
    second(w, BUILDING_KINDS[TOWER]!.buildTicks / TICK_RATE + 1);
    expect(w.cols.mask[site]! & C_COMPLETE).not.toBe(0);
    expect(w.cols.hp[site]).toBe(maxHp(w, site));
    // By the next age it has all its guards, and no more than that.
    second(w, 120);
    expect(guardSlots(w, side)).toHaveLength(guardsWanted(w, side));
  });

  it('mends its buildings in peace, not while an enemy is near', () => {
    const { w, side, city } = world();
    w.cols.hp[city] = 1000;
    second(w);
    const mended = w.cols.hp[city]!;
    expect(mended).toBeGreaterThan(1000);
    declare(w, 0, side);
    units(w, 0, SPEAR, 64, 80, 1);
    second(w);
    const now = w.cols.hp[city]!;
    second(w, 1);
    expect(w.cols.hp[city]).toBeLessThanOrEqual(now);
  });

  it('lets armies cross its land unharmed, at peace or at war', () => {
    const { w, side } = world();
    const [far] = units(w, 0, SPEAR, 64, 78, 1);
    expect(w.territory[78 * 128 + 64]).toBe(side);
    second(w, 10);
    expect(w.cols.hp[slotOf(far!)]).toBe(unitMaxHp(w, 0, SPEAR));
  });
});

describe('war', () => {
  it('is only with the side that declares it, and leaves the others as they were', () => {
    const { w, side } = world();
    const before = w.sides.relationScore[0 * P + 1];
    declare(w, 0, side);
    expect(atWar(w.sides, 0, side)).toBe(true);
    expect(atWar(w.sides, 1, side)).toBe(false);
    expect(w.sides.relationScore[0 * P + 1]).toBe(before);
    expect(standingWith(w, 0, side)).toBe(CITY_STATE.warStanding);
  });

  it('sends some guards against an enemy near the city, the rest stay, and all turn back', () => {
    const { w, side, city } = world();
    second(w, 10);
    // An enemy that shoots from out of the guards' sight.
    const [engine] = units(w, 0, unitKindIndex('catapult'), 64, 80, 1);
    w.cols.hp[slotOf(engine!)] = 30000;
    expect(isBesieged(w, side)).toBe(false);
    declare(w, 0, side);
    second(w, 2);
    expect(isBesieged(w, side)).toBe(true);
    const out = guardSlots(w, side).filter((s) => w.cols.order[s] === ORDER_ATTACK_MOVE || w.cols.target[s] !== 0);
    expect(out.length).toBeGreaterThanOrEqual(CITY_STATE.sallyBase);
    expect(out.length).toBeLessThan(guardSlots(w, side).length);
    // Carried far away, a guard comes home instead of fighting on.
    const s = slotOf(engine!);
    w.cols.posX[s] = fxFromInt(64);
    w.cols.posY[s] = fxFromInt(100);
    second(w, 40);
    for (const g of guardSlots(w, side)) expect(tilesOff(w, g, city)).toBeLessThan(CITY_STATE.postTiles + 4);
  });

  it('never strikes a building, nor anyone it is at peace with', () => {
    const { w, side } = world();
    const [bystander] = units(w, 1, SPEAR, 64, 74, 1);
    declare(w, 0, side);
    const post = spawnBuilding(w, 0, TOWER, 64, 82, { complete: true });
    w.cols.hp[slotOf(post)] = 900;
    units(w, 0, SPEAR, 60, 80, 2);
    second(w, 30);
    expect(w.cols.hp[slotOf(post)]).toBe(900);
    expect(w.cols.hp[slotOf(bystander!)]).toBe(unitMaxHp(w, 1, SPEAR));
  });

  it('is over after a while without an enemy near', () => {
    const { w, side } = world();
    declare(w, 0, side);
    second(w, CITY_STATE.calmTicks / TICK_RATE - 5);
    expect(atWar(w.sides, 0, side)).toBe(true);
    second(w, 6);
    expect(atWar(w.sides, 0, side)).toBe(false);
    expect(standingWith(w, 0, side)).toBeLessThan(0);
  });

  it('earns no points for its guards and towers, which come back again and again', () => {
    const { w, side } = world();
    const tower = Array.from({ length: w.entities.highWater }, (_, s) => s).find((s) => w.cols.owner[s] === side && w.cols.kind[s] === TOWER && (w.cols.mask[s]! & C_BUILDING) !== 0)!;
    const killed = [guardSlots(w, side)[0]!, tower].map((s) => dealDamage(w, 0, 1_000_000, {}, s));
    expect(killed).toEqual([true, true]);
    expect(w.sides.killValue[0]).toBe(0);
    // A player's soldier is worth its price, as ever.
    dealDamage(w, 0, 1_000_000, {}, slotOf(units(w, 1, SPEAR, 100, 100, 1)[0]!));
    expect(w.sides.killValue[0]).toBeGreaterThan(0);
  });

  it('replaces no guard while an enemy is near', () => {
    const { w, side } = world();
    declare(w, 0, side);
    const [far] = units(w, 0, RAM, 64, 80, 1);
    w.cols.speed[slotOf(far!)] = 0;
    w.cols.hp[slotOf(far!)] = 30000;
    for (const s of guardSlots(w, side).slice(0, 4)) despawn(w, handleOf(w.entities, s));
    const left = guardSlots(w, side).length;
    expect(left).toBe(CITY_STATE.guards[0]! - 4);
    second(w, CITY_STATE.guardTicks / TICK_RATE + 5);
    expect(guardSlots(w, side).length).toBeLessThanOrEqual(left);
  });
});

/** Brings the city down with soldiers of side 0 beside it, and no guard left. */
function storm(w: World, side: number, city: number): void {
  declare(w, 0, side);
  for (const s of guardSlots(w, side)) w.cols.hp[s] = 1;
  units(w, 0, SWORD, 60, 70, 12);
  w.cols.hp[city] = 0;
  for (let i = 0; i < 60 && w.cols.owner[city] === side; i++) {
    w.cols.hp[city] = 0;
    second(w);
  }
}

describe('changing hands', () => {
  it('falls like any city, with its buildings; its guards are gone and its wars over', () => {
    const { w, side, city } = world();
    declare(w, 1, side);
    storm(w, side, city);
    second(w);
    expect(w.cols.owner[city]).toBe(0);
    expect(w.sides.stateHolder[side]).toBe(0);
    expect(count(w, 0, buildingKindIndex('market'))).toBe(1);
    expect(guardSlots(w, side)).toHaveLength(0);
    expect(atWar(w.sides, 0, side)).toBe(false);
    expect(atWar(w.sides, 1, side)).toBe(false);
    expect(w.cols.assimilate[city]).toBeGreaterThan(0);
  });

  it('takes no place in the city limit of the side that took it', () => {
    const { w, side, city } = world();
    captureCity(w, city, 0);
    expect(isFreeState(w, side)).toBe(false);
    expect(citySlots(w, 0)).toHaveLength(2);
    expect(limitedCities(w, 0)).toBe(1);
  });

  it('is its own master again after a lost revolt, with half its guards and none of the rebels', () => {
    const { w, side, city } = world();
    captureCity(w, city, 0);
    second(w);
    w.cols.stability[city] = 0;
    w.cols.revolt[city] = REVOLT.loseAfterTicks - TICK_RATE;
    w.cols.conquest[city] = STABILITY.conquestTicks;
    second(w);
    expect(w.cols.owner[city]).toBe(side);
    expect(guardSlots(w, side)).toHaveLength((guardsWanted(w, side) * CITY_STATE.freedGuardsMilli) / 1000);
    const c = w.cols;
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0) expect(c.owner[s]).not.toBe(rebelSide(w));
  });
});

describe('friendship', () => {
  it('grows with gifts of Wealth, one at a time, up to a friend', () => {
    const { w, side } = world();
    w.sides.stock[WEALTH] = 1000 * MILLI;
    expect(stateTie(w, 0, side)).toBe('none');
    const price = CITY_STATE.giftWealth[0]!;
    gift(w, 0, side);
    expect(w.sides.stock[WEALTH]).toBe((1000 - price) * MILLI);
    expect(checkGift(w, 0, side)).toBe('gift.wait');
    gift(w, 0, side);
    expect(standingWith(w, 0, side)).toBe(CITY_STATE.giftStanding);
    // Three make a friend, though standing fades between them and each waits twice as long as it must.
    for (let i = 1; i < 3; i++) {
      expect(stateTie(w, 0, side)).toBe('none');
      second(w, (2 * CITY_STATE.giftTicks) / TICK_RATE);
      gift(w, 0, side);
    }
    expect(standingWith(w, 0, side)).toBeGreaterThanOrEqual(CITY_STATE.friendAt);
    expect(stateTie(w, 0, side)).toBe('friend');
    expect(stateTie(w, 1, side)).toBe('none');
    expect(standingWith(w, 1, side)).toBe(0);
  });

  it('fades slowly, and ends with war', () => {
    const { w, side } = world();
    const set = (v: number): void => void (w.sides.relationScore[0 * P + side] = v);
    set(CITY_STATE.friendAt + 1);
    second(w, (2 * CITY_STATE.fadeTicks) / TICK_RATE + 1);
    expect(stateTie(w, 0, side)).toBe('none');
    set(90);
    expect(stateTie(w, 0, side)).toBe('friend');
    declare(w, 0, side);
    expect(stateTie(w, 0, side)).toBe('none');
    expect(checkGift(w, 0, side)).toBe('gift.atWar');
  });

  it('needs the Wealth, room for more, and a city that is free', () => {
    const { w, side, city } = world();
    w.sides.stock[WEALTH] = 0;
    expect(checkGift(w, 0, side)).toBe('gift.cannotAfford');
    w.sides.stock[WEALTH] = 1000 * MILLI;
    expect(checkGift(w, 0, side)).toBe('ok');
    w.sides.relationScore[side] = 100;
    expect(checkGift(w, 0, side)).toBe('gift.full');
    expect(checkGift(w, 0, 1)).toBe('gift.notFree');
    captureCity(w, city, 1);
    expect(checkGift(w, 0, side)).toBe('gift.notFree');
  });
});

/** Side 0 a friend of the city-state, or its settled holder. */
function tie(w: World, side: number, city: number, how: 'friend' | 'holder'): void {
  if (how === 'friend') w.sides.relationScore[side] = 100;
  else {
    captureCity(w, city, 0);
    w.cols.assimilate[city] = 0;
    w.cols.stability[city] = 100;
  }
}

describe('powers', () => {
  it('come whole to the holder once the city has settled, and in part to a friend', () => {
    for (const k of CITY_STATES) {
      const { w, side, city } = world(k.id);
      const r = k.power.kind === 'income' ? resourceIndex(k.power.resource) : -1;
      expect(statePower(w, 0, k.power.kind, r)).toBe(0);
      tie(w, side, city, 'friend');
      expect(statePower(w, 0, k.power.kind, r)).toBe(Math.floor((k.power.amount * CITY_STATE.friendShareMilli) / 1000));
      captureCity(w, city, 0);
      expect(statePower(w, 0, k.power.kind, r)).toBe(0);
      w.cols.assimilate[city] = 0;
      expect(statePower(w, 0, k.power.kind, r)).toBe(k.power.amount);
      expect(statePower(w, 1, k.power.kind, r)).toBe(0);
    }
  });

  it('income: raises the rate and the limit of its resource', () => {
    for (const id of ['palmyra', 'samarkand', 'kilwa']) {
      const { w, side, city } = world(id);
      const power = CITY_STATES[cityStateIndex(id)]!.power;
      if (power.kind !== 'income') throw new Error('an income city');
      const r = resourceIndex(power.resource);
      const rate = rawRates(w)[r]!;
      const limit = commerceLimit(w, 0, r);
      tie(w, side, city, 'friend');
      const share = Math.floor((power.amount * CITY_STATE.friendShareMilli) / 1000);
      expect(rawRates(w)[r]).toBe(rate + share);
      expect(commerceLimit(w, 0, r)).toBe(limit + share);
    }
  });

  it('freePort: raises every commerce limit', () => {
    const { w, side, city } = world('malacca');
    rawRates(w);
    const before = Array.from({ length: RESOURCE_COUNT }, (_, r) => commerceLimit(w, 0, r));
    tie(w, side, city, 'friend');
    rawRates(w);
    const port = statePower(w, 0, 'freePort');
    expect(port).toBeGreaterThan(0);
    expect(before.map((v) => v + port)).toEqual(before.map((_, r) => commerceLimit(w, 0, r)));
  });

  it('arsenal: ships and siege engines cost less, soldiers the same', () => {
    const { w, side, city } = world('venice');
    const sum = (kind: number): number => unitPrice(w, 0, kind).reduce((a, b) => a + b, 0);
    const kinds = [RAM, unitKindIndex('archer_ship'), SPEAR];
    const before = kinds.map(sum);
    tie(w, side, city, 'holder');
    const after = kinds.map(sum);
    expect(after[0]).toBeLessThan(before[0]! * 0.75);
    expect(after[1]).toBeLessThan(before[1]! * 0.75);
    expect(after[2]).toBe(before[2]);
  });

  it('quarantine: soldiers heal on their own land, out of battle, and nowhere else', () => {
    const { w, side, city } = world('ragusa');
    recomputeTerritory(w);
    const [home, abroad] = [units(w, 0, SPEAR, 20, 20, 1)[0]!, units(w, 0, SPEAR, 100, 20, 1)[0]!];
    for (const u of [home, abroad]) w.cols.hp[slotOf(u)] = 20;
    second(w, 3);
    expect(w.cols.hp[slotOf(home)]).toBe(20);
    tie(w, side, city, 'friend');
    second(w, 5);
    expect(w.cols.hp[slotOf(home)]).toBeGreaterThan(20);
    expect(w.cols.hp[slotOf(abroad)]).toBe(20);
  });

  it('walls: buildings gain hit points and lose them again, full ones stay full', () => {
    const { w, side, city } = world('kano');
    const capital = citySlots(w, 0)[0]!;
    const plain = maxHp(w, capital);
    second(w);
    tie(w, side, city, 'friend');
    second(w);
    expect(maxHp(w, capital)).toBeGreaterThan(plain);
    expect(w.cols.hp[capital]).toBe(maxHp(w, capital));
    w.sides.relationScore[side] = 0;
    second(w);
    expect(w.cols.hp[capital]).toBe(plain);
  });

  it('mercenaries: a soldier joins the holder now and then, a friend less often, and nobody without room', () => {
    const soldiersAfter = (how: 'friend' | 'holder', seconds: number, full = false): number => {
      const { w, side, city } = world('carthage');
      tie(w, side, city, how);
      if (full) w.sides.popCap[0] = 0;
      second(w, seconds);
      return popUsed(w, 0);
    };
    const wait = CITY_STATES[cityStateIndex('carthage')]!.power.amount / TICK_RATE;
    expect(soldiersAfter('holder', wait - 5)).toBe(0);
    expect(soldiersAfter('holder', wait + 5)).toBe(1);
    expect(soldiersAfter('friend', wait + 5)).toBe(0);
    expect(soldiersAfter('friend', wait * 3 + 5)).toBe(1);
    expect(soldiersAfter('holder', wait + 5, true)).toBe(0);
    expect(UNIT_KINDS[SPEAR]!.pop).toBe(1);
    expect(ECONOMY.startingPopCap).toBeGreaterThan(0);
  });
});
