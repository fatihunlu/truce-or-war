/**
 * Fishing (decision 0069): fishing boats work for a Harbor. Each sails to a
 * shoal (a TILE_FISH tile) within the Harbor's reach that has room, fishes
 * there for a while, then moves on to another shoal, picked at random from
 * the match seed, the boat and the tick. Boats bring in Food only while they
 * fish (economy.ts counts it); a Harbor keeps as many boats as its level
 * allows (harbor.ts).
 */
import { HARBOR, TILE_FISH, UNIT_KINDS } from '@truce-or-war/content';
import { C_MOVING } from '../ecs/columns.js';
import { handleOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, type Fx } from '../math/fixed.js';
import { regionAt, tileCenter } from '../nav/grid.js';
import { isShip, orderMove, releaseNav } from '../nav/orders.js';
import { buildingSlot, isComplete } from '../buildings/buildings.js';
import type { World } from '../world.js';
import { HARBOR_KIND, harborBoats } from './harbor.js';
import { TASK_FISH, TASK_NONE } from './tasks.js';

/** A boat within this distance of its shoal's centre (each axis) is at it. */
const AT_SHOAL: Fx = (FX_ONE * 3) >> 2;
/** A boat with no shoal to go to looks again this often. */
const RETRY_TICKS = 40;
/** A boat that stopped short of its shoal this many times gives it up. */
const GIVE_UP = 3;

const shoals = new WeakMap<World, Int32Array>();

/** Every shoal tile on the map, ascending (terrain never changes during a match). */
export function shoalTiles(w: World): Int32Array {
  let list = shoals.get(w);
  if (!list) {
    const out: number[] = [];
    const tiles = w.terrain.tiles;
    for (let i = 0; i < tiles.length; i++) if ((tiles[i]! & TILE_FISH) !== 0) out.push(i);
    list = Int32Array.from(out);
    shoals.set(w, list);
  }
  return list;
}

export function isFisher(w: World, slot: number): boolean {
  return w.entities.alive[slot] === 1 && isShip(w, slot) && UNIT_KINDS[w.cols.kind[slot]!]?.role === 'fisher';
}

/** Fishing boats working for a Harbor (handle). */
export function fishersAt(w: World, harbor: Handle): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && c.task[s] === TASK_FISH && c.taskTarget[s] === harbor) n++;
  return n;
}

/** Sends fishing boats (own, validated) to fish for a Harbor, as many as it has room for. */
export function assignFishing(w: World, slots: readonly number[], harbor: Handle): void {
  const b = buildingSlot(w, harbor);
  if (b < 0 || w.cols.kind[b] !== HARBOR_KIND || !isComplete(w, b)) return;
  let room = harborBoats(w, b) - fishersAt(w, harbor);
  for (const s of [...slots].sort((a, b2) => a - b2)) {
    if (!isFisher(w, s) || w.cols.owner[s] !== w.cols.owner[b]) continue;
    if (w.cols.task[s] === TASK_FISH && w.cols.taskTarget[s] === harbor) continue;
    if (room <= 0) break;
    startFishing(w, s, harbor);
    room--;
  }
}

export function startFishing(w: World, slot: number, harbor: Handle): void {
  const c = w.cols;
  c.task[slot] = TASK_FISH;
  c.taskTarget[slot] = harbor;
  c.workSpot[slot] = 0;
  c.idleTicks[slot] = 0;
  c.repath[slot] = 0;
}

