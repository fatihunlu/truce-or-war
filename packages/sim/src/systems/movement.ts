/**
 * Movement: each moving unit steers toward a point chosen by its nav mode
 * (next path waypoint, next flow-field tile, or its own destination) and
 * advances by its speed without entering impassable tiles.
 */
import { MOVEMENT } from '@truce-or-war/content';
import { C_MOVER, C_MOVING } from '../ecs/columns.js';
import { FX_ONE, floorDiv, type Fx } from '../math/fixed.js';
import { fxLength } from '../math/isqrt.js';
import { DIR_X, DIR_Y, NO_DIR, lineOfSight, passable, tileCenter, tileOfFx } from '../nav/grid.js';
import { FLOW_ARRIVE_FX, NAV_FLOW, NAV_PATH, findFlow, gridOf, leaveFlow, orderMove, releaseNav } from '../nav/orders.js';
import type { World } from '../world.js';

const REQUIRED = C_MOVER | C_MOVING;
const FLOW_LEAVE_FX: Fx = MOVEMENT.flowLeaveTiles * FX_ONE;

/** A flow unit near its own spot, with a clear straight walk to it (checked every few ticks). */
function canLeaveFlow(w: World, slot: number): boolean {
  const c = w.cols;
  if ((w.tick + slot) % MOVEMENT.flowLeaveEveryTicks !== 0) return false;
  const px = c.posX[slot]!;
  const py = c.posY[slot]!;
  const dx = c.moveX[slot]!;
  const dy = c.moveY[slot]!;
  if (Math.abs(dx - px) > FLOW_LEAVE_FX || Math.abs(dy - py) > FLOW_LEAVE_FX) return false;
  return lineOfSight(w.nav.grid, tileOfFx(px), tileOfFx(py), tileOfFx(dx), tileOfFx(dy));
}

/** Moves a slot toward (tx, ty) by up to `speed`. Returns true when it reached the point. */
function advance(w: World, slot: number, tx: Fx, ty: Fx, speed: Fx): boolean {
  const c = w.cols;
  const px = c.posX[slot]!;
  const py = c.posY[slot]!;
  const dx = tx - px;
  const dy = ty - py;
  const dist = fxLength(dx, dy);
  let nx: Fx;
  let ny: Fx;
  let reached = false;
  if (dist <= speed) {
    nx = tx;
    ny = ty;
    reached = true;
  } else {
    // |dx| < 2^24 and speed < 2^20 on maps up to 256 tiles, so products stay exact.
    nx = px + floorDiv(dx * speed, dist);
    ny = py + floorDiv(dy * speed, dist);
  }
  return moveTo(w, slot, nx, ny) && reached;
}

/**
 * Moves a slot to (nx, ny) if that tile is passable, otherwise slides along
 * one axis. Returns true when the full move was applied.
 */
export function moveTo(w: World, slot: number, nx: Fx, ny: Fx): boolean {
  const c = w.cols;
  // Ships keep to the water, everyone else to the land (decision 0069).
  const g = gridOf(w, slot);
  const px = c.posX[slot]!;
  const py = c.posY[slot]!;
  // A unit standing on an obstacle (e.g. spawned there) may always move out.
  const free = !passable(g, tileOfFx(px), tileOfFx(py));
  if (free || passable(g, tileOfFx(nx), tileOfFx(ny))) {
    c.posX[slot] = nx;
    c.posY[slot] = ny;
    return true;
  }
  if (passable(g, tileOfFx(nx), tileOfFx(py))) c.posX[slot] = nx;
  else if (passable(g, tileOfFx(px), tileOfFx(ny))) c.posY[slot] = ny;
  return false;
}

function arrive(w: World, slot: number): void {
  const c = w.cols;
  c.stuck[slot] = 0;
  c.bestDist[slot] = 0;
  releaseNav(w, slot);
  c.mask[slot] = c.mask[slot]! & ~C_MOVING;
  c.moveX[slot] = 0;
  c.moveY[slot] = 0;
}

/** A unit on a path that has not got closer for this long re-plans (paths ignore buildings placed later). */
const STUCK_REPATH_TICKS = 20;
/** ...and gives up after this long, or as soon as it is this close. */
const STUCK_GIVE_UP_TICKS = 120;
const STUCK_NEAR: Fx = (FX_ONE * 3) >> 2;

/**
 * Weight of one unit of flow cost (1000 per open tile, 1414 diagonally)
 * against Fx distance: stepping onto the next tile lowers the cost by at
 * least 1000 (1414 on a diagonal), worth more than the distance to that
 * tile's centre can add (at most 1.6 tiles straight, 2.2 diagonally).
 */
const FLOW_COST_WEIGHT = 128;
/** Cost cap (16,000 open tiles of route), so the weighted cost stays inside an Int32. */
const FLOW_COST_CAP = 16_000_000;

/**
 * How much of its route a unit still has ahead, for stuck detection. It falls
 * while the unit makes headway, also when the way leads around a lake or a
 * ridge, away from the destination as the crow flies (decision 0068): on a
 * path the distance to the current waypoint (a new waypoint starts afresh),
 * on a flow field the cost to the goal plus the distance to the next tile.
 */
