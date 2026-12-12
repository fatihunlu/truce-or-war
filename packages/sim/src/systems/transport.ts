/**
 * Transports (decision 0069): ships that carry land units across the water.
 *
 * - Boarding: a unit ordered aboard walks toward its transport and boards
 *   once within TRANSPORT.boardTiles, if the hold has room for its
 *   population. Aboard, it leaves the world (C_CARRIED instead of its
 *   position, unit and mover bits) and travels with the ship.
 * - Unloading: the transport sails toward the point; once it stops, everyone
 *   aboard goes ashore on land within TRANSPORT.unloadTiles of it, nearest
 *   the point. With no land in reach the ship keeps its cargo.
 * - A transport that sinks takes its cargo with it (world.ts despawn).
 */
import { TRANSPORT, UNIT_KINDS } from '@truce-or-war/content';
import { C_CARRIED, C_MOVER, C_MOVING, C_OWNED, C_POSITION, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, type Fx } from '../math/fixed.js';
import { passable, regionAt, spiralPassable, tileCenter, tileOfFx } from '../nav/grid.js';
import { goalTileIn, isShip, orderMove, releaseNav } from '../nav/orders.js';
import type { World } from '../world.js';
import { ORDER_BOARD, ORDER_IDLE, ORDER_UNLOAD, clearOrders } from './combat.js';
import { clearTask } from './tasks.js';

/** A boarding unit re-plans its walk to a moving transport this often. */
const BOARD_REPATH_TICKS = 20;
const BOARD_FX: Fx = TRANSPORT.boardTiles * FX_ONE;

/** Population a transport can carry (0 for any other unit). */
export function holdOf(w: World, slot: number): number {
  return (w.cols.mask[slot]! & C_UNIT) !== 0 ? (UNIT_KINDS[w.cols.kind[slot]!]?.carry ?? 0) : 0;
}

/** Slots aboard a transport, ascending. */
export function cargoOf(w: World, transport: Handle): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.carrier[s] === transport) out.push(s);
  return out;
}

/** Population aboard a transport. */
export function cargoPop(w: World, transport: Handle): number {
  let n = 0;
  for (const s of cargoOf(w, transport)) n += UNIT_KINDS[w.cols.kind[s]!]?.pop ?? 0;
  return n;
}

/** The own transport a handle names, or -1. */
function ownTransport(w: World, player: number, h: Handle): number {
  if (!isAlive(w.entities, h)) return -1;
  const t = slotOf(h);
  return w.cols.owner[t] === player && holdOf(w, t) > 0 ? t : -1;
}

/** Orders land units (own, validated slots) aboard an own transport. */
export function commandBoard(w: World, player: number, slots: readonly number[], transport: Handle): void {
  if (ownTransport(w, player, transport) < 0) return;
  const c = w.cols;
  for (const s of slots) {
    if (isShip(w, s)) continue;
    clearTask(w, s);
    clearOrders(w, s);
    c.order[s] = ORDER_BOARD;
    c.target[s] = transport;
    c.repath[s] = 0;
  }
}

/** Orders transports (own, validated slots) to sail toward (x, y) and put everyone aboard ashore there. */
export function commandUnload(w: World, slots: readonly number[], x: Fx, y: Fx): void {
  const c = w.cols;
  const go: number[] = [];
  for (const s of slots) {
    if (holdOf(w, s) === 0) continue;
    clearOrders(w, s);
    c.order[s] = ORDER_UNLOAD;
    c.destX[s] = x;
    c.destY[s] = y;
    go.push(s);
  }
  orderMove(w, go, x, y);
}

/** Puts unit slot `s` aboard transport slot `t` at once (boarding and the sea scenario). */
export function embark(w: World, s: number, t: number): void {
  const c = w.cols;
  releaseNav(w, s);
  clearOrders(w, s);
  clearTask(w, s);
  c.mask[s] = (c.mask[s]! & ~(C_POSITION | C_UNIT | C_MOVER | C_MOVING)) | C_CARRIED;
  c.carrier[s] = handleOf(w.entities, t);
  c.moveX[s] = 0;
  c.moveY[s] = 0;
  c.posX[s] = c.posX[t]!;
  c.posY[s] = c.posY[t]!;
}

/**
 * The land tile to go ashore on: within reach of the transport, nearest the
 * point it was sent to (ties to the lower tile), or -1.
 */
function landing(w: World, t: number): number {
  const c = w.cols;
  const g = w.nav.grid;
  const reach = TRANSPORT.unloadTiles;
  const tx = tileOfFx(c.posX[t]!);
  const ty = tileOfFx(c.posY[t]!);
  const px = tileOfFx(c.destX[t]!);
  const py = tileOfFx(c.destY[t]!);
  let best = -1;
  let bestD = 0;
  for (let y = ty - reach; y <= ty + reach; y++) {
    for (let x = tx - reach; x <= tx + reach; x++) {
      if ((x - tx) * (x - tx) + (y - ty) * (y - ty) > reach * reach || !passable(g, x, y)) continue;
      const d = (x - px) * (x - px) + (y - py) * (y - py);
      const i = y * w.map.width + x;
      if (best < 0 || d < bestD || (d === bestD && i < best)) {
        best = i;
        bestD = d;
      }
    }
  }
  return best;
}

