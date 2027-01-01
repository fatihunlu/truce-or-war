/**
 * Building placement rules. Returns a stable code instead of text; the UI
 * localizes it. City rules (belonging to a city, per-city and city limits) are
 * checked here too, through cities.ts.
 */
import { BUILDING_KINDS, HARBOR, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, UNIT_KINDS, buildingAge } from '@truce-or-war/content';
import { C_UNIT } from '../ecs/columns.js';
import { FX_ONE, FX_SHIFT } from '../math/fixed.js';
import { forEachInRadius } from '../map/terrain.js';
import { regionAt, regionSize } from '../nav/grid.js';
import { canAfford } from '../sides.js';
import { allied } from '../systems/diplomacy.js';
import { NO_OWNER, type World } from '../world.js';
import { buildingPrice, countBuildings } from './buildings.js';
import { citySlots, cityRulesFor, withinFoundingReach } from './cities.js';

export type PlacementCode =
  | 'ok'
  | 'place.unknownKind'
  | 'place.outOfBounds'
  | 'place.blocked'
  | 'place.notOwnTerritory'
  | 'place.foreignLand'
  | 'place.tooFarFromBorders'
  | 'place.noForest'
  | 'place.noMineSite'
  | 'place.noCoast'
  | 'place.noCity'
  | 'place.notCapital'
  | 'place.perCityLimit'
  | 'place.farmLimit'
  | 'place.cityLimit'
  | 'place.tooCloseToCity'
  | 'place.unreachable'
  | 'place.cannotAfford'
  | 'place.age'
  | 'place.victoryOff'
  | 'place.onePerSide';

export interface PlacementResult {
  readonly code: PlacementCode;
  /** City the building would belong to (0 for none or for a new city centre). */
  readonly city: number;
}

/** Regions (see regionAt) of the open tiles on the ring around a footprint, where builders stand. */
function ringRegions(w: World, tx: number, ty: number, size: number): Set<number> {
  const out = new Set<number>();
  for (let y = ty - 1; y <= ty + size; y++) {
    for (let x = tx - 1; x <= tx + size; x++) {
      if (x >= tx && y >= ty && x < tx + size && y < ty + size) continue;
      const r = regionAt(w.nav.grid, x, y);
      if (r >= 0) out.add(r);
    }
  }
  return out;
}

/**
 * True when builders can walk to the footprint: some open tile on its ring
 * shares a region with one of the side's citizens, or with one of its City
 * Centers when it has no citizens out. A side with neither is not held back,
 * since nobody could build anyway.
 */
function reachableSpot(w: World, player: number, tx: number, ty: number, size: number): boolean {
  const ring = ringRegions(w, tx, ty, size);
  if (ring.size === 0) return false;
  const c = w.cols;
  let anyone = false;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || (c.mask[s]! & C_UNIT) === 0 || UNIT_KINDS[c.kind[s]!]?.role !== 'citizen') continue;
    // A citizen working inside a building stands on its blocked footprint: no region.
    const r = regionAt(w.nav.grid, c.posX[s]! >> FX_SHIFT, c.posY[s]! >> FX_SHIFT);
    if (r < 0) continue;
    if (ring.has(r)) return true;
    anyone = true;
  }
  if (anyone) return false;
  const cities = citySlots(w, player);
  for (const s of cities) {
    for (const r of ringRegions(w, c.tileX[s]!, c.tileY[s]!, BUILDING_KINDS[c.kind[s]!]!.size)) if (ring.has(r)) return true;
  }
  return cities.length === 0;
}

/** True when the footprint's ring touches open sea of at least HARBOR.minSeaTiles tiles (decision 0069). */
export function onCoast(w: World, tx: number, ty: number, size: number): boolean {
  for (let y = ty - 1; y <= ty + size; y++) {
    for (let x = tx - 1; x <= tx + size; x++) {
      if (x >= tx && y >= ty && x < tx + size && y < ty + size) continue;
      const r = regionAt(w.nav.sea, x, y);
      if (r >= 0 && regionSize(w.nav.sea, r) >= HARBOR.minSeaTiles) return true;
    }
  }
  return false;
}

const ok = (city: number): PlacementResult => ({ code: 'ok', city });
const fail = (code: PlacementCode): PlacementResult => ({ code, city: 0 });

/** Checks whether `player` may place building `kind` with its footprint origin at (tx, ty). */
export function checkPlacement(w: World, player: number, kind: number, tx: number, ty: number): PlacementResult {
  const k = BUILDING_KINDS[kind];
  if (!k) return fail('place.unknownKind');
  // A building that opens in a later age shows, locked, until then (decision 0072).
  if (w.sides.age[player]! < buildingAge(kind)) return fail('place.age');
  // The building of a victory type this match is played without, or a second one where a side has one at a time (decision 0092).
  if (k.victory && !w.victories.includes(k.victory)) return fail('place.victoryOff');
  if (k.onePerSide && countBuildings(w, player, kind) > 0) return fail('place.onePerSide');
  const { width, height } = w.map;
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx + k.size > width || ty + k.size > height) {
    return fail('place.outOfBounds');
  }

  // A new city may also stand on unclaimed land within founding reach (decision 0070).
  const founding = k.category === 'city';
  let mineSite = false;
  let unclaimed = false;
  for (let y = ty; y < ty + k.size; y++) {
    for (let x = tx; x < tx + k.size; x++) {
      const i = y * width + x;
      // Grid cost 0 = impassable terrain or another building.
      if (w.nav.grid.cost[i] === 0) return fail('place.blocked');
      const owner = w.territory[i]!;
      if (owner !== player && !allied(w.sides, player, owner)) {
        if (!founding) return fail('place.notOwnTerritory');
        if (owner !== NO_OWNER) return fail('place.foreignLand');
        unclaimed = true;
      }
      if ((w.terrain.tiles[i]! & TILE_MINE_SITE) !== 0) mineSite = true;
    }
  }
  if (unclaimed && !withinFoundingReach(w, player, tx * FX_ONE + (k.size * FX_ONE) / 2, ty * FX_ONE + (k.size * FX_ONE) / 2)) {
    return fail('place.tooFarFromBorders');
  }

  if (k.placement?.kind === 'mineSite' && !mineSite) return fail('place.noMineSite');
  if (k.placement?.kind === 'coast' && !onCoast(w, tx, ty, k.size)) return fail('place.noCoast');
  if (k.placement?.kind === 'forestNearby') {
    let forest = 0;
    const half = Math.floor(k.size / 2);
    forEachInRadius(w.terrain, tx + half, ty + half, k.placement.radius + half, (i) => {
      if ((w.terrain.tiles[i]! & TILE_TYPE_MASK) === TILE.forest) forest++;
    });
    if (forest < k.placement.forestTiles) return fail('place.noForest');
  }

  const city = cityRulesFor(w, player, kind, tx, ty);
  if (city.code !== 'ok') return city;
  if (!reachableSpot(w, player, tx, ty, k.size)) return fail('place.unreachable');
  if (!canAfford(w.sides, player, buildingPrice(w, player, kind))) return fail('place.cannotAfford');
  return ok(city.city);
}
