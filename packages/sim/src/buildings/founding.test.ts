import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, ECONOMY, TILE, TILE_TYPES, TILE_TYPE_MASK } from '@truce-or-war/content';
import { C_CAPITAL } from '../ecs/columns.js';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { fxFromInt } from '../math/fixed.js';
import { MILLI } from '../sides.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { recomputeTerritory } from '../systems/territory.js';
import { NO_OWNER, createWorld, openTerrain, spawnUnit, type World } from '../world.js';
import { buildingKindIndex, countBuildings, spawnBuilding } from './buildings.js';
import { checkPlacement } from './placement.js';

// Decision 0070: founding cities past the border, and the clearing around them.
const CITY = buildingKindIndex('city_center');
const FARM = buildingKindIndex('farm');
const W = 64;
const SIZE = BUILDING_KINDS[CITY]!.size;
const RADIUS = BUILDING_KINDS[CITY]!.territoryRadius ?? 0;
const OPEN_COST = TILE_TYPES[TILE.open]!.moveCostMilli;
const FOREST_COST = TILE_TYPES[TILE.forest]!.moveCostMilli;

/**
 * 64x64 world, forest wherever `forest` says, with a finished capital for
 * side 0 at origin (10, 19) and territory claimed.
 */
function world(forest: (x: number, y: number) => boolean = () => false, players = 1): World {
  const terrain = openTerrain({ width: W, height: W });
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (forest(x, y)) terrain.tiles[y * W + x] = TILE.forest;
  const w = createWorld({ seed: 1, map: { width: W, height: W }, playerCount: players, terrain });
  const capital = spawnBuilding(w, 0, CITY, 10, 19, { complete: true });
  w.cols.mask[slotOf(capital)] = w.cols.mask[slotOf(capital)]! | C_CAPITAL;
  for (let r = 0; r < 6; r++) w.sides.stock[r] = 100000 * MILLI;
  recomputeTerritory(w);
  return w;
}

/** Footprint origin whose centre lies `d` tiles east of the capital's centre, on its row. */
const eastOf = (d: number): number => 10 + d;

describe('founding a city past the border', () => {
  it('founds a city on unclaimed land within founding reach, where only own land was allowed before', () => {
    const w = world();
    const tx = eastOf(RADIUS + 4);
    for (let y = 19; y < 19 + SIZE; y++) for (let x = tx; x < tx + SIZE; x++) expect(w.territory[y * W + x]).toBe(NO_OWNER);
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('ok');
    // The furthest spot in reach, and one tile past it.
    expect(checkPlacement(w, 0, CITY, eastOf(RADIUS + ECONOMY.foundingReach), 19).code).toBe('ok');
    expect(checkPlacement(w, 0, CITY, eastOf(RADIUS + ECONOMY.foundingReach + 1), 19).code).toBe('place.tooFarFromBorders');
  });

  it('counts the border bonus in the reach', () => {
    const w = world();
    const tx = eastOf(RADIUS + ECONOMY.foundingReach + 2);
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('place.tooFarFromBorders');
    w.sides.borderBonus[0] = 2;
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('ok');
  });

  it('gives no reach from an unfinished city', () => {
    const w = world();
    const tx = eastOf(RADIUS + ECONOMY.foundingReach);
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('ok');
    // The capital is gone; only a foundation of a city stands, which claims no land.
    const w2 = createWorld({ seed: 1, map: { width: W, height: W }, playerCount: 1 });
    spawnBuilding(w2, 0, CITY, 10, 19, { complete: false });
    for (let r = 0; r < 6; r++) w2.sides.stock[r] = 100000 * MILLI;
    recomputeTerritory(w2);
    expect(checkPlacement(w2, 0, CITY, tx, 19).code).toBe('place.tooFarFromBorders');
  });

  it("never founds a city on another side's land, and other buildings still need own land", () => {
    const w = world(() => false, 2);
    // Side 1's city 30 tiles east of the capital: its land starts 14 tiles out from ours.
    spawnBuilding(w, 1, CITY, eastOf(30), 19, { complete: true });
    recomputeTerritory(w);
    const tx = eastOf(RADIUS + 4);
    expect(w.territory[20 * W + tx + 1]).toBe(1);
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('place.foreignLand');
    expect(checkPlacement(w, 0, FARM, eastOf(RADIUS + 2), 30).code).toBe('place.notOwnTerritory');
  });
});

describe('the clearing around a new city', () => {
  /** Forest everywhere east of x = 20. */
  const wooded = (x: number): boolean => x >= 20;

  function found(w: World, tx: number): void {
    const a = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(15), y: fxFromInt(20), speed: 8192 });
    submitCommand(w, 0, { kind: 'build', building: CITY, tileX: tx, tileY: 19, units: [a] });
    stepN(w, 3);
    expect(countBuildings(w, 0, CITY)).toBe(2);
  }

  it('clears the forest within its clearing radius when the foundation is laid, and walking there gets faster', () => {
    const w = world((x) => wooded(x));
    const tx = eastOf(RADIUS + 2);
    expect(checkPlacement(w, 0, CITY, tx, 19).code).toBe('ok');
    found(w, tx);
    const cx = tx + Math.floor(SIZE / 2);
    const cy = 19 + Math.floor(SIZE / 2);
    const r2 = ECONOMY.cityClearing * ECONOMY.cityClearing;
    for (let y = cy - 8; y <= cy + 8; y++) {
      for (let x = cx - 8; x <= cx + 8; x++) {
        const i = y * W + x;
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        const type = w.terrain.tiles[i]! & TILE_TYPE_MASK;
        if (d2 <= r2) expect(type).toBe(TILE.open);
        else expect(type).toBe(wooded(x) ? TILE.forest : TILE.open);
        const underCity = x >= tx && x < tx + SIZE && y >= 19 && y < 19 + SIZE;
        expect(w.nav.grid.base[i]).toBe(type === TILE.open ? OPEN_COST : FOREST_COST);
        expect(w.nav.grid.cost[i]).toBe(underCity ? 0 : w.nav.grid.base[i]);
      }
    }
  });

  it('clears nothing for other buildings', () => {
    const w = world((x) => wooded(x));
    const a = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(15), y: fxFromInt(20), speed: 8192 });
    submitCommand(w, 0, { kind: 'build', building: FARM, tileX: 22, tileY: 20, units: [a] });
    stepN(w, 3);
    expect(countBuildings(w, 0, FARM)).toBe(1);
    expect(w.terrain.tiles[18 * W + 24]! & TILE_TYPE_MASK).toBe(TILE.forest);
  });

  it('keeps the clearing through a save and load', () => {
    const w = world((x) => wooded(x));
    const tx = eastOf(RADIUS + 2);
    found(w, tx);
    const back = restoreWorld(snapshotWorld(w));
    expect(hashState(back)).toBe(hashState(w));
    expect(Array.from(back.terrain.tiles)).toEqual(Array.from(w.terrain.tiles));
    expect(Array.from(back.nav.grid.cost)).toEqual(Array.from(w.nav.grid.cost));
  });
});
