/**
 * Building entities: spawn and removal, footprints, prices and the approach
 * tiles citizens walk to. Buildings share entity slots with units; the
 * C_BUILDING bit says `kind` indexes BUILDING_KINDS.
 */
import { BUILDING_KINDS, BUILDING_UPGRADES, STABILITY, nationPower, type BuildingKind } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_OWNED, C_POSITION, clearSlot } from '../ecs/columns.js';
import { allocSlot, freeSlot, handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, FX_SHIFT, floorDiv, type Fx } from '../math/fixed.js';
import { passable, regionAt, setFootprint } from '../nav/grid.js';
import { refreshFlows, releaseNav } from '../nav/orders.js';
import { terracedCost } from '../sides.js';
import { recomputeTerritory } from '../systems/territory.js';
import type { World } from '../world.js';

export function buildingKindIndex(id: string): number {
  return BUILDING_KINDS.findIndex((b) => b.id === id);
}

export function isBuilding(w: World, slot: number): boolean {
  return w.entities.alive[slot] === 1 && (w.cols.mask[slot]! & C_BUILDING) !== 0;
}

export function isComplete(w: World, slot: number): boolean {
  return (w.cols.mask[slot]! & C_COMPLETE) !== 0;
}

export function kindOf(w: World, slot: number): BuildingKind {
  return BUILDING_KINDS[w.cols.kind[slot]!]!;
}

/** Alive building slot for a handle, or -1. */
export function buildingSlot(w: World, h: Handle): number {
  if (!isAlive(w.entities, h)) return -1;
  const s = slotOf(h);
  return isBuilding(w, s) ? s : -1;
}

export interface SpawnBuildingOptions {
  readonly complete: boolean;
  /** City handle this building belongs to; 0 = none (a city centre gets its own handle). */
  readonly city?: Handle;
}

/**
 * Spawns a building with its footprint origin at (tx, ty) and blocks the
 * footprint for movement. Returns the handle, or 0 when the world is full.
 * Placement rules are checked by the caller (see placement.ts).
 */
export function spawnBuilding(w: World, player: number, kind: number, tx: number, ty: number, opts: SpawnBuildingOptions): Handle {
  const k = BUILDING_KINDS[kind];
  if (!k) return 0;
  const slot = allocSlot(w.entities);
  if (slot < 0) return 0;
  const c = w.cols;
  c.mask[slot] = C_POSITION | C_OWNED | C_BUILDING | (opts.complete ? C_COMPLETE : 0);
  c.kind[slot] = kind;
  c.owner[slot] = player;
  c.origOwner[slot] = player;
  c.tileX[slot] = tx;
  c.tileY[slot] = ty;
  // Position is the footprint centre.
  c.posX[slot] = tx * FX_ONE + (k.size * FX_ONE) / 2;
  c.posY[slot] = ty * FX_ONE + (k.size * FX_ONE) / 2;
  c.progress[slot] = opts.complete ? k.buildTicks : 0;
  c.hp[slot] = opts.complete ? maxHp(w, slot) : 1;
  const h = handleOf(w.entities, slot);
  c.city[slot] = k.category === 'city' ? h : (opts.city ?? 0);
  if (k.category === 'city') c.stability[slot] = STABILITY.start;
  setFootprint(w.nav.grid, tx, ty, k.size, true);
  refreshFlows(w.nav);
  return h;
}

/** Removes a building, frees its footprint and clears tasks aimed at it. */
export function removeBuilding(w: World, h: Handle): void {
  const slot = buildingSlot(w, h);
  if (slot < 0) return;
  const c = w.cols;
  const k = kindOf(w, slot);
  setFootprint(w.nav.grid, c.tileX[slot]!, c.tileY[slot]!, k.size, false);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.taskTarget[s] === h) {
      c.task[s] = 0;
      c.taskTarget[s] = 0;
      c.workSpot[s] = 0;
    }
  }
  releaseNav(w, slot);
  const claimedTerritory = !!k.territoryRadius;
  clearSlot(c, slot);
  freeSlot(w.entities, slot);
  refreshFlows(w.nav);
  if (claimedTerritory) recomputeTerritory(w);
}

/** Re-blocks every building footprint (used after restoring a snapshot). */
export function reapplyFootprints(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isBuilding(w, s)) setFootprint(w.nav.grid, c.tileX[s]!, c.tileY[s]!, kindOf(w, s).size, true);
  }
}

