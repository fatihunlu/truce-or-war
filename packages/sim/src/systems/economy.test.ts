import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, ECONOMY, RESOURCES, UNIT_KINDS, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { plainNations } from '../testing.js';
import { C_CAPITAL, C_UNIT } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, setRelation, stockOf } from '../sides.js';
import { ENT_META, ENT_STRIDE, metaInside } from '@truce-or-war/protocol';
import { buildDigest } from '../digest.js';
import { writeRenderSnapshot } from '../view.js';
import { isHostileTo } from './combat.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, removeBuilding, spawnBuilding } from '../buildings/buildings.js';
import { provinceSlots } from '../buildings/cities.js';
import { checkPlacement } from '../buildings/placement.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { commerceLimit, idleCitizens, rawRates } from './economy.js';
import { checkTrain, popUsed, queueKinds, unitPrice } from './production.js';
import { TASK_BUILD, TASK_GATHER, TASK_NONE, isSheltered } from './tasks.js';
import { recomputeTerritory } from './territory.js';

const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');
const MARKET = buildingKindIndex('market');
const FOOD = resourceIndex('food');
const WEALTH = resourceIndex('wealth');
const CITIZEN = unitKindIndex('citizen');
const SCOUT = unitKindIndex('scout');
const MIN = 1200;

function base(): { w: World; capital: number } {
  const w = createWorld({ seed: 1, map: { width: 64, height: 64 }, playerCount: 2 });
  plainNations(w);
  const capital = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  w.cols.mask[slotOf(capital)] = w.cols.mask[slotOf(capital)]! | C_CAPITAL;
  recomputeTerritory(w);
  return { w, capital };
}

function citizen(w: World, x: number, y: number, owner = 0): number {
  return spawnUnit(w, { kind: CITIZEN, owner, x: fxFromInt(x), y: fxFromInt(y), speed: 8192 });
}

function farmWithWorkers(n: number) {
  const { w, capital } = base();
  w.sides.smartCitizens[0] = 0;
  const farm = spawnBuilding(w, 0, FARM, 24, 20, { complete: true, city: capital });
  const workers = Array.from({ length: n }, (_, i) => citizen(w, 23 + i, 23));
  submitCommand(w, 0, { kind: 'work', units: workers, target: farm });
  stepN(w, 200); // walk there
  return { w, farm, workers, capital };
}

