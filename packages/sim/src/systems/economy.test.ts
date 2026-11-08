import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, ECONOMY, UNIT_KINDS, resourceIndex, unitKindIndex } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI, RELATION_WAR, setRelation, stockOf } from '../sides.js';
import { ENT_META, ENT_STRIDE, metaInside } from '@truce-or-war/protocol';
import { buildDigest } from '../digest.js';
import { writeRenderSnapshot } from '../view.js';
import { isHostileTo } from './combat.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { buildingKindIndex, removeBuilding, spawnBuilding } from '../buildings/buildings.js';
import { checkPlacement } from '../buildings/placement.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { idleCitizens } from './economy.js';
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

  it('shelters workers in the University too', () => {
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
    const { w } = farmWithWorkers(2);
    const before = w.sides.stock[FOOD]!;
    stepN(w, MIN);
    const rate = BUILDING_KINDS[FARM]!.workers!.ratePerMin;
    expect(w.sides.stock[FOOD]! - before).toBe(2 * rate * MILLI);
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