/** Number of a side's buildings of a kind, finished or not. */
export function countBuildings(w: World, player: number, kind: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (isBuilding(w, s) && c.owner[s] === player && c.kind[s] === kind) n++;
  return n;
}

/** Current terraced price of the next building of a kind for a side, whole units per resource. */
export function buildingPrice(w: World, player: number, kind: number): number[] {
  const k = BUILDING_KINDS[kind]!;
  return terracedCost(k.cost, countBuildings(w, player, kind), k.terraceMilli);
}

/** Squared distance (Fx^2 units >> 16, i.e. Fx) from a point to the footprint rectangle. */
export function distanceToFootprint(w: World, slot: number, x: Fx, y: Fx): Fx {
  const c = w.cols;
  const size = kindOf(w, slot).size * FX_ONE;
  const x0 = c.tileX[slot]! * FX_ONE;
  const y0 = c.tileY[slot]! * FX_ONE;
  const dx = x < x0 ? x0 - x : x > x0 + size ? x - x0 - size : 0;
  const dy = y < y0 ? y0 - y : y > y0 + size ? y - y0 - size : 0;
  // Chebyshev distance: adjacency on the tile grid.
  return Math.max(dx, dy);
}

/**
 * The passable tile on the ring around a footprint closest to (x, y), or -1.
 * Tiles in `taken` are skipped. Tiles that can be walked to from (x, y) come
 * first, so a builder never heads for the far side of a river it cannot cross.
 * Ties break by tile index, so the choice is deterministic.
 */
export function approachTile(w: World, slot: number, x: Fx, y: Fx, taken?: ReadonlySet<number>): number {
  const region = regionAt(w.nav.grid, x >> FX_SHIFT, y >> FX_SHIFT);
  if (region >= 0) {
    const t = nearestRingTile(w, slot, x, y, taken, region);
    if (t >= 0) return t;
  }
  return nearestRingTile(w, slot, x, y, taken, -1);
}

/** approachTile() limited to one region (-1 = any). */
function nearestRingTile(w: World, slot: number, x: Fx, y: Fx, taken: ReadonlySet<number> | undefined, region: number): number {
  const c = w.cols;
  const size = kindOf(w, slot).size;
  const x0 = c.tileX[slot]! - 1;
  const y0 = c.tileY[slot]! - 1;
  const g = w.nav.grid;
  const ux = x >> FX_SHIFT;
  const uy = y >> FX_SHIFT;
  let best = -1;
  let bestD = 0;
  for (let ty = y0; ty <= y0 + size + 1; ty++) {
    for (let tx = x0; tx <= x0 + size + 1; tx++) {
      const ring = tx === x0 || ty === y0 || tx === x0 + size + 1 || ty === y0 + size + 1;
      if (!ring || !passable(g, tx, ty)) continue;
      if (region >= 0 && regionAt(g, tx, ty) !== region) continue;
      const i = ty * g.width + tx;
      if (taken?.has(i)) continue;
      const d = (tx - ux) * (tx - ux) + (ty - uy) * (ty - uy);
      if (best < 0 || d < bestD || (d === bestD && i < best)) {
        best = i;
        bestD = d;
      }
    }
  }
  return best;
}

/** A building's full hit points: its kind's value plus the owner's research bonus. */
export function maxHp(w: World, slot: number): number {
  const k = kindOf(w, slot);
  // Upgrade levels on its path add hit points (decision 0051).
  let base = k.hp;
  const path = BUILDING_UPGRADES[k.id]?.[w.cols.upPath[slot]! - 1];
  if (path) for (let i = 0; i < w.cols.upTier[slot]!; i++) base += path.levels[i]!.hp;
  // Research raises it, and so do a nation of builders (decision 0083) and a walled city-state (decision 0093).
  const owner = w.cols.owner[slot]!;
  const nation = owner < w.playerCount ? nationPower(w.sides.nation[owner]!, 'buildingHp') : 0;
  return base + floorDiv(base * (w.sides.buildingHp[owner]! + nation + w.sides.stateWalls[owner]!), 1000);
}

/** Hit points a building under construction has at a given progress. */
export function constructionHp(w: World, slot: number, progress: number): number {
  return Math.max(1, floorDiv(maxHp(w, slot) * progress, kindOf(w, slot).buildTicks));
}
