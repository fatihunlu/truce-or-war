/**
 * Combat: unit orders (move, attack, attack-move, waypoints), target
 * acquisition, chasing, damage with counters, and buildings that shoot.
 *
 * Rules:
 * - Only sides at war fight. Matches start Neutral (decision 0020).
 * - A plain move ignores enemies. Idle soldiers engage enemy units in sight;
 *   attack-moving soldiers engage units and buildings in sight, then resume.
 * - Civilians fight only when ordered to attack.
 * - Damage = attack x the attacker's bonus against the target's class.
 * - A City Centre at zero hit points is not destroyed: it waits to be
 *   captured (systems/capture.ts). Other buildings are removed.
 *
 * All distances are integer: Q16.16 differences squared stay below 2^53 on
 * maps up to 256 tiles.
 */
import { BUILDING_KINDS, COMBAT, FORMATIONS, UNIT_KINDS, type Cost, type TargetClass } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv, fxFromInt, type Fx } from '../math/fixed.js';
import { tileCenter as tileCenterFx, tileOfFx } from '../nav/grid.js';
import { NAV_DIRECT, NAV_FLOW, NAV_PATH, goalTile, orderMove, orderSpots, releaseNav } from '../nav/orders.js';
import { DEFAULT_FACING, planFormation } from '../nav/formation.js';
import { distanceToFootprint, removeBuilding } from '../buildings/buildings.js';
import { atWar } from '../sides.js';
import { unitArmor, unitAttack } from '../units/stats.js';
import { buildingAttack, type EffectiveAttack } from './upgrades.js';
import { despawn, type World } from '../world.js';
import { isExplored, isVisible } from './fog.js';
import { isSheltered } from './tasks.js';

export const ORDER_IDLE = 0;
export const ORDER_MOVE = 1;
export const ORDER_ATTACK = 2;
export const ORDER_ATTACK_MOVE = 3;
/** Scouts: walk to the nearest unexplored land, again and again. */
export const ORDER_EXPLORE = 4;

/** Explore: candidate tiles are sampled on rings this far apart (tiles). */
const EXPLORE_STEP = 4;
const EXPLORE_RETRY_TICKS = 20;

/** Units are treated as discs of this radius for reach. */
const UNIT_RADIUS: Fx = Math.floor((FX_ONE * 2) / 5);
/** Chasing closer than this steers directly; farther re-plans a path. */
const DIRECT_CHASE: Fx = 8 * FX_ONE;
const DIRECT_REPATH_TICKS = 4;
const PATH_REPATH_TICKS = 20;
const RESUME_TICKS = 40;
const ARRIVE: Fx = FX_ONE + (FX_ONE >> 1);
/** Buildings rank after units when choosing targets. */
const BUILDING_PENALTY = 0x1000000000000; // 2^48, above any squared distance on the map

const WP_X = ['wp0x', 'wp1x', 'wp2x', 'wp3x'] as const;
const WP_Y = ['wp0y', 'wp1y', 'wp2y', 'wp3y'] as const;
if (COMBAT.maxWaypoints > WP_X.length) throw new Error('content: maxWaypoints exceeds waypoint columns');

const CITY = BUILDING_KINDS.findIndex((b) => b.category === 'city');

/* ------------------------------------------------------------------ helpers */

function isUnit(w: World, slot: number): boolean {
  return w.entities.alive[slot] === 1 && (w.cols.mask[slot]! & C_UNIT) !== 0;
}

function isBuildingSlot(w: World, slot: number): boolean {
  return w.entities.alive[slot] === 1 && (w.cols.mask[slot]! & C_BUILDING) !== 0;
}

export function targetClass(w: World, slot: number): TargetClass {
  if ((w.cols.mask[slot]! & C_BUILDING) !== 0) return 'building';
  return UNIT_KINDS[w.cols.kind[slot]!]?.unitClass ?? 'civilian';
}

