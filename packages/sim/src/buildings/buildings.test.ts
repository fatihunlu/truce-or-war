import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, ECONOMY, MAP_GEN, TILE, TILE_MINE_SITE, resourceIndex } from '@truce-or-war/content';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { handleOf, slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { passable } from '../nav/grid.js';
import { createMatch } from '../replay.js';
import { MILLI, stockOf } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { TASK_BUILD, TASK_NONE, TASK_REPAIR } from '../systems/tasks.js';
import { recomputeTerritory } from '../systems/territory.js';
import { NO_OWNER, createWorld, spawnUnit, type World } from '../world.js';
import { buildingKindIndex, buildingPrice, countBuildings, removeBuilding, spawnBuilding } from './buildings.js';
import { capitalSlot, citySlots } from './cities.js';
import { checkPlacement } from './placement.js';

const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');
const CAMP = buildingKindIndex('woodcutter_camp');
const MINE = buildingKindIndex('mine');
const MARKET = buildingKindIndex('market');
const FORT = buildingKindIndex('fort');
const TIMBER = resourceIndex('timber');
const W = 64;

/** 64x64 open world with a finished capital for side 0 at origin (19, 19) and territory claimed. */
function base(): { w: World; capital: number } {
  const w = createWorld({ seed: 1, map: { width: W, height: W }, playerCount: 2 });
  const capital = spawnBuilding(w, 0, CITY, 19, 19, { complete: true });
  w.cols.mask[slotOf(capital)] = w.cols.mask[slotOf(capital)]! | C_CAPITAL;
  recomputeTerritory(w);
  return { w, capital };
}

function rich(w: World, player = 0): void {
  for (let r = 0; r < 6; r++) w.sides.stock[player * 6 + r] = 100000 * MILLI;
}

function citizen(w: World, x: number, y: number, owner = 0): number {
  return spawnUnit(w, { kind: 0, owner, x: fxFromInt(x), y: fxFromInt(y), speed: 8192 });
}

function findBuilding(w: World, kind: number, tileX: number): number {
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && w.cols.kind[s] === kind && w.cols.tileX[s] === tileX) return s;
  }
  return -1;
}

describe('placement rules', () => {
  it('accepts a farm inside own territory and the economic radius', () => {
    const { w, capital } = base();
    const r = checkPlacement(w, 0, FARM, 24, 20);
    expect(r.code).toBe('ok');
    expect(r.city).toBe(capital);
  });

  it('rejects out of bounds, blocked footprints and foreign or neutral territory', () => {
    const { w } = base();
    expect(checkPlacement(w, 0, FARM, -1, 20).code).toBe('place.outOfBounds');
    expect(checkPlacement(w, 0, FARM, 63, 20).code).toBe('place.outOfBounds');
    expect(checkPlacement(w, 0, FARM, 19, 19).code).toBe('place.blocked');
    expect(checkPlacement(w, 0, FARM, 50, 50).code).toBe('place.notOwnTerritory');
    expect(checkPlacement(w, 1, FARM, 24, 20).code).toBe('place.notOwnTerritory');
    w.nav.grid.cost[20 * W + 25] = 0;
    expect(checkPlacement(w, 0, FARM, 24, 20).code).toBe('place.blocked');
  });

  it('requires forest near a woodcutter camp and a mine site under a mine', () => {
    const { w } = base();
    expect(checkPlacement(w, 0, CAMP, 24, 20).code).toBe('place.noForest');
    for (let y = 18; y < 22; y++) for (let x = 27; x < 29; x++) w.terrain.tiles[y * W + x] = TILE.forest;
    expect(checkPlacement(w, 0, CAMP, 24, 20).code).toBe('ok');
    expect(checkPlacement(w, 0, MINE, 15, 24).code).toBe('place.noMineSite');
    w.terrain.tiles[25 * W + 16] = TILE.hills | TILE_MINE_SITE;
    expect(checkPlacement(w, 0, MINE, 15, 24).code).toBe('ok');
  });

  it('requires the economic radius, one market per city and the farm limit', () => {
    const { w } = base();
    rich(w);
    w.sides.borderBonus[0] = 8;
    recomputeTerritory(w);
    // Footprint centre about 15.5 tiles out: inside the enlarged border, beyond the 12-tile radius.
    expect(checkPlacement(w, 0, FARM, 35, 20).code).toBe('place.outsideEconomicRadius');
    const city = handleOf(w.entities, capitalSlot(w, 0));
    spawnBuilding(w, 0, MARKET, 24, 24, { complete: true, city });
    expect(checkPlacement(w, 0, MARKET, 14, 24).code).toBe('place.perCityLimit');
    for (let i = 0; i < ECONOMY.farmsPerCity; i++) spawnBuilding(w, 0, FARM, 12 + 2 * i, 14, { complete: true, city });
    expect(checkPlacement(w, 0, FARM, 24, 18).code).toBe('place.farmLimit');
  });

  it('enforces the city limit and city spacing', () => {
    const { w } = base();
    rich(w);
    w.sides.borderBonus[0] = 20;
    recomputeTerritory(w);
    expect(checkPlacement(w, 0, CITY, 30, 19).code).toBe('place.tooCloseToCity');
    expect(checkPlacement(w, 0, CITY, 42, 19).code).toBe('ok');
    w.sides.cityLimit[0] = 1;
    expect(checkPlacement(w, 0, CITY, 42, 19).code).toBe('place.cityLimit');
  });

  it('charges the terraced price and refuses what the side cannot afford', () => {
    const { w } = base();
    const p0 = buildingPrice(w, 0, FARM)[TIMBER]!;
    spawnBuilding(w, 0, FARM, 24, 20, { complete: true });
    expect(buildingPrice(w, 0, FARM)[TIMBER]).toBe(p0 + Math.floor((p0 * BUILDING_KINDS[FARM]!.terraceMilli) / 1000));
    w.sides.stock[TIMBER] = 0;
    expect(checkPlacement(w, 0, FARM, 27, 20).code).toBe('place.cannotAfford');
  });
});