describe('workers inside buildings', () => {
  function inside() {
    const { w, capital } = base();
    w.sides.smartCitizens[0] = 0;
    const centre = spawnBuilding(w, 0, buildingKindIndex('culture_center'), 26, 19, { complete: true, city: capital });
    const artist = citizen(w, 25, 18);
    submitCommand(w, 0, { kind: 'work', units: [artist], target: centre });
    stepN(w, 120);
    return { w, centre, artist, slot: slotOf(artist) };
  }

  it('hides a citizen working in a sheltering building, and shows it as it leaves', () => {
    const { w, artist, slot } = inside();
    const snap = new Int32Array(w.entities.capacity * ENT_STRIDE);
    expect(isSheltered(w, slot)).toBe(true);
    writeRenderSnapshot(w, 0, snap);
    expect(metaInside(snap[slot * ENT_STRIDE + ENT_META]!)).toBe(true);
    submitCommand(w, 0, { kind: 'move', units: [artist], x: fxFromInt(40), y: fxFromInt(40) });
    stepN(w, 5);
    expect(isSheltered(w, slot)).toBe(false);
    writeRenderSnapshot(w, 0, snap);
    expect(metaInside(snap[slot * ENT_STRIDE + ENT_META]!)).toBe(false);
  });

  it('keeps farm workers outside', () => {
    const { w, capital } = base();
    w.sides.smartCitizens[0] = 0;
    const farm = spawnBuilding(w, 0, FARM, 26, 19, { complete: true, city: capital });
    const worker = citizen(w, 25, 18);
    submitCommand(w, 0, { kind: 'work', units: [worker], target: farm });
    stepN(w, 120);
    expect(w.cols.task[slotOf(worker)]).toBe(TASK_GATHER);
    expect(isSheltered(w, slotOf(worker))).toBe(false);
  });

  it('keeps enemies from targeting those inside, until the building is gone', () => {
    const { w, centre, slot, artist } = inside();
    setRelation(w.sides, 0, 1, RELATION_WAR);
    expect(isHostileTo(w, 1, slot)).toBe(false);
    removeBuilding(w, centre);
    expect(isSheltered(w, slot)).toBe(false);
    expect(isHostileTo(w, 1, slotOf(artist))).toBe(true);
  });

  it('lists the workers of a building for the panel', () => {
    const { w, centre, artist } = inside();
    expect(buildDigest(w, 0, centre).inspected!.workerHandles).toEqual([artist]);
  });

  it('counts workers and work places per resource and per city building kind', () => {
    const { w, farm, capital } = farmWithWorkers(1);
    spawnBuilding(w, 0, FARM, 28, 20, { complete: true, city: capital });
    spawnBuilding(w, 0, FARM, 28, 24, { complete: false, city: capital }); // unfinished: no places in the city row yet
    const slots = BUILDING_KINDS[FARM]!.workers!.max;
    const d = buildDigest(w, 0, capital);
    expect(d.jobs[WEALTH]).toEqual({ workers: 0, slots: 0, perCity: false });
    expect(d.inspected!.cityBuildings.find((r) => r.kind === FARM)).toEqual({ kind: FARM, count: 3, workers: 1, slots: 2 * slots });
    expect(buildDigest(w, 1, 0).jobs[FOOD]).toEqual({ workers: 0, slots: 0, perCity: true });
    expect(farm).toBeGreaterThan(0);
  });

  it('the resource bar counts the places the finished cities allow, not the cities a side could found', () => {
    const { w } = farmWithWorkers(1);
    const perFarm = BUILDING_KINDS[FARM]!.workers!.max;
    const academy = BUILDING_KINDS[buildingKindIndex('university')]!.workers!.max;
    const city = (): number => w.sides.farmsPerCity[0]! * perFarm;
    expect(perFarm).toBe(1);
    // One city: every farm it may hold, built or not.
    expect(buildDigest(w, 0, 0).jobs[FOOD]).toEqual({ workers: 1, slots: city(), perCity: true });
    expect(buildDigest(w, 0, 0).jobs[resourceIndex('knowledge')]).toEqual({ workers: 0, slots: academy, perCity: true });
    // A City Center foundation is not a city yet.
    const second = spawnBuilding(w, 0, CITY, 44, 44, { complete: false });
    expect(buildDigest(w, 0, 0).jobs[FOOD]!.slots).toBe(city());
    removeBuilding(w, second);
    spawnBuilding(w, 0, CITY, 44, 44, { complete: true });
    expect(buildDigest(w, 0, 0).jobs[FOOD]!.slots).toBe(2 * city());
    // Farms per city from research raise it.
    w.sides.farmsPerCity[0] = w.sides.farmsPerCity[0]! + 1;
    expect(buildDigest(w, 0, 0).jobs[FOOD]!.slots).toBe(2 * city());
    // Camps have no limit per city: the places built count.
    const camp = BUILDING_KINDS[buildingKindIndex('woodcutter_camp')]!.workers!.max;
    spawnBuilding(w, 0, buildingKindIndex('woodcutter_camp'), 10, 40, { complete: true });
    expect(buildDigest(w, 0, 0).jobs[resourceIndex('timber')]).toEqual({ workers: 0, slots: camp, perCity: false });
  });

  it('shelters workers in the Academy (content id university) too', () => {
    expect(BUILDING_KINDS[buildingKindIndex('university')]!.workersInside).toBe(true);
    expect(BUILDING_KINDS[FARM]!.workersInside).toBeUndefined();
  });
});

