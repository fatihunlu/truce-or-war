/**
 * Combat: unit orders (move, attack, attack-move, waypoints), target
 * acquisition, chasing, damage with counters, and buildings that shoot.
 *
 * Rules:
 * - Only sides at war fight. Matches start Neutral (decision 0020).
 * - A plain move ignores enemies. Idle soldiers engage enemy units in sight;
 *   attack-moving soldiers engage units and buildings in sight, then resume.
 * - Civilians fight only when ordered to attack.
 * - Clergy and missionaries cannot fight: told to attack with soldiers, or
 *   attack-moving, they walk along and stop a little behind the fighting.
 * - Damage = attack x the attacker's bonus against the target's class.
 * - A City Centre at zero hit points is not destroyed: it waits to be
 *   captured (systems/capture.ts). Other buildings are removed.
 *
 * All distances are integer: Q16.16 differences squared stay below 2^53 on
 * maps up to 256 tiles.
 */
import { BUILDING_KINDS, CLERGY, COMBAT, FORMATIONS, HERO, RESOURCES, SIEGE, UNIT_KINDS, marchesWithArmy, type Cost, type TargetClass } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv, fxFromInt, type Fx } from '../math/fixed.js';
import { tileCenter as tileCenterFx, tileOfFx } from '../nav/grid.js';
import { NAV_DIRECT, NAV_FLOW, NAV_PATH, goalTile, isShip, orderMove, orderSpots, releaseNav } from '../nav/orders.js';
import { DEFAULT_FACING, planFormation } from '../nav/formation.js';
import { distanceToFootprint, removeBuilding } from '../buildings/buildings.js';
import { MILLI, addStockMilli, atWar } from '../sides.js';
import { formOf, powerOf, unitArmor, unitAttack, unitRange } from '../units/stats.js';
import { SHOT_DAMAGE, SHOT_KIND, SHOT_LAND, SHOT_OWNER, SHOT_STRIDE, SHOT_TARGET, SHOT_X, SHOT_Y, looseShot, packStep, setUpStep, siegeDamageOnBuilding } from './siege.js';
import { buildingAttack, type EffectiveAttack } from './upgrades.js';
import { despawn, isStateSide, type World } from '../world.js';
import { isExplored, isVisible } from './fog.js';
import { isSheltered } from './tasks.js';
import { HARBOR_KIND, harborTowers } from './harbor.js';
import { auraAttack, findHeroes, inHeroAura } from './hero.js';
import { clergyArmor, findClergy } from './religion.js';

export const ORDER_IDLE = 0;
export const ORDER_MOVE = 1;
export const ORDER_ATTACK = 2;
export const ORDER_ATTACK_MOVE = 3;
/** Scouts: walk to the nearest unexplored land, again and again. */
export const ORDER_EXPLORE = 4;
/** Walking to board a transport (target = the transport; systems/transport.ts, decision 0069). */
export const ORDER_BOARD = 5;
/** A transport sailing to put its cargo ashore at (destX, destY) (systems/transport.ts). */
export const ORDER_UNLOAD = 6;
/** Standing its ground: strikes what comes within reach, never goes after it (decision 0091). */
export const ORDER_HOLD = 7;
/** Marching back and forth between (destX, destY) and the other end, kept in (wp0x, wp0y) with no waypoint counted (decision 0091). */
export const ORDER_PATROL = 8;
/** Units that reach no further than this cannot hit a ship on the water (per mille tiles). */
const SHIP_REACH_MILLI = 2000;

/** The unarmed walking with an army stop when a comrade this close (tiles) is fighting: near enough for the clergy to heal. */
const ESCORT_TILES = CLERGY.reachTiles - 1;
const ESCORT_CHECK_TICKS = 10;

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
/** Those who can fight back come first when choosing targets, then the other units, then buildings. */
const UNARMED_PENALTY = 0x1000000000000; // 2^48, above any squared distance on the map
const BUILDING_PENALTY = 0x2000000000000; // 2^49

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
  const k = UNIT_KINDS[w.cols.kind[slot]!];
  // Every ship counts as naval, armed or not (decision 0069).
  if (k?.naval) return 'naval';
  return k?.unitClass ?? 'civilian';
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