function remaining(w: World, slot: number): Fx {
  const c = w.cols;
  const width = w.map.width;
  const px = c.posX[slot]!;
  const py = c.posY[slot]!;
  const destX = c.moveX[slot]!;
  const destY = c.moveY[slot]!;
  if (c.navMode[slot] === NAV_PATH) {
    const path = w.nav.paths[slot];
    const cursor = c.pathCursor[slot]!;
    if (path && cursor < path.length - 1) {
      const wp = path[cursor]!;
      const wx = wp % width;
      return fxLength(tileCenter(wx) - px, tileCenter((wp - wx) / width) - py);
    }
  } else if (c.navMode[slot] === NAV_FLOW && (Math.abs(destX - px) > FLOW_ARRIVE_FX || Math.abs(destY - py) > FLOW_ARRIVE_FX)) {
    const flow = findFlow(w.nav, c.flowId[slot]!);
    const tx = tileOfFx(px);
    const ty = tileOfFx(py);
    const here = ty * width + tx;
    const d = flow ? flow.dirs[here]! : NO_DIR;
    if (flow && d !== NO_DIR) return Math.min(flow.dist[here]!, FLOW_COST_CAP) * FLOW_COST_WEIGHT + fxLength(tileCenter(tx + DIR_X[d]!) - px, tileCenter(ty + DIR_Y[d]!) - py);
  }
  return fxLength(destX - px, destY - py);
}

/**
 * Stuck detection for path and flow movement. Returns true when the unit
 * stopped (arrived close enough, or gave up).
 */
function checkStuck(w: World, slot: number): boolean {
  const c = w.cols;
  const goal = fxLength(c.moveX[slot]! - c.posX[slot]!, c.moveY[slot]! - c.posY[slot]!);
  const d = remaining(w, slot);
  const best = c.bestDist[slot]!;
  if (best === 0 || d + (c.speed[slot]! >> 2) < best) {
    c.bestDist[slot] = d;
    c.stuck[slot] = 0;
    return false;
  }
  c.stuck[slot] = Math.min(255, c.stuck[slot]! + 1);
  const n = c.stuck[slot]!;
  if ((n >= STUCK_REPATH_TICKS >> 1 && goal <= STUCK_NEAR) || n >= STUCK_GIVE_UP_TICKS) {
    arrive(w, slot);
    return true;
  }
  if (n === STUCK_REPATH_TICKS) {
    // Re-plan, but keep counting so an unreachable spot still gives up.
    orderMove(w, [slot], c.moveX[slot]!, c.moveY[slot]!);
    c.stuck[slot] = n;
    c.bestDist[slot] = remaining(w, slot);
  }
  return false;
}

export function movementSystem(w: World): void {
  const c = w.cols;
  const { alive, highWater } = w.entities;
  const width = w.map.width;
  for (let slot = 0; slot < highWater; slot++) {
    if (alive[slot] !== 1 || (c.mask[slot]! & REQUIRED) !== REQUIRED) continue;
    // A siege engine moves only once it is packed up (decision 0072; systems/siege.ts).
    if (c.deploy[slot] !== 0) continue;
    if ((c.navMode[slot] === NAV_PATH || c.navMode[slot] === NAV_FLOW) && checkStuck(w, slot)) continue;
    const destX = c.moveX[slot]!;
    const destY = c.moveY[slot]!;
    const speed = c.speed[slot]!;
    const mode = c.navMode[slot]!;

    if (mode === NAV_PATH) {
      const path = w.nav.paths[slot];
      const cursor = c.pathCursor[slot]!;
      if (path && cursor < path.length - 1) {
        const wp = path[cursor]!;
        const wx = wp % width;
        if (advance(w, slot, tileCenter(wx), tileCenter((wp - wx) / width), speed)) {
          c.pathCursor[slot] = cursor + 1;
          // A waypoint reached is headway; the next leg is measured afresh.
          c.bestDist[slot] = 0;
        }
        continue;
      }
      // Last leg: straight to the exact destination.
      if (advance(w, slot, destX, destY, speed)) arrive(w, slot);
      continue;
    }

    if (mode === NAV_FLOW && canLeaveFlow(w, slot)) {
      leaveFlow(w, slot);
      if (advance(w, slot, destX, destY, speed)) arrive(w, slot);
      continue;
    }

    if (mode === NAV_FLOW) {
      const px = c.posX[slot]!;
      const py = c.posY[slot]!;
      const near = Math.abs(destX - px) <= FLOW_ARRIVE_FX && Math.abs(destY - py) <= FLOW_ARRIVE_FX;
      const flow = near ? undefined : findFlow(w.nav, c.flowId[slot]!);
      const tx = tileOfFx(px);
      const ty = tileOfFx(py);
      const d = flow ? flow.dirs[ty * width + tx]! : NO_DIR;
      if (d !== NO_DIR) {
        advance(w, slot, tileCenter(tx + DIR_X[d]!), tileCenter(ty + DIR_Y[d]!), speed);
        continue;
      }
    }

    // Direct mode, or flow units close to their spot.
    if (advance(w, slot, destX, destY, speed)) arrive(w, slot);
  }
}