describe('culture', () => {
  it('needs artists: a Culture Center yields Culture only from the citizens working in it', () => {
    const { w, capital } = base();
    w.sides.smartCitizens[0] = 0;
    const centre = spawnBuilding(w, 0, buildingKindIndex('culture_center'), 26, 19, { complete: true, city: capital });
    const culture = resourceIndex('culture');
    stepN(w, MIN);
    expect(stockOf(w.sides, 0, culture)).toBe(0);
    const artists = [citizen(w, 25, 18), citizen(w, 25, 22)];
    submitCommand(w, 0, { kind: 'work', units: artists, target: centre });
    stepN(w, 200);
    const before = w.sides.stock[culture]!;
    stepN(w, MIN);
    const k = BUILDING_KINDS[buildingKindIndex('culture_center')]!;
    expect((w.sides.stock[culture]! - before) / MILLI).toBeCloseTo(2 * k.workers!.ratePerMin, 0);
  });

  it('allows one Culture Center per city', () => {
    const { w, capital } = base();
    const kind = buildingKindIndex('culture_center');
    spawnBuilding(w, 0, kind, 26, 19, { complete: true, city: capital });
    expect(checkPlacement(w, 0, kind, 12, 19).code).toBe('place.perCityLimit');
  });
});

describe('gathering', () => {
  it('produces each worker rate per minute exactly', () => {
    const { max, ratePerMin } = BUILDING_KINDS[FARM]!.workers!;
    const { w } = farmWithWorkers(max);
    const before = w.sides.stock[FOOD]!;
    stepN(w, MIN);
    expect(w.sides.stock[FOOD]! - before).toBe(max * ratePerMin * MILLI);
  });

  it('refuses workers beyond the slots', () => {
    const { w, workers } = farmWithWorkers(3);
    const tasks = workers.map((h) => w.cols.task[slotOf(h)]);
    expect(tasks.filter((t) => t === TASK_GATHER)).toHaveLength(BUILDING_KINDS[FARM]!.workers!.max);
    expect(tasks).toContain(TASK_NONE);
  });

  it('caps income at the commerce limit', () => {
    const { w } = farmWithWorkers(2);
    w.sides.commerce[FOOD] = 50;
    const before = w.sides.stock[FOOD]!;
    stepN(w, MIN);
    expect(w.sides.stock[FOOD]! - before).toBe(50 * MILLI);
  });

  it('gets an income and higher limits from every city beyond the capital (decision 0081)', () => {
    const { w, capital } = base();
    const { incomePerMin, perAgeMilli, commercePerMin } = ECONOMY.province;
    const rates = (): number[] => [...rawRates(w).slice(0, RESOURCES.length)];
    const limits = (): number[] => RESOURCES.map((_, r) => commerceLimit(w, 0, r));
    const byResource = (n: number, age = 0): number[] => RESOURCES.map((id) => n * Math.floor((incomePerMin[id] * (1000 + perAgeMilli * age)) / 1000));
    const bare = rates(); // the capital brings nothing by itself
    const before = limits();
    expect(bare).toEqual(byResource(0));
    const second = spawnBuilding(w, 0, CITY, 40, 19, { complete: true });
    w.cols.stability[slotOf(second)] = 100;
    expect(rates()).toEqual(byResource(1));
    expect(limits()).toEqual(before.map((v, r) => v + commercePerMin[RESOURCES[r]!]));
    w.sides.age[0] = 2;
    expect(rates()).toEqual(byResource(1, 2));
    const third = spawnBuilding(w, 0, CITY, 19, 42, { complete: true });
    w.cols.stability[slotOf(third)] = 100;
    expect(rates()).toEqual(byResource(2, 2));
    // Less while unsettled, and nothing while it assimilates after a capture or before it is built.
    w.cols.stability[slotOf(third)] = 0;
    expect(rates()[FOOD]!).toBeLessThan(byResource(2, 2)[FOOD]!);
    w.cols.assimilate[slotOf(third)] = 100;
    expect(rates()).toEqual(byResource(1, 2));
    expect(limits()[FOOD]).toBe(before[FOOD]! + commercePerMin.food);
    // The panel shows it for the new city and not for the capital.
    expect(buildDigest(w, 0, second).inspected!.brings).toEqual(byResource(1, 2));
    expect(buildDigest(w, 0, capital).inspected!.brings).toBeNull();
    // The other side's capital, once taken, is a further city like any other.
    const rival = spawnBuilding(w, 1, CITY, 42, 42, { complete: true });
    const r = slotOf(rival);
    w.cols.mask[r] = w.cols.mask[r]! | C_CAPITAL;
    w.cols.origOwner[r] = 1;
    w.cols.stability[r] = 100;
    w.cols.assimilate[slotOf(third)] = 0;
    w.cols.stability[slotOf(third)] = 100;
    expect(provinceSlots(w, 1)).toEqual([]);
    w.cols.owner[r] = 0;
    expect(provinceSlots(w, 0)).toEqual([slotOf(second), slotOf(third), r]);
    expect(rates()).toEqual(byResource(3, 2));
    // With its own capital gone, the first city left is the side's seat and brings nothing by itself.
    w.cols.owner[slotOf(capital)] = 1;
    expect(provinceSlots(w, 0)).toEqual([slotOf(third), r]);
  });

  it('gives passive market income', () => {
    const { w, capital } = base();
    spawnBuilding(w, 0, MARKET, 24, 24, { complete: true, city: capital });
    const before = w.sides.stock[WEALTH]!;
    stepN(w, MIN);
    expect(w.sides.stock[WEALTH]! - before).toBe(BUILDING_KINDS[MARKET]!.passiveIncome!.perMin * MILLI);
  });

  it('moves builders straight to work when an economic building finishes', () => {
    const { w } = base();
    w.sides.smartCitizens[0] = 0;
    const a = citizen(w, 25, 25);
    submitCommand(w, 0, { kind: 'build', building: FARM, tileX: 24, tileY: 20, units: [a] });
    stepN(w, 5);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_BUILD);
    stepN(w, BUILDING_KINDS[FARM]!.buildTicks + 100);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_GATHER);
  });
});