export function stopMoving(w: World, slot: number): void {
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

/** Whether a queued order waits its turn. Holding and patrolling have no end to wait for: the new order takes over. */
function busy(w: World, slot: number): boolean {
  const order = w.cols.order[slot];
  return (order !== ORDER_IDLE && order !== ORDER_HOLD && order !== ORDER_PATROL) || w.cols.wpCount[slot]! > 0;
}

/** Whether the unit fights what it sees on the way to a point. */
function marching(order: number): boolean {
  return order === ORDER_ATTACK_MOVE || order === ORDER_PATROL;
}

function isSoldier(w: World, slot: number): boolean {
  return UNIT_KINDS[w.cols.kind[slot]!]?.role === 'military';
}

/** Soldiers hold their ground where they stand; anyone else just stops. */
export function commandHold(w: World, slot: number): void {
  clearOrders(w, slot);
  stopMoving(w, slot);
  if (isSoldier(w, slot)) w.cols.order[slot] = ORDER_HOLD;
}

/** Sends the soldiers among `slots` back and forth between where each stands and its spot at the point. */
export function commandPatrol(w: World, slots: readonly number[], x: Fx, y: Fx, formation: number): void {
  const c = w.cols;
  const soldiers = slots.filter((s) => isSoldier(w, s));
  const from = soldiers.map((s): [Fx, Fx] => [c.posX[s]!, c.posY[s]!]);
  commandMove(w, soldiers, x, y, true, false, formation);
  soldiers.forEach((s, i) => {
    c.order[s] = ORDER_PATROL;
    [c.wp0x[s], c.wp0y[s]] = from[i]!;
  });
}

/** At one end of its beat a unit sets off for the other. */
function turnBack(w: World, s: number): void {
  const c = w.cols;
  const x = c.wp0x[s]!;
  const y = c.wp0y[s]!;
  c.wp0x[s] = c.destX[s]!;
  c.wp0y[s] = c.destY[s]!;
  c.destX[s] = x;
  c.destY[s] = y;
  orderMove(w, [s], x, y);
  c.repath[s] = RESUME_TICKS;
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
  // Ships and land units each go their own way: ships to the water nearest the point, without formation (decision 0069).
  const ships = slots.filter((s) => isShip(w, s));
  if (ships.length > 0) {
    if (ships.length < slots.length) commandMove(w, slots.filter((s) => !isShip(w, s)), x, y, attackMove, queue, formation);
    moveGroup(w, ships, x, y, attackMove, queue, -1);
    return;
  }
  moveGroup(w, slots, x, y, attackMove, queue, formation);
}

/** commandMove for one kind of ground; formation -1 lines nobody up. */
function moveGroup(w: World, slots: readonly number[], x: Fx, y: Fx, attackMove: boolean, queue: boolean, formation: number): void {
  const c = w.cols;
  const n = slots.length;
  const destX = new Array<Fx>(n).fill(x);
  const destY = new Array<Fx>(n).fill(y);
  const goal = n >= 2 && formation >= 0 ? goalTile(w, x, y) : -1;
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
 * Re-forms the soldiers among `slots`, and the clergy with them, in another formation (decision 0063).
 * The group heads for the middle of where its orders end: a marching group
 * re-forms on the way to its goal (queued waypoints give way to the last
 * one), a standing group where it stands, keeping its facing.
 */
export function commandFormation(w: World, slots: readonly number[], formation: number): void {
  const c = w.cols;
  // Those who hold their ground or patrol keep to that; the formation serves their next order (decision 0091).
  const free = slots.filter((s) => c.order[s] !== ORDER_HOLD && c.order[s] !== ORDER_PATROL);
  const soldiers = free.filter((s) => isSoldier(w, s));
  if (soldiers.length < 2 || !FORMATIONS[formation]) return;
  const group = free.filter((s) => isSoldier(w, s) || marchesWithArmy(c.kind[s]!));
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
  commandMove(w, group, floorDiv(sumX, soldiers.length), floorDiv(sumY, soldiers.length), attackMove, false, formation);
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
  const building = (c.mask[t]! & C_BUILDING) !== 0;
  const escorts: number[] = [];
  let attackers = 0;
  for (const s of slots) {
    const k = UNIT_KINDS[c.kind[s]!];
    if (marchesWithArmy(c.kind[s]!)) escorts.push(s);
    if ((k?.attack ?? 0) === 0) continue;
    // Rams and trebuchets take no order against a unit (decision 0072).
    if (k?.buildingsOnly && !building) continue;
    clearOrders(w, s);
    c.order[s] = ORDER_ATTACK;
    c.target[s] = target;
    if (!isShip(w, s)) attackers++;
  }
  // The unarmed go along with those who attack on land.
  if (attackers > 0 && escorts.length > 0) moveGroup(w, escorts, c.posX[t]!, c.posY[t]!, true, false, -1);
  return true;
}

/** Whether a side is at war with any player. */
function hasWar(w: World, side: number): boolean {
  for (let p = 0; p < w.playerCount; p++) if (atWar(w.sides, side, p)) return true;
  return false;
}

/** Whether the unit at `s` fights back: soldiers, heroes and officers do; citizens, scouts and the clergy do not. */
function isArmed(w: World, s: number): boolean {
  const role = UNIT_KINDS[w.cols.kind[s]!]?.role;
  return isUnit(w, s) && (role === 'military' || role === 'police');
}

/** Whether a soldier of the same side close to the unit at `s` struck a moment ago. */
function comradeFighting(w: World, s: number): boolean {
  const c = w.cols;
  const reach = ESCORT_TILES * FX_ONE;
  for (let o = 0; o < w.entities.highWater; o++) {
    if (!isUnit(w, o) || c.owner[o] !== c.owner[s] || c.cooldown[o] === 0) continue;
    const k = UNIT_KINDS[c.kind[o]!];
    if (k?.role === 'military' && !k.naval && dist2(c.posX[s]!, c.posY[s]!, c.posX[o]!, c.posY[o]!) <= reach * reach) return true;
  }
  return false;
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
 * Nearest enemy of `player` within `radius` of (x, y): those who fight back
 * first, then other units, then buildings (when allowed). Ties go to the
 * lower slot. Returns -1 if none.
 */
function nearestEnemy(w: World, g: Grid, player: number, x: Fx, y: Fx, radius: Fx, buildings: boolean, ships = true): number {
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
        if (!ships && !building && isShip(w, s)) continue;
        let d: number;
        if (building) {
          const e = distanceToFootprint(w, s, x, y);
          d = e * e;
        } else d = dist2(x, y, c.posX[s]!, c.posY[s]!);
        if (d > r2) continue;
        const score = building ? d + BUILDING_PENALTY : isArmed(w, s) ? d : d + UNARMED_PENALTY;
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
 * fell; the killer is credited with its price (score). A city-state's loss
 * earns nothing: its guards come back, so they would be points without end
 * (decision 0093).
 */
export function dealDamage(w: World, killer: number, attack: number, bonus: Partial<Record<TargetClass, number>>, t: number): boolean {
  const c = w.cols;
  let dmg = floorDiv(attack * bonusAgainst(bonus, targetClass(w, t)), 1000);
  if (dmg <= 0) return false;
  // Armor from upgrades (decision 0050) takes some off; a hit always does at least 1.
  // A hero nearby takes a little more (decision 0076), or clergy (decision 0084): the larger of the two.
  if ((c.mask[t]! & C_UNIT) !== 0) dmg = Math.max(1, dmg - unitArmor(w, c.owner[t]!, c.kind[t]!) - Math.max(inHeroAura(w, t) ? HERO.auraArmor : 0, clergyArmor(w, t)));
  c.hp[t] = c.hp[t]! - dmg;
  if (c.hp[t]! > 0) return false;
  if (killer >= 0 && killer < w.playerCount && !isStateSide(w, c.owner[t]!)) {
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
  takeLoot(w, killer, t);
  removeBuilding(w, handleOf(w.entities, t));
  return true;
}

/** Raiders carry off a share of the price of a finished building they raze (decision 0083). */
function takeLoot(w: World, killer: number, t: number): void {
  if (killer < 0 || killer >= w.playerCount || (w.cols.mask[t]! & C_COMPLETE) === 0) return;
  const share = powerOf(w, killer, 'loot');
  if (share === 0) return;
  const cost = BUILDING_KINDS[w.cols.kind[t]!]?.cost ?? {};
  RESOURCES.forEach((id, r) => {
    const got = floorDiv((cost[id] ?? 0) * share, 1000);
    if (got === 0) return;
    addStockMilli(w.sides, killer, r, got * MILLI);
    w.sides.loot[killer] = w.sides.loot[killer]! + got;
  });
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
  const owner = c.owner[s]!;
  const k = formOf(w, owner, c.kind[s]!)!;
  if (c.cooldown[s]! > 0) c.cooldown[s] = c.cooldown[s]! - 1;
  // A siege engine that is packing up does nothing else (decision 0072).
  if (k.deployTicks && packStep(w, s)) return;
  const order = c.order[s]!;
  // Boarding and unloading are run by the transport system.
  if (order === ORDER_BOARD || order === ORDER_UNLOAD) return;
  const engine = k.unitClass === 'siege';
  const range = engine ? unitRange(w, owner, c.kind[s]!) : k.rangeMilli;

  // Validate the current target.
  let t = -1;
  if (c.target[s] !== 0) {
    if (isAlive(w.entities, c.target[s]!)) t = slotOf(c.target[s]!);
    if (t >= 0 && (!isHostileTo(w, owner, t) || (isBuildingSlot(w, t) && c.hp[t]! <= 0))) t = -1;
    // Rams and trebuchets strike buildings only.
    if (t >= 0 && k.buildingsOnly && !isBuildingSlot(w, t)) t = -1;
    if (t >= 0) {
      if (order === ORDER_ATTACK) {
        if (!isVisible(w, owner, tileOfFx(c.posX[t]!), tileOfFx(c.posY[t]!))) t = -1;
      } else if (order === ORDER_HOLD || (engine && order === ORDER_IDLE)) {
        // Nobody holding ground goes after a target, nor do idle engines (decisions 0091, 0072).
        if (!inReach(w, s, t, range)) t = -1;
      } else if (k.role !== 'police') {
        // Officers are kept inside their city by the police system instead.
        const leash = (k.sightTiles + COMBAT.leashTiles) * FX_ONE;
        if (dist2(c.posX[s]!, c.posY[s]!, c.posX[t]!, c.posY[t]!) > leash * leash) t = -1;
      }
      // An engine on its own leaves a target that came too close for another; under orders it waits.
      if (t >= 0 && engine && order !== ORDER_ATTACK && tooClose(w, s, t, k.minRangeMilli)) t = -1;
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
  // A city-state's guards look for nobody in peace, and never for a building (decision 0093).
  const guard = isStateSide(w, owner);
  const canFight = k.attack > 0 && (!guard || hasWar(w, owner));
  const march = marching(order);
  const auto = ((order === ORDER_IDLE || order === ORDER_HOLD) && k.role === 'military') || march;
  // A soldier at work on a building or after a citizen by its own choice turns to the enemy who can hurt it.
  const distracted = t >= 0 && auto && !engine && !isArmed(w, t);
  if ((t < 0 || distracted) && canFight && (w.tick + s) % COMBAT.acquireEveryTicks === 0) {
    const reach = reachFx(range) + UNIT_RADIUS;
    if (auto) {
      if (engine) {
        // Engines take buildings first (a Field Gun troops), and when idle look only as far as they reach (decision 0072).
        t = nearestSiegeTarget(w, g, s, march ? k.sightTiles * FX_ONE : reach, march ? 0 : range);
      } else {
        // Swords and spears cannot reach a ship on the water, so they do not go looking for one.
        const found = nearestEnemy(w, g, owner, c.posX[s]!, c.posY[s]!, order === ORDER_HOLD ? reach : k.sightTiles * FX_ONE, march && !guard, k.naval === true || k.rangeMilli >= SHIP_REACH_MILLI);
        if (!distracted || (found >= 0 && isArmed(w, found))) t = found;
      }
      if (t >= 0 && c.target[s] !== handleOf(w.entities, t)) {
        c.target[s] = handleOf(w.entities, t);
        c.repath[s] = 0;
      }
    }
  }

  if (t >= 0) {
    if (inReach(w, s, t, range)) {
      stopMoving(w, s);
      c.repath[s] = 0;
      // Too close for an engine that throws: it waits, helpless.
      if (tooClose(w, s, t, k.minRangeMilli)) return;
      // A trebuchet sets up before it shoots.
      if (k.deployTicks && !setUpStep(w, s)) return;
      if (c.cooldown[s] === 0) {
        c.cooldown[s] = k.attackTicks;
        let damage = auraAttack(w, s, unitAttack(w, owner, c.kind[s]!));
        if (k.closeBonusMilli && inReach(w, s, t, COMBAT.closeMilli)) damage = floorDiv(damage * (1000 + k.closeBonusMilli), 1000);
        if (k.flightTicks) {
          // The shot flies, and lands where the target stands now (systems/siege.ts).
          looseShot(w, owner, c.kind[s]!, damage, c.posX[t]!, c.posY[t]!, c.target[s]!);
          return;
        }
        const hit = engine && isBuildingSlot(w, t) ? siegeDamageOnBuilding(w, owner, damage) : damage;
        // A bombard ship's shell bursts among the enemies around the target (decision 0069).
        if (k.splashTenths && k.splashMilli) splash(w, g, owner, damage, { splashTenths: k.splashTenths, splashMilli: k.splashMilli, bonus: k.bonus }, c.posX[t]!, c.posY[t]!, t);
        if (dealDamage(w, owner, hit, k.bonus, t)) c.target[s] = 0;
      }
    } else if (order !== ORDER_HOLD) {
      chase(w, s, t);
    }
    return;
  }

  // The unarmed wait behind the fighting, and walk on once it is over or has moved away.
  if (order === ORDER_ATTACK_MOVE && marchesWithArmy(c.kind[s]!) && (w.tick + s) % ESCORT_CHECK_TICKS === 0 && comradeFighting(w, s)) {
    stopMoving(w, s);
    c.repath[s] = ESCORT_CHECK_TICKS + 1;
    return;
  }

  // No target: carry on with the order.
  const moving = (c.mask[s]! & C_MOVING) !== 0;
  if (order === ORDER_MOVE) {
    if (!moving) nextWaypoint(w, s);
  } else if (marching(order) && !moving) {
    const next = order === ORDER_PATROL ? turnBack : nextWaypoint;
    if (dist2(c.posX[s]!, c.posY[s]!, c.destX[s]!, c.destY[s]!) <= ARRIVE * ARRIVE) next(w, s);
    else if (c.repath[s]! > 0) c.repath[s] = c.repath[s]! - 1;
    else {
      // Resume after a fight (or retry an unreachable leg now and then).
      orderMove(w, [s], c.destX[s]!, c.destY[s]!);
      c.repath[s] = RESUME_TICKS;
      if ((c.mask[s]! & C_MOVING) === 0) next(w, s);
    }
  } else if (order === ORDER_ATTACK) {
    stopMoving(w, s);
    nextWaypoint(w, s);
  } else if (order === ORDER_EXPLORE && !moving) {
    explore(w, s);
  }
}

/* -------------------------------------------------------------------- siege */

/** Whether `t` is closer to `s` than an engine's minimum reach (decision 0072). */
function tooClose(w: World, s: number, t: number, minMilli: number | undefined): boolean {
  if (!minMilli) return false;
  const c = w.cols;
  const min = reachFx(minMilli);
  if ((c.mask[t]! & C_BUILDING) !== 0) return distanceToFootprint(w, t, c.posX[s]!, c.posY[s]!) < min;
  const r = min + UNIT_RADIUS;
  return dist2(c.posX[s]!, c.posY[s]!, c.posX[t]!, c.posY[t]!) < r * r;
}

/**
 * The target an engine at `s` picks on its own (decision 0072): the nearest
 * building it sees within `radius`, else the nearest unit it may strike; a
 * Field Gun the other way round (decision 0086).
 * Never anything inside its minimum reach, nor a unit for an engine that
 * strikes buildings only. With `reach` > 0, only what it can strike from
 * where it stands. Ties go to the lower slot. Returns -1 if none.
 */
function nearestSiegeTarget(w: World, g: Grid, s: number, radius: Fx, reach: number): number {
  const c = w.cols;
  const k = UNIT_KINDS[c.kind[s]!]!;
  const player = c.owner[s]!;
  const x = c.posX[s]!;
  const y = c.posY[s]!;
  const cell = COMBAT.gridCellTiles;
  const reachCells = Math.floor(radius / FX_ONE / cell) + 1;
  const cx = Math.floor(tileOfFx(x) / cell);
  const cy = Math.floor(tileOfFx(y) / cell);
  const r2 = radius * radius;
  let best = -1;
  let bestScore = 0;
  for (let gy = Math.max(0, cy - reachCells); gy <= Math.min(g.cellsH - 1, cy + reachCells); gy++) {
    for (let gx = Math.max(0, cx - reachCells); gx <= Math.min(g.cellsW - 1, cx + reachCells); gx++) {
      for (let o = g.head[gy * g.cellsW + gx]!; o !== -1; o = g.next[o]!) {
        if (w.entities.alive[o] !== 1 || !atWar(w.sides, player, c.owner[o]!)) continue;
        const building = (c.mask[o]! & C_BUILDING) !== 0;
        if (building ? c.hp[o]! <= 0 : k.buildingsOnly || isSheltered(w, o)) continue;
        let d: number;
        if (building) {
          const e = distanceToFootprint(w, o, x, y);
          d = e * e;
        } else d = dist2(x, y, c.posX[o]!, c.posY[o]!);
        if (d > r2) continue;
        if (tooClose(w, s, o, k.minRangeMilli) || (reach > 0 && !inReach(w, s, o, reach))) continue;
        // An engine reaches further than it sees: it shoots only at what its side can see.
        if (!isVisible(w, player, tileOfFx(c.posX[o]!), tileOfFx(c.posY[o]!))) continue;
        const score = building === (k.troopsFirst === true) ? d + BUILDING_PENALTY : d;
        if (best < 0 || score < bestScore || (score === bestScore && o < best)) {
          best = o;
          bestScore = score;
        }
      }
    }
  }
  return best;
}

/**
 * Lands the shots that come down this tick (decision 0072), in the order they
 * were loosed. A building it was aimed at is always hit; a unit only if it
 * still stands within SIEGE.hitTenths of the landing spot. The blast catches
 * enemy units around the spot either way.
 */
function landShots(w: World, g: Grid): void {
  const shots = w.shots;
  if (shots.length === 0) return;
  const c = w.cols;
  let kept = 0;
  for (let i = 0; i < shots.length; i += SHOT_STRIDE) {
    if (shots[i + SHOT_LAND]! > w.tick) {
      for (let j = 0; j < SHOT_STRIDE; j++) shots[kept + j] = shots[i + j]!;
      kept += SHOT_STRIDE;
      continue;
    }
    const owner = shots[i + SHOT_OWNER]!;
    const k = UNIT_KINDS[shots[i + SHOT_KIND]!]!;
    const damage = shots[i + SHOT_DAMAGE]!;
    const x = shots[i + SHOT_X]!;
    const y = shots[i + SHOT_Y]!;
    const h = shots[i + SHOT_TARGET]!;
    let t = isAlive(w.entities, h) ? slotOf(h) : -1;
    if (t >= 0 && !isHostileTo(w, owner, t)) t = -1;
    if (t >= 0 && isBuildingSlot(w, t)) {
      if (c.hp[t]! <= 0) t = -1;
    } else if (t >= 0) {
      const hit = floorDiv(SIEGE.hitTenths * FX_ONE, 10) + UNIT_RADIUS;
      if (dist2(x, y, c.posX[t]!, c.posY[t]!) > hit * hit) t = -1;
    }
    if (k.splashTenths && k.splashMilli) splash(w, g, owner, damage, { splashTenths: k.splashTenths, splashMilli: k.splashMilli, bonus: k.bonus }, x, y, t);
    if (t >= 0) dealDamage(w, owner, isBuildingSlot(w, t) ? siegeDamageOnBuilding(w, owner, damage) : damage, k.bonus, t);
  }
  shots.length = kept;
}

/** A bombard's blast (decision 0051): enemy units around (x, y), other than `t`, take a share of the damage. */
function splash(w: World, g: Grid, owner: number, damage: number, atk: Pick<EffectiveAttack, 'splashTenths' | 'splashMilli' | 'bonus'>, x: Fx, y: Fx, t: number): void {
  if (atk.splashTenths <= 0 || atk.splashMilli <= 0) return;
  const c = w.cols;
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
  // A Harbor shoots only from the towers its levels raise, all of them in one volley (decision 0069).
  const volley = c.kind[s] === HARBOR_KIND ? harborTowers(w, s) : 1;
  if (volley === 0) return;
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
    splash(w, g, owner, atk.damage * volley, atk, c.posX[t]!, c.posY[t]!, t);
    if (dealDamage(w, owner, atk.damage * volley, atk.bonus, t)) c.target[s] = 0;
  }
}

export function combatSystem(w: World): void {
  const g = buildGrid(w);
  const c = w.cols;
  findHeroes(w);
  findClergy(w);
  landShots(w, g);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1) continue;
    if ((c.mask[s]! & C_UNIT) !== 0) unitCombat(w, g, s);
    else if ((c.mask[s]! & C_BUILDING) !== 0) buildingCombat(w, g, s);
  }
}