/** Whether `slot` is something side `player` may fight: a unit or building of a side at war. */
export function isHostileTo(w: World, player: number, slot: number): boolean {
  if (w.entities.alive[slot] !== 1 || (w.cols.mask[slot]! & (C_UNIT | C_BUILDING)) === 0) return false;
  if ((w.cols.mask[slot]! & C_UNIT) !== 0 && isSheltered(w, slot)) return false;
  return atWar(w.sides, player, w.cols.owner[slot]!);
}

function dist2(ax: Fx, ay: Fx, bx: Fx, by: Fx): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function reachFx(milli: number): Fx {
  return floorDiv(milli * FX_ONE, 1000);
}

/** Whether a unit at slot `s` can hit `t` from where it stands. */
function inReach(w: World, s: number, t: number, rangeMilli: number): boolean {
  const c = w.cols;
  const reach = reachFx(rangeMilli);
  if ((c.mask[t]! & C_BUILDING) !== 0) return distanceToFootprint(w, t, c.posX[s]!, c.posY[s]!) <= reach;
  const r = reach + UNIT_RADIUS;
  return dist2(c.posX[s]!, c.posY[s]!, c.posX[t]!, c.posY[t]!) <= r * r;
}

function stopMoving(w: World, slot: number): void {
  const c = w.cols;
  if ((c.mask[slot]! & C_MOVING) === 0) return;
  releaseNav(w, slot);
  c.mask[slot] = c.mask[slot]! & ~C_MOVING;
  c.moveX[slot] = 0;
  c.moveY[slot] = 0;
}

/* ----------------------------------------------------------------- commands */

/** Clears orders, target and waypoints (does not touch movement). */
export function clearOrders(w: World, slot: number): void {
  const c = w.cols;
  c.order[slot] = ORDER_IDLE;
  c.target[slot] = 0;
  c.wpCount[slot] = 0;
  c.wpMode[slot] = 0;
  c.repath[slot] = 0;
  c.face[slot] = 0;
}

function pushWaypoint(w: World, slot: number, x: Fx, y: Fx, attackMove: boolean): void {
  const c = w.cols;
  const n = c.wpCount[slot]!;
  if (n >= COMBAT.maxWaypoints) return;
  c[WP_X[n]!][slot] = x;
  c[WP_Y[n]!][slot] = y;
  if (attackMove) c.wpMode[slot] = c.wpMode[slot]! | (1 << n);
  c.wpCount[slot] = n + 1;
}

function busy(w: World, slot: number): boolean {
  return w.cols.order[slot] !== ORDER_IDLE || w.cols.wpCount[slot]! > 0;
}

/** Where a unit's orders end: its last queued waypoint, its move destination, or where it stands. */
function ordersEnd(w: World, s: number): [Fx, Fx] {
  const c = w.cols;
  const n = c.wpCount[s]!;
  if (n > 0) return [c[WP_X[n - 1]!][s]!, c[WP_Y[n - 1]!][s]!];
  if (c.order[s] === ORDER_MOVE || c.order[s] === ORDER_ATTACK_MOVE) return [c.destX[s]!, c.destY[s]!];
  return [c.posX[s]!, c.posY[s]!];
}

/**
 * Move or attack-move. With `queue`, busy units append a waypoint and idle
 * ones start now. A group lines up in `formation` (index into FORMATIONS,
 * decision 0063): each unit gets its own spot, which is its destination and
 * waypoint, so it returns there after a fight. A lone unit goes to the point.
 */