describe('smart citizens', () => {
  it('idle citizens find nearby construction on their own', () => {
    const { w, capital } = base();
    const a = citizen(w, 25, 25);
    spawnBuilding(w, 0, FARM, 24, 20, { complete: false, city: capital });
    expect(idleCitizens(w, 0)).toEqual([a]);
    stepN(w, ECONOMY.smartIdleTicks + 2);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_BUILD);
    expect(idleCitizens(w, 0)).toEqual([]);
  });

  it('can be turned off per side with a command', () => {
    const { w, capital } = base();
    const a = citizen(w, 25, 25);
    spawnBuilding(w, 0, FARM, 24, 20, { complete: false, city: capital });
    submitCommand(w, 0, { kind: 'setSmartCitizens', units: [], enabled: false });
    stepN(w, ECONOMY.smartIdleTicks * 3);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_NONE);
    expect(w.sides.smartCitizens[0]).toBe(0);
    expect(w.sides.smartCitizens[1]).toBe(1);
  });
});

describe('training and population', () => {
  it('queues at the terraced price, reserves population and spawns after the training time', () => {
    const { w, capital } = base();
    const price = unitPrice(w, 0, CITIZEN)[FOOD]!;
    const before = stockOf(w.sides, 0, FOOD);
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: 2 });
    stepN(w, 3);
    expect(queueKinds(w, slotOf(capital))).toEqual([CITIZEN, CITIZEN]);
    expect(stockOf(w.sides, 0, FOOD)).toBeLessThanOrEqual(before - 2 * price);
    expect(popUsed(w, 0)).toBe(2);
    stepN(w, UNIT_KINDS[CITIZEN]!.trainTicks);
    expect(queueKinds(w, slotOf(capital))).toEqual([CITIZEN]);
    expect(idleCitizens(w, 0)).toHaveLength(1);
    expect(popUsed(w, 0)).toBe(2);
  });

  it('lists every queued production of the side in the digest, front entries with progress', () => {
    const { w, capital } = base();
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: 2 });
    stepN(w, 3);
    const d = buildDigest(w, 0, 0);
    expect(d.production.map((p) => [p.unit, p.batch, p.building])).toEqual([[CITIZEN, 1, capital], [CITIZEN, 1, capital]]);
    expect(d.production[1]!.progressMilli).toBe(0);
    stepN(w, Math.floor(UNIT_KINDS[CITIZEN]!.trainTicks / 2));
    const half = buildDigest(w, 0, 0).production[0]!.progressMilli;
    expect(half).toBeGreaterThan(300);
    expect(half).toBeLessThan(700);
    expect(buildDigest(w, 1, 0).production).toEqual([]);
  });

  it('enforces queue length, population cap and trainable kinds', () => {
    const { w, capital } = base();
    for (let r = 0; r < 6; r++) w.sides.stock[r] = 100000 * MILLI;
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: 9 });
    stepN(w, 3);
    expect(queueKinds(w, slotOf(capital))).toHaveLength(ECONOMY.queueLength);
    expect(checkTrain(w, 0, capital, CITIZEN)).toBe('train.queueFull');
    w.sides.popCap[0] = ECONOMY.queueLength;
    const farm = spawnBuilding(w, 0, FARM, 24, 20, { complete: true, city: capital });
    expect(checkTrain(w, 0, farm, CITIZEN)).toBe('train.notTrainable');
    const second = spawnBuilding(w, 0, CITY, 40, 19, { complete: true });
    expect(checkTrain(w, 0, second, SCOUT)).toBe('train.popCap');
    expect(checkTrain(w, 1, capital, CITIZEN)).toBe('train.notTrainable');
  });

  it('cancel refunds the base cost and frees the population', () => {
    const { w, capital } = base();
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: SCOUT, count: 1 });
    stepN(w, 3);
    const mid = stockOf(w.sides, 0, FOOD);
    submitCommand(w, 0, { kind: 'cancelTrain', units: [], building: capital, index: 0 });
    stepN(w, 3);
    expect(stockOf(w.sides, 0, FOOD)).toBe(mid + UNIT_KINDS[SCOUT]!.cost.food!);
    expect(popUsed(w, 0)).toBe(0);
    expect(queueKinds(w, slotOf(capital))).toEqual([]);
  });

  it('keeps queues, progress and income remainders across snapshot and restore', () => {
    const { w, capital } = farmWithWorkers(2);
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: 3 });
    stepN(w, 137);
    expect(queueKinds(w, slotOf(capital))).toHaveLength(3);
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    stepN(w, 900);
    stepN(r, 900);
    expect(hashState(r)).toBe(hashState(w));
  });
});

