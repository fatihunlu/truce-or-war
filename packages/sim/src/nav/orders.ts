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

/** Orders units (slots, any order) to move toward (x, y), clamped inside the map. */
export function orderMove(w: World, unitSlots: readonly number[], x: Fx, y: Fx): void {
  if (unitSlots.length === 0) return;
  const slots = [...unitSlots].sort((a, b) => a - b);
  const c = w.cols;
  const nav = w.nav;
  const g = nav.grid;
  const width = w.map.width;

  let goalX = tileOfFx(x);
  let goalY = tileOfFx(y);
  const exact = g.cost[goalY * width + goalX]! > 0;
  if (!exact) {
    // Target on an obstacle: use the nearest open tile instead.
    const near = spiralPassable(g, goalX, goalY, 1, 32);
    if (near.length === 0) return;
    goalX = near[0]! % width;
    goalY = (near[0]! - goalX) / width;
  }
  const goal = goalY * width + goalX;

  // Destination spots: the exact point for the first unit, tile centres around it for the rest.
  const spots = slots.length === 1 ? [goal] : spiralPassable(g, goalX, goalY, slots.length);
  const flow = slots.length >= MOVEMENT.flowGroupThreshold ? acquireFlow(nav, goal) : null;

  slots.forEach((slot, k) => {
    releaseNav(w, slot);
    c.stuck[slot] = 0;
    c.bestDist[slot] = 0;
    const spot = spots[k % spots.length]!;
    const sx = spot % width;
    const sy = (spot - sx) / width;
    const destX = k === 0 && exact ? x : tileCenter(sx);
    const destY = k === 0 && exact ? y : tileCenter(sy);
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
  });
  dropUnusedFlows(nav);
}

export const FLOW_ARRIVE_FX = MOVEMENT.flowArriveTiles * FX_ONE;