export function commandMove(w: World, slots: readonly number[], x: Fx, y: Fx, attackMove: boolean, queue: boolean, formation = 0): void {
  const c = w.cols;
  const n = slots.length;
  const destX = new Array<Fx>(n).fill(x);
  const destY = new Array<Fx>(n).fill(y);
  const goal = n >= 2 ? goalTile(w, x, y) : -1;
  let face = 0;
  if (goal >= 0) {
    const width = w.map.width;
    const goalX = goal % width;
    const goalY = (goal - goalX) / width;
    // Centred on the point, or on the open tile chosen instead of a blocked one.
    const exact = goal === tileOfFx(y) * width + tileOfFx(x);
    const fromX: Fx[] = [];
    const fromY: Fx[] = [];
    for (const s of slots) {
      const [fx, fy] = queue && busy(w, s) ? ordersEnd(w, s) : [c.posX[s]!, c.posY[s]!];
      fromX.push(fx);
      fromY.push(fy);
    }
    const held = slots.find((s) => c.face[s] !== 0);
    const fallback = held === undefined ? DEFAULT_FACING : c.face[held]! - 1;
    const f = FORMATIONS[formation] ?? FORMATIONS[0]!;
    const plan = planFormation(w, slots, fromX, fromY, f, exact ? x : tileCenterFx(goalX), exact ? y : tileCenterFx(goalY), goalX, goalY, fallback);
    plan.x.forEach((v, i) => (destX[i] = v));
    plan.y.forEach((v, i) => (destY[i] = v));
    face = plan.facing + 1;
  }
  const now: number[] = [];
  const nowX: Fx[] = [];
  const nowY: Fx[] = [];
  slots.forEach((s, i) => {
    if (queue && busy(w, s)) {
      pushWaypoint(w, s, destX[i]!, destY[i]!, attackMove);
    } else {
      clearOrders(w, s);
      c.order[s] = attackMove ? ORDER_ATTACK_MOVE : ORDER_MOVE;
      c.destX[s] = destX[i]!;
      c.destY[s] = destY[i]!;
      now.push(s);
      nowX.push(destX[i]!);
      nowY.push(destY[i]!);
    }
    c.face[s] = face;
  });
  if (goal >= 0) orderSpots(w, now, nowX, nowY, goal);
  else orderMove(w, now, x, y);
}

/**
 * Re-forms the soldiers among `slots` in another formation (decision 0063).
 * The group heads for the middle of where its orders end: a marching group
 * re-forms on the way to its goal (queued waypoints give way to the last
 * one), a standing group where it stands, keeping its facing.
 */
export function commandFormation(w: World, slots: readonly number[], formation: number): void {
  const c = w.cols;
  const soldiers = slots.filter((s) => UNIT_KINDS[c.kind[s]!]?.role === 'military');
  if (soldiers.length < 2 || !FORMATIONS[formation]) return;
  let sumX = 0;
  let sumY = 0;
  let attackMove = false;
  for (const s of soldiers) {
    const [ex, ey] = ordersEnd(w, s);
    sumX += ex;
    sumY += ey;
    const n = c.wpCount[s]!;
    if (n > 0 ? ((c.wpMode[s]! >> (n - 1)) & 1) === 1 : c.order[s] === ORDER_ATTACK_MOVE) attackMove = true;
  }
  commandMove(w, soldiers, floorDiv(sumX, soldiers.length), floorDiv(sumY, soldiers.length), attackMove, false, formation);
}

/** Puts a unit into explore mode (scouts). */
export function commandExplore(w: World, slot: number): void {
  clearOrders(w, slot);
  w.cols.order[slot] = ORDER_EXPLORE;
}

/**
 * The nearest unexplored, passable tile for the unit's side, sampled on
 * square rings EXPLORE_STEP apart (ties to the first in ring order), or -1.
 */