/** A deterministic draw in [0, n) from the seed, a slot and the tick. */
function draw(w: World, slot: number, n: number): number {
  let h = Math.imul(w.seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(slot + 1, 0xc2b2ae35) ^ Math.imul(w.tick + 7, 0x27d4eb2d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) % n;
}

/** Picks a shoal near the Harbor with room, in the boat's own water, other than `avoid`; -1 when there is none. */
function pickShoal(w: World, slot: number, harbor: number, avoid: number): number {
  const c = w.cols;
  const width = w.map.width;
  const r = HARBOR.fishRadiusTiles;
  const hx = c.posX[harbor]! >> 16;
  const hy = c.posY[harbor]! >> 16;
  const region = regionAt(w.nav.sea, c.posX[slot]! >> 16, c.posY[slot]! >> 16);
  const taken = new Map<number, number>();
  for (let s = 0; s < w.entities.highWater; s++) {
    if (s !== slot && w.entities.alive[s] === 1 && c.task[s] === TASK_FISH && c.workSpot[s]! > 0) taken.set(c.workSpot[s]! - 1, (taken.get(c.workSpot[s]! - 1) ?? 0) + 1);
  }
  const candidates: number[] = [];
  for (const t of shoalTiles(w)) {
    const x = t % width;
    const y = (t - x) / width;
    if ((x - hx) * (x - hx) + (y - hy) * (y - hy) > r * r || t === avoid) continue;
    if ((taken.get(t) ?? 0) >= HARBOR.boatsPerShoal || regionAt(w.nav.sea, x, y) !== region) continue;
    candidates.push(t);
  }
  return candidates.length === 0 ? -1 : candidates[draw(w, slot, candidates.length)]!;
}

/** True while a fishing boat is at its shoal and fishing (economy.ts counts its catch). */
export function isFishing(w: World, slot: number): boolean {
  const c = w.cols;
  if (c.task[slot] !== TASK_FISH || c.workSpot[slot] === 0 || (c.mask[slot]! & C_MOVING) !== 0) return false;
  const t = c.workSpot[slot]! - 1;
  const x = t % w.map.width;
  return Math.abs(c.posX[slot]! - tileCenter(x)) <= AT_SHOAL && Math.abs(c.posY[slot]! - tileCenter((t - x) / w.map.width)) <= AT_SHOAL;
}

function sail(w: World, slot: number, tile: number): void {
  const x = tile % w.map.width;
  orderMove(w, [slot], tileCenter(x), tileCenter((tile - x) / w.map.width));
}

export function fishingSystem(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.task[s] !== TASK_FISH) continue;
    const harbor = c.taskTarget[s]!;
    const b = buildingSlot(w, harbor);
    if (b < 0 || c.owner[b] !== c.owner[s] || !isComplete(w, b)) {
      c.task[s] = TASK_NONE;
      c.taskTarget[s] = 0;
      c.workSpot[s] = 0;
      c.idleTicks[s] = 0;
      continue;
    }
    if (c.workSpot[s] === 0) {
      // Looking for a shoal; idleTicks counts down to the next look.
      if (c.idleTicks[s]! > 0) {
        c.idleTicks[s] = c.idleTicks[s]! - 1;
        continue;
      }
      const t = pickShoal(w, s, b, -1);
      if (t < 0) {
        c.idleTicks[s] = RETRY_TICKS;
        continue;
      }
      c.workSpot[s] = t + 1;
      c.idleTicks[s] = 0;
      c.repath[s] = 0;
      sail(w, s, t);
      continue;
    }
    if ((c.mask[s]! & C_MOVING) !== 0) continue;
    const spot = c.workSpot[s]! - 1;
    if (isFishing(w, s)) {
      // idleTicks counts the time at the shoal, then the boat moves on.
      c.repath[s] = 0;
      c.idleTicks[s] = Math.min(0xffff, c.idleTicks[s]! + 1);
      if (c.idleTicks[s]! < stayTicks(w, s, spot)) continue;
      const next = pickShoal(w, s, b, spot);
      c.idleTicks[s] = 0;
      if (next < 0) continue; // nowhere else to go: keep fishing here
      c.workSpot[s] = next + 1;
      sail(w, s, next);
      continue;
    }
    // Stopped short of the shoal (another boat in the way, or no way there): try again, then give it up.
    c.repath[s] = c.repath[s]! + 1;
    if (c.repath[s]! >= GIVE_UP) {
      c.repath[s] = 0;
      c.workSpot[s] = 0;
      c.idleTicks[s] = RETRY_TICKS;
      releaseNav(w, s);
      continue;
    }
    sail(w, s, spot);
  }
}

/** Ticks a boat stays at a shoal: the base stay plus a share of the jitter drawn from the boat and the shoal. */
function stayTicks(w: World, slot: number, spot: number): number {
  const h = Math.imul(handleOf(w.entities, slot) ^ w.seed, 0x9e3779b1) ^ Math.imul(spot + 1, 0x85ebca6b);
  return HARBOR.stayTicks + ((h ^ (h >>> 13)) >>> 0) % (HARBOR.stayJitterTicks + 1);
}