describe('construction and repair', () => {
  it('build command pays, places a blocking foundation, and citizens finish it', () => {
    const { w } = base();
    const a = citizen(w, 25, 25);
    const b = citizen(w, 26, 25);
    const before = stockOf(w.sides, 0, TIMBER);
    const price = buildingPrice(w, 0, FARM)[TIMBER]!;
    submitCommand(w, 0, { kind: 'build', building: FARM, tileX: 24, tileY: 20, units: [a, b] });
    stepN(w, 3);
    expect(stockOf(w.sides, 0, TIMBER)).toBe(before - price);
    expect(countBuildings(w, 0, FARM)).toBe(1);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_BUILD);
    expect(passable(w.nav.grid, 24, 20)).toBe(false);
    stepN(w, BUILDING_KINDS[FARM]!.buildTicks);
    const farm = findBuilding(w, FARM, 24);
    expect(w.cols.mask[farm]! & C_COMPLETE).toBe(C_COMPLETE);
    expect(w.cols.hp[farm]).toBe(BUILDING_KINDS[FARM]!.hp);
  });

  it('ignores invalid build commands without charging', () => {
    const { w } = base();
    const before = stockOf(w.sides, 0, TIMBER);
    submitCommand(w, 0, { kind: 'build', building: FARM, tileX: 50, tileY: 50, units: [] });
    stepN(w, 3);
    expect(stockOf(w.sides, 0, TIMBER)).toBe(before);
    expect(countBuildings(w, 0, FARM)).toBe(0);
  });

  it('more builders finish sooner, capped at maxBuilders', () => {
    const time = (n: number): number => {
      const { w } = base();
      const units = Array.from({ length: n }, (_, i) => citizen(w, 22 + (i % 4), 24 + Math.floor(i / 4)));
      submitCommand(w, 0, { kind: 'build', building: FARM, tileX: 24, tileY: 20, units });
      for (let t = 0; t < 2000; t++) {
        stepN(w, 1);
        const s = findBuilding(w, FARM, 24);
        if (s >= 0 && (w.cols.mask[s]! & C_COMPLETE) !== 0) return t;
      }
      return Infinity;
    };
    const one = time(1);
    expect(time(3)).toBeLessThan(one / 2);
    expect(time(ECONOMY.maxBuilders + 4)).toBeGreaterThanOrEqual(Math.floor(BUILDING_KINDS[FARM]!.buildTicks / ECONOMY.maxBuilders));
  });

  it('repairs a damaged building, then the citizen goes idle', () => {
    const { w, capital } = base();
    const s = slotOf(capital);
    w.cols.hp[s] = 100;
    const a = citizen(w, 18, 23);
    submitCommand(w, 0, { kind: 'work', units: [a], target: capital });
    stepN(w, 5);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_REPAIR);
    stepN(w, 2000);
    expect(w.cols.hp[s]).toBe(BUILDING_KINDS[CITY]!.hp);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_NONE);
  });

  it('ignores work orders on foreign buildings and clears tasks on move', () => {
    const { w, capital } = base();
    w.cols.hp[slotOf(capital)] = 10;
    const enemy = citizen(w, 30, 30, 1);
    submitCommand(w, 1, { kind: 'work', units: [enemy], target: capital });
    stepN(w, 3);
    expect(w.cols.task[slotOf(enemy)]).toBe(TASK_NONE);
    const a = citizen(w, 18, 23);
    submitCommand(w, 0, { kind: 'work', units: [a], target: capital });
    stepN(w, 3);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_REPAIR);
    submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(5), y: fxFromInt(5) });
    stepN(w, 3);
    expect(w.cols.task[slotOf(a)]).toBe(TASK_NONE);
  });
});

