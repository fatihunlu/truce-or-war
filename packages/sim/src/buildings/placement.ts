/**
 * Building placement rules. Returns a stable code instead of text; the UI
 * localizes it. City rules (economic radius, per-city and city limits) are
 * checked here too, through cities.ts.
 */
import { BUILDING_KINDS, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, UNIT_KINDS } from '@truce-or-war/content';
import { C_UNIT } from '../ecs/columns.js';
import { FX_SHIFT } from '../math/fixed.js';
import { forEachInRadius } from '../map/terrain.js';
import { regionAt } from '../nav/grid.js';
import { canAfford } from '../sides.js';
import { allied } from '../systems/diplomacy.js';
import type { World } from '../world.js';
import { buildingPrice } from './buildings.js';
import { citySlots, cityRulesFor } from './cities.js';

export type PlacementCode =
  | 'ok'
  | 'place.unknownKind'
  | 'place.outOfBounds'
  | 'place.blocked'
  | 'place.notOwnTerritory'
  | 'place.noForest'
  | 'place.noMineSite'
  | 'place.outsideEconomicRadius'
  | 'place.perCityLimit'
  | 'place.farmLimit'
  | 'place.cityLimit'
  | 'place.tooCloseToCity'
  | 'place.unreachable'
  | 'place.cannotAfford';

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

const ok = (city: number): PlacementResult => ({ code: 'ok', city });
const fail = (code: PlacementCode): PlacementResult => ({ code, city: 0 });

/** Checks whether `player` may place building `kind` with its footprint origin at (tx, ty). */
export function checkPlacement(w: World, player: number, kind: number, tx: number, ty: number): PlacementResult {
  const k = BUILDING_KINDS[kind];
  if (!k) return fail('place.unknownKind');
  const { width, height } = w.map;
  if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx + k.size > width || ty + k.size > height) {
    return fail('place.outOfBounds');
  }

  let mineSite = false;
  for (let y = ty; y < ty + k.size; y++) {
    for (let x = tx; x < tx + k.size; x++) {
      const i = y * width + x;
      // Grid cost 0 = impassable terrain or another building.
      if (w.nav.grid.cost[i] === 0) return fail('place.blocked');
      if (w.territory[i] !== player && !allied(w.sides, player, w.territory[i]!)) return fail('place.notOwnTerritory');
      if ((w.terrain.tiles[i]! & TILE_MINE_SITE) !== 0) mineSite = true;
    }
  }

  if (k.placement?.kind === 'mineSite' && !mineSite) return fail('place.noMineSite');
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
