import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, CITY_WORKS, COMBAT, ECONOMY, RESOURCES, RESOURCE_COUNT } from '@truce-or-war/content';
import { ENT_STRIDE, ENT_WORKS, worksLook, worksNow } from '@truce-or-war/protocol';
import { plainNations } from '../testing.js';
import { buildingKindIndex, spawnBuilding } from '../buildings/buildings.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { buildDigest } from '../digest.js';
import { slotOf } from '../ecs/entities.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { captureCity } from './capture.js';
import { checkCityWork, setWorkLevel, workLevel, workQueue } from './city-works.js';
import { cappedRate, commerceLimit, rawRates } from './economy.js';
import { assignWork } from './tasks.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');
const MARKET = buildingKindIndex('market');
const UNIVERSITY = buildingKindIndex('university');
const work = (id: string): number => CITY_WORKS.findIndex((k) => k.id === id);
const res = (id: (typeof RESOURCES)[number]): number => RESOURCES.indexOf(id);
const BAKERY = work('bakery');
const first = (id: string) => CITY_WORKS[work(id)]!.levels[0]!;
const farmRate = BUILDING_KINDS[FARM]!.workers!.ratePerMin;

/** Two sides; side 0 is in the fourth age with two cities, rich. */
function base(): { w: World; city: number; second: number } {
  const w = createWorld({ seed: 1, map: { width: 96, height: 64 }, playerCount: 2 });
  plainNations(w);
  const city = spawnBuilding(w, 0, CITY, 18, 18, { complete: true });
  const second = spawnBuilding(w, 0, CITY, 60, 18, { complete: true });
  recomputeTerritory(w);
  for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 10000 * MILLI;
  w.sides.age[0] = 3;
  // Nothing is earned, so the stock shows prices alone.
  w.sides.incomeMilli[0] = 0;
  // Calm cities, so their output is full.
  for (const h of [city, second]) w.cols.stability[slotOf(h)] = 100;
  return { w, city, second };
}

/** A finished farm of `city` with its worker at work. */
function farm(w: World, city: number, tx: number, ty: number): void {
  const b = spawnBuilding(w, 0, FARM, tx, ty, { complete: true, city });
  const u = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(tx - 1), y: fxFromInt(ty), speed: 8192 });
  assignWork(w, [slotOf(u)], b);
  stepN(w, 60);
}

const stock = (w: World, p = 0): number[] => Array.from(w.sides.stock.subarray(p * RESOURCE_COUNT, (p + 1) * RESOURCE_COUNT));

