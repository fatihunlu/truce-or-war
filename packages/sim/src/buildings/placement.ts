/**
 * Building placement rules. Returns a stable code instead of text; the UI
 * localizes it. City rules (economic radius, per-city and city limits) are
 * checked here too, through cities.ts.
 */
import { BUILDING_KINDS, TILE, TILE_MINE_SITE, TILE_TYPE_MASK } from '@truce-or-war/content';
import { forEachInRadius } from '../map/terrain.js';
import { canAfford } from '../sides.js';
import { allied } from '../systems/diplomacy.js';
import type { World } from '../world.js';
import { buildingPrice } from './buildings.js';
import { cityRulesFor } from './cities.js';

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
  | 'place.cannotAfford';

export interface PlacementResult {
  readonly code: PlacementCode;
  /** City the building would belong to (0 for none or for a new city centre). */
  readonly city: number;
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
  if (!canAfford(w.sides, player, buildingPrice(w, player, kind))) return fail('place.cannotAfford');
  return ok(city.city);
}
