/**
 * Police: every city can have one Police Station with three tiers.
 *
 * In normal times there are no officer entities (patrols are drawn by the
 * renderer). When a city revolts or hostile soldiers come near, real officers
 * spawn at the station. They fight on their own within the city's radius, the
 * player cannot select or command them, and they go back to cosmetic patrols
 * when the event ends. Officers who die return one at a time after a delay.
 */
import { BUILDING_KINDS, POLICE, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, FX_SHIFT } from '../math/fixed.js';
import { spiralPassable, tileCenter } from '../nav/grid.js';
import { orderMove } from '../nav/orders.js';
import { buildingSlot, isBuilding, kindOf } from '../buildings/buildings.js';
import { isCityCentre } from '../buildings/cities.js';
import { atWar, canAfford, pay } from '../sides.js';
import { terracedCost } from '../sides.js';
import { unitSpeed } from '../units/stats.js';
import { despawn, spawnUnit, type World } from '../world.js';

export const OFFICER = unitKindIndex('officer');
export const POLICE_STATION = BUILDING_KINDS.findIndex((b) => b.id === 'police_station');
if (OFFICER < 0 || UNIT_KINDS[OFFICER]!.role !== 'police') throw new Error('content: the officer unit must exist with the police role');

/** The system runs this often (ticks). */
const INTERVAL = 10;
/** Officers with nothing to fight walk back when farther than this from the station. */
const HOME_TILES = 4;

export const POLICE_CODES = ['ok', 'police.notStation', 'police.maxTier', 'police.busy', 'police.cannotAfford'] as const;
export type PoliceCode = (typeof POLICE_CODES)[number];

/** A station's tier index (0-2): upgrades finished so far. */
export function policeLevel(w: World, station: number): number {
  return w.cols.policeLevel[station]!;
}

/** The finished Police Station of a city (by city handle), or -1. */
export function stationOf(w: World, city: Handle): number {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isBuilding(w, s) && c.kind[s] === POLICE_STATION && c.city[s] === city && (c.mask[s]! & C_COMPLETE) !== 0) return s;
  }
  return -1;
}

/** Stability bonus the city's station gives (0 without one). */
export function policeBonus(w: World, city: Handle): number {
  const s = stationOf(w, city);
  return s < 0 ? 0 : POLICE.tiers[policeLevel(w, s)]!.stability;
}

/** Whole-unit price of the next tier, or null at the top tier. */
export function upgradePrice(level: number): number[] | null {
  const next = POLICE.tiers[level + 1];
  return next ? terracedCost(next.upgradeCost, 0, 0) : null;
}

export function checkPoliceUpgrade(w: World, player: number, building: Handle): PoliceCode {
  const b = buildingSlot(w, building);
  const c = w.cols;
  if (b < 0 || c.kind[b] !== POLICE_STATION || c.owner[b] !== player || (c.mask[b]! & C_COMPLETE) === 0) return 'police.notStation';
  const price = upgradePrice(policeLevel(w, b));
  if (!price) return 'police.maxTier';
  if (c.policeTimer[b]! > 0) return 'police.busy';
  return canAfford(w.sides, player, price) ? 'ok' : 'police.cannotAfford';
}

export function upgradePolice(w: World, player: number, building: Handle): void {
  if (checkPoliceUpgrade(w, player, building) !== 'ok') return;
  const b = buildingSlot(w, building);
  pay(w.sides, player, upgradePrice(policeLevel(w, b))!);
  w.cols.policeTimer[b] = POLICE.tiers[policeLevel(w, b) + 1]!.upgradeTicks;
}

function within(w: World, a: number, b: number, tiles: number): boolean {
  const c = w.cols;
  const r = tiles * FX_ONE;
  const dx = c.posX[a]! - c.posX[b]!;
  const dy = c.posY[a]! - c.posY[b]!;
  return dx * dx + dy * dy <= r * r;
}

function isHostileSoldier(w: World, owner: number, s: number): boolean {
  const c = w.cols;
  return w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0 && UNIT_KINDS[c.kind[s]!]?.role === 'military' && atWar(w.sides, owner, c.owner[s]!);
}

function threatened(w: World, city: number): boolean {
  const c = w.cols;
  if (c.revolt[city]! > 0) return true;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isHostileSoldier(w, c.owner[city]!, s) && within(w, s, city, POLICE.radiusTiles)) return true;
  }
  return false;
}

function updateEvents(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & C_COMPLETE) === 0) continue;
    c.cityEvent[s] = c.owner[s]! < w.playerCount && threatened(w, s) ? POLICE.eventGraceTicks : Math.max(0, c.cityEvent[s]! - INTERVAL);
  }
}