describe('city works (decision 0073)', () => {
  it('open with the fourth age, one level per age, at a finished own city centre only', () => {
    const { w, city } = base();
    w.sides.age[0] = 2;
    expect(checkCityWork(w, 0, city, BAKERY)).toBe('upgrade.age');
    w.sides.age[0] = 3;
    expect(checkCityWork(w, 0, city, BAKERY)).toBe('ok');
    expect(checkCityWork(w, 1, city, BAKERY)).toBe('upgrade.notHere');
    expect(checkCityWork(w, 0, city, CITY_WORKS.length)).toBe('upgrade.none');
    const market = spawnBuilding(w, 0, MARKET, 28, 18, { complete: true, city });
    expect(checkCityWork(w, 0, market, BAKERY)).toBe('upgrade.notHere');
    const site = spawnBuilding(w, 0, CITY, 18, 40, { complete: false });
    expect(checkCityWork(w, 0, site, BAKERY)).toBe('upgrade.notHere');
    for (let l = 0; l < CITY_WORKS[BAKERY]!.levels.length; l++) setWorkLevel(w, slotOf(city), BAKERY, l + 1);
    expect(checkCityWork(w, 0, city, BAKERY)).toBe('upgrade.max');
    w.sides.stock.fill(0);
    expect(checkCityWork(w, 0, city, work('mint'))).toBe('upgrade.cannotAfford');
  });

  it('take their price at once and are built one after another, while another city works on its own', () => {
    const { w, city, second } = base();
    const before = stock(w);
    for (const id of ['bakery', 'mint', 'foundry']) submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work(id) });
    // Asked for twice, it is still queued and paid for once.
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('mint') });
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: second, work: work('mint') });
    stepN(w, 3);
    expect(workQueue(w, slotOf(city))).toEqual([work('mint'), work('foundry')]);
    expect(buildDigest(w, 0, city).inspected!.works).toMatchObject({ now: BAKERY, queue: [work('mint'), work('foundry')] });
    for (const id of ['bakery', 'mint', 'foundry']) expect(checkCityWork(w, 0, city, work(id))).toBe('upgrade.busy');
    expect(checkCityWork(w, 0, city, work('sawmill'))).toBe('ok');
    for (const r of ['timber', 'metal', 'wealth'] as const) {
      const paid = ['bakery', 'mint', 'foundry', 'mint'].reduce((sum, id) => sum + (first(id).cost[r] ?? 0), 0);
      expect(stock(w)[res(r)], r).toBe(before[res(r)]! - paid * MILLI);
    }
    stepN(w, first('bakery').ticks);
    expect(workLevel(w, slotOf(city), BAKERY)).toBe(1);
    expect(workLevel(w, slotOf(city), work('mint'))).toBe(0);
    expect(w.cols.workNow[slotOf(city)]).toBe(work('mint') + 1);
    stepN(w, first('mint').ticks + 3);
    expect(workLevel(w, slotOf(city), work('mint'))).toBe(1);
    expect(workLevel(w, slotOf(second), work('mint'))).toBe(1);
    stepN(w, first('foundry').ticks + 3);
    expect(workLevel(w, slotOf(city), work('foundry'))).toBe(1);
    expect(w.cols.workNow[slotOf(city)]).toBe(0);
  });

  it('can all be asked for at once', () => {
    const { w, city } = base();
    CITY_WORKS.forEach((_, k) => submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: k }));
    stepN(w, CITY_WORKS.reduce((n, k) => n + k.levels[0]!.ticks, 0) + 10);
    for (let k = 0; k < CITY_WORKS.length; k++) expect(workLevel(w, slotOf(city), k)).toBe(1);
  });

  it('refund a cancelled work, and one taken off the queue; the next begins when the one under way is stopped', () => {
    const { w, city } = base();
    const s = slotOf(city);
    const before = stock(w);
    for (const id of ['bakery', 'mint', 'foundry']) submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work(id) });
    stepN(w, 20);
    submitCommand(w, 0, { kind: 'cancelCityWork', units: [], building: city, work: work('mint') });
    stepN(w, 3);
    expect(workQueue(w, s)).toEqual([work('foundry')]);
    expect(w.cols.workNow[s]).toBe(BAKERY + 1);
    submitCommand(w, 0, { kind: 'cancelCityWork', units: [], building: city, work: BAKERY });
    // Another side cannot stop it, and one that is not asked for changes nothing.
    submitCommand(w, 1, { kind: 'cancelCityWork', units: [], building: city, work: work('foundry') });
    submitCommand(w, 0, { kind: 'cancelCityWork', units: [], building: city, work: work('sawmill') });
    stepN(w, 3);
    expect(w.cols.workNow[s]).toBe(work('foundry') + 1);
    expect(workQueue(w, s)).toEqual([]);
    submitCommand(w, 0, { kind: 'cancelCityWork', units: [], building: city, work: work('foundry') });
    stepN(w, 3);
    expect(stock(w)).toEqual(before);
    stepN(w, first('bakery').ticks);
    expect(workLevel(w, s, BAKERY)).toBe(0);
  });

  it('raise the output of their own city only, adding small sources up before rounding', () => {
    const { w, city, second } = base();
    // The second city brings some by itself (decision 0081).
    const alone = rawRates(w)[res('food')]!;
    farm(w, city, 26, 18);
    farm(w, city, 26, 24);
    farm(w, second, 70, 18);
    const food = res('food');
    expect(rawRates(w)[food]).toBe(alone + farmRate * 3);
    setWorkLevel(w, slotOf(city), BAKERY, 1);
    // Two of the three farms belong to the city with the bakery.
    expect(rawRates(w)[food]).toBe(alone + farmRate * 3 + Math.floor((farmRate * 2 * first('bakery').outputMilli) / 1000));
    setWorkLevel(w, slotOf(city), BAKERY, 0);
    setWorkLevel(w, slotOf(second), work('mint'), 1);
    expect(rawRates(w)[food]).toBe(alone + farmRate * 3);
  });

  it('raise passive income too (the mint and a market)', () => {
    const { w, city } = base();
    const alone = rawRates(w)[res('wealth')]!;
    spawnBuilding(w, 0, MARKET, 28, 18, { complete: true, city });
    const income = BUILDING_KINDS[MARKET]!.passiveIncome!.perMin;
    expect(rawRates(w)[res('wealth')]).toBe(alone + income);
    setWorkLevel(w, slotOf(city), work('mint'), 1);
    expect(rawRates(w)[res('wealth')]).toBe(alone + income + Math.floor((income * first('mint').outputMilli) / 1000));
  });

  it('raise the commerce limit, so a side at its limit gains as well', () => {
    const { w, city, second } = base();
    const food = res('food');
    rawRates(w);
    const limit = commerceLimit(w, 0, food);
    expect(limit).toBe(ECONOMY.commerceLimitPerMin.food + ECONOMY.province.commercePerMin.food);
    setWorkLevel(w, slotOf(city), BAKERY, 1);
    setWorkLevel(w, slotOf(second), BAKERY, 1);
    const raw = rawRates(w);
    expect(commerceLimit(w, 0, food)).toBe(limit + 2 * first('bakery').commerce);
    raw[food] = 100000;
    expect(cappedRate(w, raw, 0, food)).toBe(limit + 2 * first('bakery').commerce);
    expect(buildDigest(w, 0, 0).commerce[food]).toBe(limit + 2 * first('bakery').commerce);
    expect(commerceLimit(w, 1, food)).toBe(ECONOMY.commerceLimitPerMin.food);
  });

  it('go with a captured city: finished works serve the new owner after assimilation, work in progress is lost', () => {
    const { w, city } = base();
    const s = slotOf(city);
    const food = res('food');
    setWorkLevel(w, s, BAKERY, 1);
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('mint') });
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('sawmill') });
    stepN(w, 3);
    captureCity(w, s, 1);
    expect(w.cols.workNow[s]).toBe(0);
    expect(workQueue(w, s)).toEqual([]);
    expect(workLevel(w, s, BAKERY)).toBe(1);
    const base0 = ECONOMY.commerceLimitPerMin.food;
    rawRates(w);
    expect([commerceLimit(w, 0, food), commerceLimit(w, 1, food)]).toEqual([base0, base0]);
    w.sides.age[1] = 3;
    for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[RESOURCE_COUNT + r] = 1000 * MILLI;
    expect(checkCityWork(w, 1, city, work('mint'))).toBe('upgrade.assimilating');
    stepN(w, COMBAT.assimilateTicks + 20);
    rawRates(w);
    expect(commerceLimit(w, 1, food)).toBe(base0 + first('bakery').commerce);
    expect(checkCityWork(w, 1, city, work('mint'))).toBe('ok');
  });

  it('show in the digest and in the render snapshot', () => {
    const { w, city } = base();
    setWorkLevel(w, slotOf(city), BAKERY, 1);
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('playhouse') });
    stepN(w, 3 + first('playhouse').ticks / 2);
    const info = buildDigest(w, 0, city).inspected!.works!;
    expect(info.works).toHaveLength(CITY_WORKS.length);
    expect(info.works[BAKERY]).toMatchObject({ level: 1, outputMilli: first('bakery').outputMilli, commerce: first('bakery').commerce });
    expect(info.now).toBe(work('playhouse'));
    expect(info.progressMilli).toBeGreaterThan(450);
    expect(info.progressMilli).toBeLessThan(550);
    // Nothing of it for another side's city or another building.
    expect(buildDigest(w, 1, city).inspected!.works).toBeNull();
    const out = new Int32Array(w.entities.capacity * ENT_STRIDE);
    writeRenderSnapshot(w, 0, out);
    const works = out[slotOf(city) * ENT_STRIDE + ENT_WORKS]!;
    expect(worksLook(works, BAKERY)).toBe(1);
    expect(worksLook(works, work('mint'))).toBe(0);
    expect(worksNow(works)).toBe(work('playhouse'));
  });

  it('hold every work a city can have, at any level', () => {
    const { w, city } = base();
    const s = slotOf(city);
    for (let k = 0; k < 16; k++) setWorkLevel(w, s, k, (k * 7 + 3) % 16);
    for (let k = 0; k < 16; k++) expect(workLevel(w, s, k), `work ${k}`).toBe((k * 7 + 3) % 16);
  });

  it('replay the same: commands encode, and a save mid-work, with a queue, continues to the same state', () => {
    for (const cmd of [{ kind: 'upgradeCityWork', units: [], building: 7, work: 3 }, { kind: 'cancelCityWork', units: [], building: 7, work: 3 }] as const) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)).toEqual([cmd, out.length]);
    }
    const { w, city } = base();
    spawnBuilding(w, 0, UNIVERSITY, 28, 18, { complete: true, city });
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('printing_house') });
    submitCommand(w, 0, { kind: 'upgradeCityWork', units: [], building: city, work: work('mint') });
    stepN(w, 100);
    const copy = restoreWorld(snapshotWorld(w));
    stepN(w, first('printing_house').ticks);
    stepN(copy, first('printing_house').ticks);
    expect(workLevel(copy, slotOf(city), work('printing_house'))).toBe(1);
    expect(copy.cols.workNow[slotOf(city)]).toBe(work('mint') + 1);
    expect(hashState(copy)).toBe(hashState(w));
  });
});
