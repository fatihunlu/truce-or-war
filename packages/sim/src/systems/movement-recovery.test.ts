import { describe, expect, it } from 'vitest';
import { RESOURCE_COUNT, unitKindIndex } from '@truce-or-war/content';
import { C_MOVING } from '../ecs/columns.js';
import { isAlive, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { MILLI } from '../sides.js';
import { stepN } from '../step.js';
import { buildingKindIndex, buildingPrice, spawnBuilding } from '../buildings/buildings.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { unitSpeed } from '../units/stats.js';
import { TASK_NONE } from './tasks.js';

const SPEAR = unitKindIndex('spearman');
const CITIZEN = unitKindIndex('citizen');
const FARM = buildingKindIndex('farm');
const CITY = buildingKindIndex('city_center');
const BARRACKS = buildingKindIndex('barracks');

function world(): World {
  const w = createWorld({ seed: 8, map: { width: 64, height: 64 }, playerCount: 2 });
  w.sides.smartCitizens[0] = 0;
  return w;
}

function unit(w: World, kind: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner: 0, x: fxFromInt(x) + FX_ONE / 2, y: fxFromInt(y) + FX_ONE / 2, speed: unitSpeed(w, 0, kind) });
}

describe('movement recovery', () => {
  it('re-plans when a building is placed across a planned path', () => {
    const w = world();
    // A wall with one gap forces a path; a building then fills the gap.
    for (let y = 0; y < 64; y++) if (y < 30 || y > 33) spawnBuilding(w, 1, FARM, 31, y - (y % 2), { complete: true });
    const u = unit(w, SPEAR, 10, 31);
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(50), y: fxFromInt(10) });
    stepN(w, 40);
    spawnBuilding(w, 1, FARM, 31, 30, { complete: true }); // closes the gap's top half
    stepN(w, 1500);
    const s = slotOf(u);
    expect(w.cols.mask[s]! & C_MOVING).toBe(0);
    expect(Math.abs(w.cols.posX[s]! - fxFromInt(50))).toBeLessThan(2 * FX_ONE);
  });

  it('stops a unit that cannot reach its destination instead of walking forever', () => {
    const w = world();
    // Box in the destination with buildings.
    for (const [x, y] of [[28, 28], [30, 28], [32, 28], [28, 30], [32, 30], [28, 32], [30, 32], [32, 32]] as const) spawnBuilding(w, 1, FARM, x, y, { complete: true });
    const u = unit(w, SPEAR, 10, 10);
    submitCommand(w, 0, { kind: 'move', units: [u], x: fxFromInt(30) + FX_ONE, y: fxFromInt(30) + FX_ONE });
    stepN(w, 2000);
    expect(w.cols.mask[slotOf(u)]! & C_MOVING).toBe(0);
  });

  it('makes a citizen give up a building it cannot reach', () => {
    const w = world();
    const target = spawnBuilding(w, 0, FARM, 30, 30, { complete: false });
    for (const [x, y] of [[28, 28], [30, 28], [32, 28], [28, 30], [32, 30], [28, 32], [30, 32], [32, 32]] as const) spawnBuilding(w, 1, FARM, x, y, { complete: true });
    const c = unit(w, CITIZEN, 10, 10);
    submitCommand(w, 0, { kind: 'work', units: [c], target });
    stepN(w, 3000);
    expect(w.cols.task[slotOf(c)]).toBe(TASK_NONE);
  });
});

describe('demolish', () => {
  function rich(w: World): void {
    for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[r] = 10000 * MILLI;
  }

  it('refunds the base price of an unfinished building', () => {
    const w = world();
    rich(w);
    const price = buildingPrice(w, 0, BARRACKS); // the first one: base price
    const site = spawnBuilding(w, 0, BARRACKS, 20, 20, { complete: false });
    const before = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    submitCommand(w, 0, { kind: 'demolish', units: [], target: site });
    stepN(w, 3);
    expect(isAlive(w.entities, site)).toBe(false);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before.map((v, i) => v + price[i]! * MILLI));
  });

  it('refunds nothing for a finished building, and refuses city centres and foreign buildings', () => {
    const w = world();
    rich(w);
    const done = spawnBuilding(w, 0, FARM, 20, 20, { complete: true });
    const city = spawnBuilding(w, 0, CITY, 40, 40, { complete: true });
    const theirs = spawnBuilding(w, 1, FARM, 10, 40, { complete: true });
    const before = Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT));
    for (const target of [done, city, theirs]) submitCommand(w, 0, { kind: 'demolish', units: [], target });
    stepN(w, 3);
    expect(isAlive(w.entities, done)).toBe(false);
    expect(isAlive(w.entities, city)).toBe(true);
    expect(isAlive(w.entities, theirs)).toBe(true);
    expect(Array.from(w.sides.stock.subarray(0, RESOURCE_COUNT))).toEqual(before);
  });
});