/** True while the station's city has an active event, so its officers are on duty. */
export function policeActive(w: World, station: number): boolean {
  const c = w.cols;
  const city = c.city[station]!;
  if (city === 0 || !isAlive(w.entities, city)) return false;
  const cs = slotOf(city);
  return c.owner[cs]! < w.playerCount && c.owner[cs] === c.owner[station] && c.cityEvent[cs]! > 0;
}

function officersOf(w: World, station: Handle): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0 && c.kind[s] === OFFICER && c.city[s] === station) out.push(s);
  }
  return out;
}

/** Officers whose station is gone, unfinished or has changed hands stand down at once. */
function dropOrphans(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || c.kind[s] !== OFFICER) continue;
    const b = buildingSlot(w, c.city[s]!);
    if (b < 0 || c.owner[b] !== c.owner[s] || (c.mask[b]! & C_COMPLETE) === 0) despawn(w, handleOf(w.entities, s));
  }
}

function spawnOfficers(w: World, station: number, n: number): void {
  const c = w.cols;
  const size = kindOf(w, station).size;
  const owner = c.owner[station]!;
  const spots = spiralPassable(w.nav.grid, c.tileX[station]! + Math.floor(size / 2), c.tileY[station]! + size, n, 8);
  for (let i = 0; i < n; i++) {
    const t = spots[i % Math.max(1, spots.length)];
    if (t === undefined) return;
    const x = t % w.map.width;
    const h = spawnUnit(w, { kind: OFFICER, owner, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: unitSpeed(w, owner, OFFICER) });
    if (h !== 0) c.city[slotOf(h)] = handleOf(w.entities, station);
  }
}

/** Nearest hostile soldier inside the city's radius, or -1. Ties go to the lower slot. */
function nearestThreat(w: World, officer: number, city: number): number {
  const c = w.cols;
  const owner = c.owner[officer]!;
  let best = -1;
  let bestD = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isHostileSoldier(w, owner, s) || !within(w, s, city, POLICE.radiusTiles)) continue;
    const dx = c.posX[s]! - c.posX[officer]!;
    const dy = c.posY[s]! - c.posY[officer]!;
    const d = dx * dx + dy * dy;
    if (best < 0 || d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

function direct(w: World, officers: readonly number[], station: number, city: number): void {
  const c = w.cols;
  for (const s of officers) {
    // Keep a live target only while it stays inside the city's radius.
    if (c.target[s] !== 0) {
      if (isAlive(w.entities, c.target[s]!) && within(w, slotOf(c.target[s]!), city, POLICE.radiusTiles)) continue;
      c.target[s] = 0;
      c.repath[s] = 0;
    }
    const t = nearestThreat(w, s, city);
    if (t >= 0) {
      c.target[s] = handleOf(w.entities, t);
      c.repath[s] = 0;
    } else if ((c.mask[s]! & C_MOVING) === 0 && !within(w, s, station, HOME_TILES)) {
      orderMove(w, [s], c.posX[station]!, c.posY[station]! + FX_ONE * 3);
    }
  }
}

function stationStep(w: World, s: number): void {
  const c = w.cols;
  if (c.policeTimer[s]! > 0) {
    c.policeTimer[s] = Math.max(0, c.policeTimer[s]! - INTERVAL);
    if (c.policeTimer[s] === 0) c.policeLevel[s] = c.policeLevel[s]! + 1;
  }
  if (c.policeReturn[s]! > 0) {
    c.policeReturn[s] = Math.max(0, c.policeReturn[s]! - INTERVAL);
    if (c.policeReturn[s] === 0 && c.policeLost[s]! > 0) {
      c.policeLost[s] = c.policeLost[s]! - 1;
      if (c.policeLost[s]! > 0) c.policeReturn[s] = POLICE.officerReturnTicks;
    }
  }
  const handle = handleOf(w.entities, s);
  const officers = officersOf(w, handle);
  if (!policeActive(w, s)) {
    for (const o of officers) despawn(w, handleOf(w.entities, o));
    c.policeOut[s] = 0;
    return;
  }
  if (officers.length < c.policeOut[s]!) {
    c.policeLost[s] = Math.min(255, c.policeLost[s]! + c.policeOut[s]! - officers.length);
    if (c.policeReturn[s] === 0) c.policeReturn[s] = POLICE.officerReturnTicks;
  }
  const want = Math.max(0, POLICE.tiers[policeLevel(w, s)]!.officers - c.policeLost[s]!);
  if (officers.length < want) spawnOfficers(w, s, want - officers.length);
  const onDuty = officersOf(w, handle);
  c.policeOut[s] = onDuty.length;
  direct(w, onDuty, s, slotOf(c.city[s]!));
}

export function policeSystem(w: World): void {
  if (w.tick % INTERVAL !== 0) return;
  updateEvents(w);
  dropOrphans(w);
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isBuilding(w, s) && c.kind[s] === POLICE_STATION && (c.mask[s]! & C_COMPLETE) !== 0) stationStep(w, s);
  }
}
