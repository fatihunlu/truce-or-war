/**
 * Turns a move order into per-unit navigation state:
 * - each unit gets its own destination spot (formation spiral around the target);
 * - small groups get an A* path per unit; large groups share a flow field.
 *
 * Gameplay state here (paths, flow ids and reference counts, cursors) is
 * hashed; flow-field directions, the grid and A* scratch are derived from
 * terrain and rebuilt on restore.
 */
import { MOVEMENT } from '@truce-or-war/content';
import { C_MOVING } from '../ecs/columns.js';
import { FX_ONE, type Fx } from '../math/fixed.js';
import type { World } from '../world.js';
import { AstarScratch, findPath, smoothPath } from './astar.js';
import { buildFlowField } from './flowfield.js';
import { NO_DIR, buildNavGrid, spiralPassable, tileCenter, tileOfFx, type NavGrid } from './grid.js';
import type { Terrain } from '../map/terrain.js';

export const NAV_NONE = 0;
export const NAV_DIRECT = 1;
export const NAV_PATH = 2;
export const NAV_FLOW = 3;

export interface FlowEntry {
  readonly id: number;
  readonly goal: number;
  refs: number;
  /** Derived from the nav grid and goal; not hashed. Rebuilt when the grid changes. */
  dirs: Uint8Array;
}

export interface NavState {
  readonly grid: NavGrid;
  readonly scratch: AstarScratch;
  /** Waypoint tile indices per slot while in NAV_PATH mode. */
  readonly paths: (Int32Array | null)[];
  /** Active flow fields, ascending by id. */
  readonly flows: FlowEntry[];
  nextFlowId: number;
}

export function createNavState(terrain: Terrain, capacity: number): NavState {
  const grid = buildNavGrid(terrain);
  return {
    grid,
    scratch: new AstarScratch(grid.width * grid.height),
    paths: new Array<Int32Array | null>(capacity).fill(null),
    flows: [],
    nextFlowId: 1,
  };
}

/** Rebuilds every active flow field after the nav grid changed (a building appeared or vanished). */
export function refreshFlows(nav: NavState): void {
  for (const f of nav.flows) f.dirs = buildFlowField(nav.grid, f.goal);
}

export function findFlow(nav: NavState, id: number): FlowEntry | undefined {
  return nav.flows.find((f) => f.id === id);
}

/** Recreates a flow entry during restore. */
export function restoreFlow(nav: NavState, id: number, goal: number, refs: number): void {
  nav.flows.push({ id, goal, refs, dirs: buildFlowField(nav.grid, goal) });
}

function acquireFlow(nav: NavState, goal: number): FlowEntry {
  const existing = nav.flows.find((f) => f.goal === goal);
  if (existing) return existing;
  const entry: FlowEntry = { id: nav.nextFlowId++, goal, refs: 0, dirs: buildFlowField(nav.grid, goal) };
  nav.flows.push(entry);
  return entry;
}

function dropUnusedFlows(nav: NavState): void {
  for (let i = nav.flows.length - 1; i >= 0; i--) if (nav.flows[i]!.refs <= 0) nav.flows.splice(i, 1);
}

/** Clears a unit's navigation state and releases its flow reference. */
export function releaseNav(w: World, slot: number): void {
  const c = w.cols;
  const nav = w.nav;
  if (c.navMode[slot] === NAV_FLOW) {
    const f = findFlow(nav, c.flowId[slot]!);
    if (f) f.refs--;
    dropUnusedFlows(nav);
  }
  nav.paths[slot] = null;
  c.navMode[slot] = NAV_NONE;
  c.pathCursor[slot] = 0;
  c.flowId[slot] = 0;
}

function tileIndexOf(w: World, x: Fx, y: Fx): number {
  return tileOfFx(y) * w.map.width + tileOfFx(x);
}

/** The open tile a move toward (x, y) heads for: its own tile, or the nearest open one; -1 when there is none. */
export function goalTile(w: World, x: Fx, y: Fx): number {
  const g = w.nav.grid;
  const tx = tileOfFx(x);
  const ty = tileOfFx(y);
  if (g.cost[ty * w.map.width + tx]! > 0) return ty * w.map.width + tx;
  // Target on an obstacle: use the nearest open tile instead.
  const near = spiralPassable(g, tx, ty, 1, 32);
  return near.length === 0 ? -1 : near[0]!;
}

