/**
 * Founding a city clears the forest around it (decision 0070): forest tiles
 * within ECONOMY.cityClearing tiles of the new centre become open land, so the
 * city has room around it and its people walk at open-land speed.
 */
import { BUILDING_KINDS, ECONOMY, TILE, TILE_TYPES, TILE_TYPE_MASK } from '@truce-or-war/content';
import { forEachInRadius } from '../map/terrain.js';
import { refreshFlows } from '../nav/orders.js';
import type { World } from '../world.js';

/** Clears the forest around a city footprint with origin (tx, ty). Returns the number of tiles cleared. */
export function clearForestAround(w: World, kind: number, tx: number, ty: number): number {
  const k = BUILDING_KINDS[kind];
  if (!k || ECONOMY.cityClearing <= 0) return 0;
  const half = Math.floor(k.size / 2);
  const { tiles } = w.terrain;
  const g = w.nav.grid;
  const open = TILE_TYPES[TILE.open]!.moveCostMilli;
  let n = 0;
  forEachInRadius(w.terrain, tx + half, ty + half, ECONOMY.cityClearing, (i) => {
    if ((tiles[i]! & TILE_TYPE_MASK) !== TILE.forest) return;
    tiles[i] = (tiles[i]! & ~TILE_TYPE_MASK) | TILE.open;
    g.base[i] = open;
    // A tile under a building stays blocked; it opens at open-land cost when the building goes.
    if (g.cost[i] !== 0) g.cost[i] = open;
    n++;
  });
  // Walking costs changed: paths follow the cleared ground.
  if (n > 0) refreshFlows(w.nav);
  return n;
}