describe('territory', () => {
  it('claims a disc around finished cities and forts; unfinished forts claim nothing', () => {
    const { w } = base();
    // Capital centre (20.5, 20.5), city border radius 16.
    expect(w.territory[20 * W + 20]).toBe(0);
    expect(w.territory[20 * W + 36]).toBe(0);
    expect(w.territory[20 * W + 38]).toBe(NO_OWNER);
    const before = w.territory.filter((o) => o === 0).length;
    const fort = spawnBuilding(w, 0, FORT, 34, 19, { complete: false });
    recomputeTerritory(w);
    expect(w.territory.filter((o) => o === 0).length).toBe(before);
    w.cols.mask[slotOf(fort)] = w.cols.mask[slotOf(fort)]! | C_COMPLETE;
    recomputeTerritory(w);
    expect(w.territory[20 * W + 42]).toBe(0);
    removeBuilding(w, fort);
    expect(w.territory[20 * W + 42]).toBe(NO_OWNER);
  });

  it('keeps contested tiles with their current owner while it still covers them', () => {
    const { w } = base();
    spawnBuilding(w, 1, CITY, 44, 19, { complete: true });
    recomputeTerritory(w);
    // x = 33 is nearer side 1 (12 tiles vs 13), but side 0 owned it first and still covers it.
    expect(w.territory[20 * W + 33]).toBe(0);
    expect(w.territory[20 * W + 40]).toBe(1);
    removeBuilding(w, handleOf(w.entities, capitalSlot(w, 0)));
    expect(w.territory[20 * W + 33]).toBe(1);
  });
});

describe('standard match setup', () => {
  it('gives every side a finished capital, territory and starting units on open tiles', () => {
    const { world: w, sides } = createMatch({ seed: 7, playerCount: 4, unitsPerSide: 0 });
    const starting = Object.values(ECONOMY.startingUnits).reduce((a, b) => a + b, 0);
    for (let p = 0; p < 4; p++) {
      expect(citySlots(w, p)).toHaveLength(1);
      const cap = capitalSlot(w, p);
      expect(cap).toBeGreaterThanOrEqual(0);
      expect(w.cols.mask[cap]! & C_COMPLETE).toBe(C_COMPLETE);
      const s = w.terrain.starts[p]!;
      expect(w.territory[s.y * w.map.width + s.x]).toBe(p);
      expect(sides[p]).toHaveLength(starting);
      for (const h of sides[p]!) {
        const u = slotOf(h);
        expect(passable(w.nav.grid, w.cols.posX[u]! >> 16, w.cols.posY[u]! >> 16)).toBe(true);
      }
    }
  });

  it('survives snapshot and restore with buildings, footprints and territory', () => {
    const { world: w, sides } = createMatch({ seed: 7, playerCount: 4, unitsPerSide: 0 });
    const s = w.terrain.starts[0]!;
    submitCommand(w, 0, { kind: 'build', building: FARM, tileX: s.x + 3, tileY: s.y - 1, units: sides[0]!.slice(0, 3) });
    stepN(w, 50);
    const r = restoreWorld(snapshotWorld(w));
    expect(hashState(r)).toBe(hashState(w));
    expect(Array.from(r.nav.grid.cost)).toEqual(Array.from(w.nav.grid.cost));
    stepN(w, 300);
    stepN(r, 300);
    expect(hashState(r)).toBe(hashState(w));
  });
});

describe('home area is buildable on generated maps', () => {
  /** Every footprint origin within `r` tiles of the start where placement is ok. */
  function validSpots(w: World, player: number, kind: number, r: number): [number, number][] {
    const s = w.terrain.starts[player]!;
    const out: [number, number][] = [];
    for (let y = s.y - r; y <= s.y + r; y++) for (let x = s.x - r; x <= s.x + r; x++) if (checkPlacement(w, player, kind, x, y).code === 'ok') out.push([x, y]);
    return out;
  }

  it.each([3, 17, 42])('seed %i: each side can mine all home sites, cut timber and found a second city', (seed) => {
    const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
    for (let p = 0; p < 4; p++) {
      rich(w, p);
      const s = w.terrain.starts[p]!;
      // Each home mine site is covered by at least one valid mine footprint.
      const mines = validSpots(w, p, MINE, 14);
      const covered = new Set<number>();
      for (const [x, y] of mines) {
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) if (w.terrain.tiles[(y + dy) * w.map.width + x + dx]! & TILE_MINE_SITE) covered.add((y + dy) * w.map.width + x + dx);
      }
      let homeSites = 0;
      for (let y = s.y - 16; y <= s.y + 16; y++) {
        for (let x = s.x - 16; x <= s.x + 16; x++) {
          const i = y * w.map.width + x;
          if ((w.terrain.tiles[i]! & TILE_MINE_SITE) && (x - s.x) ** 2 + (y - s.y) ** 2 <= MAP_GEN.resourceRadius ** 2) homeSites++;
        }
      }
      expect(homeSites, `side ${p} home mine sites`).toBe(3);
      expect(covered.size, `side ${p} minable home sites`).toBeGreaterThanOrEqual(homeSites);
      expect(validSpots(w, p, CAMP, 14).length, `side ${p} camp spots`).toBeGreaterThan(0);
      expect(validSpots(w, p, CITY, 16).length, `side ${p} second city spots`).toBeGreaterThan(0);
    }
  });
});