describe('rally points', () => {
  /** A capital with plenty of stock, smart citizens off, and the handles of units it trains. */
  function trainer() {
    const { w, capital } = base();
    w.sides.smartCitizens[0] = 0;
    for (let r = 0; r < 6; r++) w.sides.stock[r] = 100000 * MILLI;
    const before = new Set<number>();
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1) before.add(s);
    const trained = (): number[] => {
      const out: number[] = [];
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && !before.has(s) && (w.cols.mask[s]! & C_UNIT) !== 0) out.push(s);
      return out;
    };
    return { w, capital, trained };
  }
  const at = (w: World, s: number): [number, number] => [w.cols.posX[s]! >> 16, w.cols.posY[s]! >> 16];

  it('sends trained units to the rally point', () => {
    const { w, capital, trained } = trainer();
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: fxFromInt(34) + 32768, y: fxFromInt(30) + 32768, target: 0 });
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: SCOUT, count: 1 });
    stepN(w, 1500);
    const [s] = trained();
    expect(s).toBeDefined();
    const [x, y] = at(w, s!);
    expect(Math.abs(x - 34) + Math.abs(y - 30)).toBeLessThanOrEqual(2);
  });

  it('puts trained citizens to work at a rally building, and sends the rest to its spot when it is full', () => {
    const { w, capital, trained } = trainer();
    const farm = spawnBuilding(w, 0, FARM, 26, 19, { complete: true, city: capital });
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: fxFromInt(27), y: fxFromInt(20), target: farm });
    const places = BUILDING_KINDS[FARM]!.workers!.max;
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: places + 1 });
    stepN(w, 4000);
    const citizens = trained();
    expect(citizens).toHaveLength(places + 1);
    expect(citizens.filter((s) => w.cols.task[s] === TASK_GATHER && w.cols.taskTarget[s] === farm)).toHaveLength(places);
    const extra = citizens.find((s) => w.cols.task[s] !== TASK_GATHER)!;
    const [x, y] = at(w, extra);
    expect(Math.abs(x - 27) + Math.abs(y - 20)).toBeLessThanOrEqual(3);
  });

  it('keeps units by the building without a rally point, and clears it on request', () => {
    const { w, capital, trained } = trainer();
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: fxFromInt(40), y: fxFromInt(40), target: 0 });
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: 0, y: 0, target: 0 });
    submitCommand(w, 0, { kind: 'train', units: [], building: capital, unit: CITIZEN, count: 1 });
    stepN(w, 800);
    const [s] = trained();
    const [x, y] = at(w, s!);
    expect(Math.abs(x - 20) + Math.abs(y - 21)).toBeLessThanOrEqual(4);
    expect(buildDigest(w, 0, capital).inspected!.rally).toBeNull();
  });

  it('accepts rally points only on own training buildings, and reports them to the owner', () => {
    const { w, capital } = trainer();
    const farm = spawnBuilding(w, 0, FARM, 26, 19, { complete: true, city: capital });
    submitCommand(w, 0, { kind: 'setRally', units: [], building: farm, x: fxFromInt(30), y: fxFromInt(30), target: 0 });
    submitCommand(w, 1, { kind: 'setRally', units: [], building: capital, x: fxFromInt(30), y: fxFromInt(30), target: 0 });
    stepN(w, 3);
    expect(w.cols.rallyX[slotOf(farm)]).toBe(0);
    expect(w.cols.rallyX[slotOf(capital)]).toBe(0);
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: fxFromInt(30), y: fxFromInt(31), target: farm });
    stepN(w, 3);
    const d = buildDigest(w, 0, capital).inspected!;
    expect(d.rallyable).toBe(true);
    expect(d.rally).toMatchObject({ x: fxFromInt(30), y: fxFromInt(31), target: farm });
    expect(buildDigest(w, 0, farm).inspected!.rallyable).toBe(false);
    expect(buildDigest(w, 1, capital).inspected!.rally).toBeNull();
  });

  it('keeps rally points in the hash, snapshots and replays', () => {
    const { w, capital } = trainer();
    const plain = hashState(w);
    submitCommand(w, 0, { kind: 'setRally', units: [], building: capital, x: fxFromInt(30), y: fxFromInt(31), target: 0 });
    stepN(w, 3);
    expect(hashState(w)).not.toBe(plain);
    const r = restoreWorld(snapshotWorld(w));
    expect(r.cols.rallyY[slotOf(capital)]).toBe(fxFromInt(31));
    const out: number[] = [];
    const cmd = { kind: 'setRally' as const, units: [], building: capital, x: 5, y: 6, target: 7 };
    encodeCommand(cmd, out);
    expect(decodeCommand(out, 0)).toEqual([cmd, out.length]);
  });
});