/** Orders units (slots, any order) to move toward (x, y), clamped inside the map. */
export function orderMove(w: World, unitSlots: readonly number[], x: Fx, y: Fx): void {
  if (unitSlots.length === 0) return;
  const slots = [...unitSlots].sort((a, b) => a - b);
  const width = w.map.width;
  const goal = goalTile(w, x, y);
  if (goal < 0) return;
  const goalX = goal % width;
  const goalY = (goal - goalX) / width;
  const exact = goal === tileIndexOf(w, x, y);

  // Destination spots: the exact point for the first unit, tile centres around it for the rest.
  const spots = slots.length === 1 ? [goal] : spiralPassable(w.nav.grid, goalX, goalY, slots.length);
  const flow = groupFlow(w, slots, goal);
  slots.forEach((slot, k) => {
    const spot = spots[k % spots.length]!;
    const sx = spot % width;
    const sy = (spot - sx) / width;
    planUnit(w, slot, k === 0 && exact ? x : tileCenter(sx), k === 0 && exact ? y : tileCenter(sy), spot, goal, flow);
  });
  dropUnusedFlows(w.nav);
}

/**
 * Orders each unit to its own exact destination (a formation spot, already
 * open and reachable; decision 0063). Large groups share a flow field toward
 * `goal`, the open tile of the group's target.
 */
export function orderSpots(w: World, slots: readonly number[], destX: readonly Fx[], destY: readonly Fx[], goal: number): void {
  if (slots.length === 0) return;
  const flow = groupFlow(w, slots, goal);
  slots.forEach((slot, k) => planUnit(w, slot, destX[k]!, destY[k]!, tileIndexOf(w, destX[k]!, destY[k]!), goal, flow));
  dropUnusedFlows(w.nav);
}

/**
 * Releases the group's old navigation, then the shared flow field toward
 * `goal` for a large group. Releasing first matters: dropping a unit's old
 * flow also drops every unreferenced one, which would include a new field.
 */
function groupFlow(w: World, slots: readonly number[], goal: number): FlowEntry | null {
  for (const s of slots) releaseNav(w, s);
  return slots.length >= MOVEMENT.flowGroupThreshold ? acquireFlow(w.nav, goal) : null;
}

/** Sets one unit moving to (destX, destY) on tile `spot`: direct, along the group's flow field, or by its own A* path. */
function planUnit(w: World, slot: number, destX: Fx, destY: Fx, spot: number, goal: number, flow: FlowEntry | null): void {
  const c = w.cols;
  const nav = w.nav;
  const g = nav.grid;
  const width = w.map.width;
  releaseNav(w, slot);
  c.stuck[slot] = 0;
  c.bestDist[slot] = 0;
  c.moveX[slot] = destX;
  c.moveY[slot] = destY;
  c.mask[slot] = c.mask[slot]! | C_MOVING;

  const here = tileIndexOf(w, c.posX[slot]!, c.posY[slot]!);
  if (here === spot) {
    c.navMode[slot] = NAV_DIRECT;
    return;
  }
  if (flow && (flow.dirs[here] !== NO_DIR || here === goal)) {
    c.navMode[slot] = NAV_FLOW;
    c.flowId[slot] = flow.id;
    flow.refs++;
    return;
  }
  const raw = findPath(g, nav.scratch, here, spot, MOVEMENT.maxAstarExpansions);
  if (raw.length === 0) {
    c.navMode[slot] = NAV_DIRECT;
    return;
  }
  const path = smoothPath(g, here, raw);
  if (path[path.length - 1] !== spot) {
    // Unreachable spot: stop at the closest reachable tile instead.
    const last = path[path.length - 1]!;
    c.moveX[slot] = tileCenter(last % width);
    c.moveY[slot] = tileCenter((last - (last % width)) / width);
  }
  nav.paths[slot] = Int32Array.from(path);
  c.navMode[slot] = NAV_PATH;
}

/**
 * A flow-field unit whose own spot is near and in clear sight walks straight
 * there: it leaves the field for a one-leg path, which keeps stuck detection
 * (formation spots spread wider than the flow's own arrival; decision 0063).
 */
export function leaveFlow(w: World, slot: number): void {
  const c = w.cols;
  const spot = tileIndexOf(w, c.moveX[slot]!, c.moveY[slot]!);
  releaseNav(w, slot);
  w.nav.paths[slot] = Int32Array.of(spot);
  c.navMode[slot] = NAV_PATH;
}

export const FLOW_ARRIVE_FX = MOVEMENT.flowArriveTiles * FX_ONE;