/** Puts everyone aboard ashore around a land tile. Returns false (keeping the cargo) when there is no room. */
function disembark(w: World, t: number): boolean {
  const c = w.cols;
  const at = landing(w, t);
  if (at < 0) return false;
  const width = w.map.width;
  const ax = at % width;
  const ay = (at - ax) / width;
  const cargo = cargoOf(w, handleOf(w.entities, t));
  // Only tiles the landing tile reaches on foot, so nobody is put down on a rock in the sea.
  const region = regionAt(w.nav.grid, ax, ay);
  const spots = spiralPassable(w.nav.grid, ax, ay, cargo.length * 3, 6).filter((i) => regionAt(w.nav.grid, i % width, Math.floor(i / width)) === region);
  if (spots.length === 0) return false;
  cargo.forEach((s, k) => {
    const spot = spots[k % spots.length]!;
    const sx = spot % width;
    c.mask[s] = (c.mask[s]! & ~C_CARRIED) | C_POSITION | C_OWNED | C_UNIT | C_MOVER;
    c.carrier[s] = 0;
    c.posX[s] = tileCenter(sx);
    c.posY[s] = tileCenter((spot - sx) / width);
    c.order[s] = ORDER_IDLE;
  });
  return true;
}

export function transportSystem(w: World): void {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  for (let s = 0; s < highWater; s++) {
    if (alive[s] !== 1) continue;
    const mask = c.mask[s]!;
    if ((mask & C_CARRIED) !== 0) {
      // Aboard: travel with the ship.
      const h = c.carrier[s]!;
      if (!isAlive(w.entities, h)) continue;
      c.posX[s] = c.posX[slotOf(h)]!;
      c.posY[s] = c.posY[slotOf(h)]!;
      continue;
    }
    if ((mask & C_UNIT) === 0) continue;
    if (c.order[s] === ORDER_BOARD) board(w, s);
    else if (c.order[s] === ORDER_UNLOAD && (mask & C_MOVING) === 0) {
      // Arrived (or as near as it gets): ashore, or keep the cargo when there is no land in reach.
      disembark(w, s);
      c.order[s] = ORDER_IDLE;
    }
  }
}

function board(w: World, s: number): void {
  const c = w.cols;
  const t = ownTransport(w, c.owner[s]!, c.target[s]!);
  if (t < 0) {
    stand(w, s);
    return;
  }
  const dx = c.posX[t]! - c.posX[s]!;
  const dy = c.posY[t]! - c.posY[s]!;
  if (Math.abs(dx) <= BOARD_FX && Math.abs(dy) <= BOARD_FX && dx * dx + dy * dy <= BOARD_FX * BOARD_FX) {
    if (cargoPop(w, c.target[s]!) + (UNIT_KINDS[c.kind[s]!]?.pop ?? 0) <= holdOf(w, t)) embark(w, s, t);
    else stand(w, s);
    return;
  }
  if (c.repath[s]! > 0) {
    c.repath[s] = c.repath[s]! - 1;
    return;
  }
  // Waiting on the shore for an idle ship out of reach: the ship comes in to the unit.
  if ((c.mask[s]! & C_MOVING) === 0 && (c.mask[t]! & C_MOVING) === 0 && c.order[t] === ORDER_IDLE) orderMove(w, [t], c.posX[s]!, c.posY[s]!);
  c.repath[s] = BOARD_REPATH_TICKS;
  // Walk to the shore nearest the ship on the unit's own land, re-planned now and then as the ship may move.
  // Never toward land it cannot reach (another island, a rock in the sea): with none near the ship, it waits and the ship comes.
  const region = regionAt(w.nav.grid, tileOfFx(c.posX[s]!), tileOfFx(c.posY[s]!));
  if (region < 0) {
    orderMove(w, [s], c.posX[t]!, c.posY[t]!);
    return;
  }
  const goal = goalTileIn(w, c.posX[t]!, c.posY[t]!, w.nav.grid, region);
  if (goal < 0) {
    halt(w, s);
    return;
  }
  const gx = goal % w.map.width;
  orderMove(w, [s], tileCenter(gx), tileCenter((goal - gx) / w.map.width));
}

/** Stops walking but keeps the order: a unit waiting on the shore for its transport. */
function halt(w: World, s: number): void {
  const c = w.cols;
  releaseNav(w, s);
  c.mask[s] = c.mask[s]! & ~C_MOVING;
  c.moveX[s] = 0;
  c.moveY[s] = 0;
}

function stand(w: World, s: number): void {
  const c = w.cols;
  clearOrders(w, s);
  releaseNav(w, s);
  c.mask[s] = c.mask[s]! & ~C_MOVING;
  c.moveX[s] = 0;
  c.moveY[s] = 0;
}