describe('workers hold their place', () => {
  it('each worker claims its own spot and stays there while working', () => {
    const { w, capital } = base();
    w.sides.smartCitizens[0] = 0;
    const CAMP = buildingKindIndex('woodcutter_camp');
    const camp = spawnBuilding(w, 0, CAMP, 24, 20, { complete: true, city: capital });
    // All five start bunched together on one side, so they would pick the same nearest tile.
    const workers = Array.from({ length: 5 }, (_, i) => citizen(w, 28, 24 + (i % 2)));
    submitCommand(w, 0, { kind: 'work', units: workers, target: camp });
    stepN(w, 300);
    const tiles = workers.map((h) => `${w.cols.posX[slotOf(h)]! >> 16},${w.cols.posY[slotOf(h)]! >> 16}`);
    expect(new Set(tiles).size).toBe(5);
    const before = workers.map((h) => [w.cols.posX[slotOf(h)], w.cols.posY[slotOf(h)]]);
    stepN(w, 300);
    expect(workers.map((h) => [w.cols.posX[slotOf(h)], w.cols.posY[slotOf(h)]])).toEqual(before);
    expect(workers.every((h) => w.cols.task[slotOf(h)] === TASK_GATHER)).toBe(true);
  });

  it('a unit walking through a work site is pushed aside, the worker is not', () => {
    const { w } = farmWithWorkers(1);
    const worker = [...Array(w.entities.highWater).keys()].find((s) => w.cols.task[s] === TASK_GATHER)!;
    const at = [w.cols.posX[worker], w.cols.posY[worker]];
    const walker = citizen(w, (w.cols.posX[worker]! >> 16) - 3, w.cols.posY[worker]! >> 16);
    submitCommand(w, 0, { kind: 'move', units: [walker], x: w.cols.posX[worker]! + 3 * 65536, y: w.cols.posY[worker]! });
    stepN(w, 200);
    expect([w.cols.posX[worker], w.cols.posY[worker]]).toEqual(at);
  });
});