function nearestUnexplored(w: World, s: number): number {
  const c = w.cols;
  const owner = c.owner[s]!;
  const ux = tileOfFx(c.posX[s]!);
  const uy = tileOfFx(c.posY[s]!);
  const maxR = Math.max(w.map.width, w.map.height);
  for (let r = EXPLORE_STEP; r <= maxR; r += EXPLORE_STEP) {
    let best = -1;
    let bestD = 0;
    for (let y = uy - r; y <= uy + r; y += EXPLORE_STEP) {
      for (let x = ux - r; x <= ux + r; x += EXPLORE_STEP) {
        if (Math.max(Math.abs(x - ux), Math.abs(y - uy)) !== r) continue;
        if (x < 0 || y < 0 || x >= w.map.width || y >= w.map.height) continue;
        if (isExplored(w, owner, x, y) || w.nav.grid.cost[y * w.map.width + x] === 0) continue;
        const d = (x - ux) * (x - ux) + (y - uy) * (y - uy);
        if (best < 0 || d < bestD) {
          best = y * w.map.width + x;
          bestD = d;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

function explore(w: World, s: number): void {
  const c = w.cols;
  if (c.repath[s]! > 0) {
    c.repath[s] = c.repath[s]! - 1;
    return;
  }
  c.repath[s] = EXPLORE_RETRY_TICKS;
  const t = nearestUnexplored(w, s);
  if (t < 0) {
    c.order[s] = ORDER_IDLE;
    return;
  }
  const x = t % w.map.width;
  orderMove(w, [s], fxFromInt(x) + (FX_ONE >> 1), fxFromInt((t - x) / w.map.width) + (FX_ONE >> 1));
}

/** Orders units to attack one target. Returns false when the target is not attackable. */
export function commandAttack(w: World, player: number, slots: readonly number[], target: number): boolean {
  if (!isAlive(w.entities, target)) return false;
  const t = slotOf(target);
  if (!isHostileTo(w, player, t)) return false;
  const c = w.cols;
  if (!isVisible(w, player, tileOfFx(c.posX[t]!), tileOfFx(c.posY[t]!))) return false;
  for (const s of slots) {
    if ((UNIT_KINDS[c.kind[s]!]?.attack ?? 0) === 0) continue;
    clearOrders(w, s);
    c.order[s] = ORDER_ATTACK;
    c.target[s] = target;
  }
  return true;
}

/* ------------------------------------------------------------- spatial grid */

interface Grid {
  cellsW: number;
  cellsH: number;
  head: Int32Array;
  next: Int32Array;
}
const grids = new WeakMap<World, Grid>();

function buildGrid(w: World): Grid {
  let g = grids.get(w);
  const cell = COMBAT.gridCellTiles;
  if (!g) {
    const cellsW = Math.ceil(w.map.width / cell);
    const cellsH = Math.ceil(w.map.height / cell);
    g = { cellsW, cellsH, head: new Int32Array(cellsW * cellsH), next: new Int32Array(w.entities.capacity) };
    grids.set(w, g);
  }
  g.head.fill(-1);
  const c = w.cols;
  // Insert from the highest slot down so each cell lists slots in ascending order.
  for (let s = w.entities.highWater - 1; s >= 0; s--) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & (C_UNIT | C_BUILDING)) === 0) continue;
    const i = Math.floor(tileOfFx(c.posY[s]!) / cell) * g.cellsW + Math.floor(tileOfFx(c.posX[s]!) / cell);
    g.next[s] = g.head[i]!;
    g.head[i] = s;
  }
  return g;
}

/**
 * Nearest enemy of `player` within `radius` of (x, y): units first, then
 * buildings (when allowed). Ties go to the lower slot. Returns -1 if none.
 */
function nearestEnemy(w: World, g: Grid, player: number, x: Fx, y: Fx, radius: Fx, buildings: boolean): number {
  const c = w.cols;
  const cell = COMBAT.gridCellTiles;
  const reachCells = Math.floor(radius / FX_ONE / cell) + 1;
  const cx = Math.floor(tileOfFx(x) / cell);
  const cy = Math.floor(tileOfFx(y) / cell);
  const r2 = radius * radius;
  let best = -1;
  let bestScore = 0;
  for (let gy = Math.max(0, cy - reachCells); gy <= Math.min(g.cellsH - 1, cy + reachCells); gy++) {
    for (let gx = Math.max(0, cx - reachCells); gx <= Math.min(g.cellsW - 1, cx + reachCells); gx++) {
      for (let s = g.head[gy * g.cellsW + gx]!; s !== -1; s = g.next[s]!) {
        // Slots killed earlier this tick are still listed.
        if (w.entities.alive[s] !== 1 || !atWar(w.sides, player, c.owner[s]!)) continue;
        const building = (c.mask[s]! & C_BUILDING) !== 0;
        if (building && (!buildings || c.hp[s]! <= 0)) continue;
        if (!building && isSheltered(w, s)) continue;
        let d: number;
        if (building) {
          const e = distanceToFootprint(w, s, x, y);
          d = e * e;
        } else d = dist2(x, y, c.posX[s]!, c.posY[s]!);
        if (d > r2) continue;
        const score = building ? d + BUILDING_PENALTY : d;
        if (best < 0 || score < bestScore || (score === bestScore && s < best)) {
          best = s;
          bestScore = score;
        }
      }
    }
  }
  return best;
}

/* ------------------------------------------------------------------- damage */

function bonusAgainst(bonus: Partial<Record<TargetClass, number>>, cls: TargetClass): number {
  return bonus[cls] ?? 1000;
}

function priceOf(cost: Cost): number {
  let n = 0;
  for (const v of Object.values(cost)) n += v ?? 0;
  return n;
}

/**
 * Deals one hit from side `killer`. Returns true when the target died or
 * fell; the killer is credited with its price (score).
 */
export function dealDamage(w: World, killer: number, attack: number, bonus: Partial<Record<TargetClass, number>>, t: number): boolean {
  const c = w.cols;
  let dmg = floorDiv(attack * bonusAgainst(bonus, targetClass(w, t)), 1000);
  if (dmg <= 0) return false;
  // Armor from upgrades (decision 0050) takes some off; a hit always does at least 1.
  if ((c.mask[t]! & C_UNIT) !== 0) dmg = Math.max(1, dmg - unitArmor(w, c.owner[t]!, c.kind[t]!));
  c.hp[t] = c.hp[t]! - dmg;
  if (c.hp[t]! > 0) return false;
  if (killer >= 0 && killer < w.playerCount) {
    const k = (c.mask[t]! & C_UNIT) !== 0 ? UNIT_KINDS[c.kind[t]!] : BUILDING_KINDS[c.kind[t]!];
    w.sides.killValue[killer] = Math.min(0x7fffffff, w.sides.killValue[killer]! + priceOf(k?.cost ?? {}));
  }
  if ((c.mask[t]! & C_UNIT) !== 0) {
    despawn(w, handleOf(w.entities, t));
    return true;
  }
  if (c.kind[t] === CITY && (c.mask[t]! & C_COMPLETE) !== 0) {
    // A finished city centre falls but stands, waiting for capture.
    c.hp[t] = 0;
    return true;
  }
  removeBuilding(w, handleOf(w.entities, t));
  return true;
}

/* ------------------------------------------------------------------- system */

/** Next waypoint, or idle when none is left. */
function nextWaypoint(w: World, s: number): void {
  const c = w.cols;
  const n = c.wpCount[s]!;
  if (n === 0) {
    c.order[s] = ORDER_IDLE;
    return;
  }
  const x = c.wp0x[s]!;
  const y = c.wp0y[s]!;
  const attackMove = (c.wpMode[s]! & 1) !== 0;
  for (let i = 0; i < n - 1; i++) {
    c[WP_X[i]!][s] = c[WP_X[i + 1]!][s]!;
    c[WP_Y[i]!][s] = c[WP_Y[i + 1]!][s]!;
  }
  c[WP_X[n - 1]!][s] = 0;
  c[WP_Y[n - 1]!][s] = 0;
  c.wpMode[s] = c.wpMode[s]! >> 1;
  c.wpCount[s] = n - 1;
  c.order[s] = attackMove ? ORDER_ATTACK_MOVE : ORDER_MOVE;
  c.destX[s] = x;
  c.destY[s] = y;
  c.target[s] = 0;
  orderMove(w, [s], x, y);
}

function chase(w: World, s: number, t: number): void {
  const c = w.cols;
  if (c.repath[s]! > 0) {
    c.repath[s] = c.repath[s]! - 1;
    return;
  }
  const tx = c.posX[t]!;
  const ty = c.posY[t]!;
  if (dist2(c.posX[s]!, c.posY[s]!, tx, ty) <= DIRECT_CHASE * DIRECT_CHASE) {
    if (c.navMode[s] === NAV_PATH || c.navMode[s] === NAV_FLOW) releaseNav(w, s);
    c.navMode[s] = NAV_DIRECT;
    c.moveX[s] = tx;
    c.moveY[s] = ty;
    c.mask[s] = c.mask[s]! | C_MOVING;
    c.repath[s] = DIRECT_REPATH_TICKS;
  } else {
    orderMove(w, [s], tx, ty);
    c.repath[s] = PATH_REPATH_TICKS;
  }
}

function unitCombat(w: World, g: Grid, s: number): void {
  const c = w.cols;
  const k = UNIT_KINDS[c.kind[s]!]!;
  const owner = c.owner[s]!;
  if (c.cooldown[s]! > 0) c.cooldown[s] = c.cooldown[s]! - 1;
  const order = c.order[s]!;

  // Validate the current target.
  let t = -1;
  if (c.target[s] !== 0) {
    if (isAlive(w.entities, c.target[s]!)) t = slotOf(c.target[s]!);
    if (t >= 0 && (!isHostileTo(w, owner, t) || (isBuildingSlot(w, t) && c.hp[t]! <= 0))) t = -1;
    if (t >= 0) {
      if (order === ORDER_ATTACK) {
        if (!isVisible(w, owner, tileOfFx(c.posX[t]!), tileOfFx(c.posY[t]!))) t = -1;
      } else if (k.role !== 'police') {
        // Officers are kept inside their city by the police system instead.
        const leash = (k.sightTiles + COMBAT.leashTiles) * FX_ONE;
        if (dist2(c.posX[s]!, c.posY[s]!, c.posX[t]!, c.posY[t]!) > leash * leash) t = -1;
      }
    }
    if (t < 0) {
      c.target[s] = 0;
      c.repath[s] = 0;
      if (order === ORDER_ATTACK) {
        stopMoving(w, s);
        nextWaypoint(w, s);
        return;
      }
    }
  }

  // Look for a target.
  const canFight = k.attack > 0;
  if (t < 0 && canFight && (w.tick + s) % COMBAT.acquireEveryTicks === 0) {
    const auto = (order === ORDER_IDLE && k.role === 'military') || order === ORDER_ATTACK_MOVE;
    if (auto) {
      t = nearestEnemy(w, g, owner, c.posX[s]!, c.posY[s]!, k.sightTiles * FX_ONE, order === ORDER_ATTACK_MOVE);
      if (t >= 0) {
        c.target[s] = handleOf(w.entities, t);
        c.repath[s] = 0;
      }
    }
  }

  if (t >= 0) {
    if (inReach(w, s, t, k.rangeMilli)) {
      stopMoving(w, s);
      c.repath[s] = 0;
      if (c.cooldown[s] === 0) {
        c.cooldown[s] = k.attackTicks;
        if (dealDamage(w, owner, unitAttack(w, owner, c.kind[s]!), k.bonus, t)) c.target[s] = 0;
      }
    } else {
      chase(w, s, t);
    }
    return;
  }

  // No target: carry on with the order.
  const moving = (c.mask[s]! & C_MOVING) !== 0;
  if (order === ORDER_MOVE) {
    if (!moving) nextWaypoint(w, s);
  } else if (order === ORDER_ATTACK_MOVE && !moving) {
    if (dist2(c.posX[s]!, c.posY[s]!, c.destX[s]!, c.destY[s]!) <= ARRIVE * ARRIVE) nextWaypoint(w, s);
    else if (c.repath[s]! > 0) c.repath[s] = c.repath[s]! - 1;
    else {
      // Resume after a fight (or retry an unreachable leg now and then).
      orderMove(w, [s], c.destX[s]!, c.destY[s]!);
      c.repath[s] = RESUME_TICKS;
      if ((c.mask[s]! & C_MOVING) === 0) nextWaypoint(w, s);
    }
  } else if (order === ORDER_ATTACK) {
    stopMoving(w, s);
    nextWaypoint(w, s);
  } else if (order === ORDER_EXPLORE && !moving) {
    explore(w, s);
  }
}

/** A bombard's blast (decision 0051): enemy units around the target take a share of the damage. */
function splash(w: World, g: Grid, owner: number, damage: number, atk: EffectiveAttack, t: number): void {
  if (atk.splashTenths <= 0 || atk.splashMilli <= 0) return;
  const c = w.cols;
  const x = c.posX[t]!;
  const y = c.posY[t]!;
  const radius = floorDiv(atk.splashTenths * FX_ONE, 10);
  const r2 = radius * radius;
  const cell = COMBAT.gridCellTiles;
  const reach = Math.floor(radius / FX_ONE / cell) + 1;
  const cx = Math.floor(tileOfFx(x) / cell);
  const cy = Math.floor(tileOfFx(y) / cell);
  const share = floorDiv(damage * atk.splashMilli, 1000);
  if (share <= 0) return;
  const hit: number[] = [];
  for (let gy = Math.max(0, cy - reach); gy <= Math.min(g.cellsH - 1, cy + reach); gy++) {
    for (let gx = Math.max(0, cx - reach); gx <= Math.min(g.cellsW - 1, cx + reach); gx++) {
      for (let s = g.head[gy * g.cellsW + gx]!; s !== -1; s = g.next[s]!) {
        if (s === t || w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || isSheltered(w, s) || !atWar(w.sides, owner, c.owner[s]!)) continue;
        if (dist2(x, y, c.posX[s]!, c.posY[s]!) <= r2) hit.push(s);
      }
    }
  }
  // Ascending slots, so the order never depends on the grid's layout.
  hit.sort((a, b) => a - b);
  for (const s of hit) dealDamage(w, owner, share, atk.bonus, s);
}

function buildingCombat(w: World, g: Grid, s: number): void {
  const c = w.cols;
  const atk = buildingAttack(w, s);
  if (!atk || (c.mask[s]! & C_COMPLETE) === 0 || c.hp[s]! <= 0) return;
  if (c.cooldown[s]! > 0) c.cooldown[s] = c.cooldown[s]! - 1;
  const owner = c.owner[s]!;
  const reach = atk.rangeTiles * FX_ONE;
  let t = -1;
  if (c.target[s] !== 0 && isAlive(w.entities, c.target[s]!)) {
    t = slotOf(c.target[s]!);
    if (!isUnit(w, t) || !isHostileTo(w, owner, t) || distanceToFootprint(w, s, c.posX[t]!, c.posY[t]!) > reach) t = -1;
  }
  if (t < 0) {
    c.target[s] = 0;
    if ((w.tick + s) % COMBAT.acquireEveryTicks !== 0) return;
    const size = BUILDING_KINDS[c.kind[s]!]!.size;
    // Search a disc that covers the reach from every footprint edge, then check exactly.
    const radius = reach + floorDiv(size * FX_ONE * 3, 4);
    const cand = nearestEnemy(w, g, owner, c.posX[s]!, c.posY[s]!, radius, false);
    if (cand < 0 || distanceToFootprint(w, s, c.posX[cand]!, c.posY[cand]!) > reach) return;
    t = cand;
    c.target[s] = handleOf(w.entities, t);
  }
  if (c.cooldown[s] === 0) {
    c.cooldown[s] = atk.attackTicks;
    // The blast lands around the target before the hit, which may remove it.
    splash(w, g, owner, atk.damage, atk, t);
    if (dealDamage(w, owner, atk.damage, atk.bonus, t)) c.target[s] = 0;
  }
}

export function combatSystem(w: World): void {
  const g = buildGrid(w);
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1) continue;
    if ((c.mask[s]! & C_UNIT) !== 0) unitCombat(w, g, s);
    else if ((c.mask[s]! & C_BUILDING) !== 0) buildingCombat(w, g, s);
  }
}
