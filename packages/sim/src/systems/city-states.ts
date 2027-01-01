/**
 * City-states (decision 0093): each a side of its own that no one plays.
 *
 * - They grow with the clock: a new age, more guards, a tower or another
 *   building now and then, all of it only while no enemy is near.
 * - They never attack anyone. Guards stand around the city, go out against
 *   soldiers of a side at war with it that come near, and turn back.
 * - War is declared on them like on a side, and ends by itself after a while
 *   without a fight. Gifts of Wealth raise a side's standing with them; from a
 *   certain standing it is a friend, and has a share of the city's power.
 * - They are taken like any city (systems/capture.ts). A taken one that
 *   breaks away in a revolt is a city-state again (systems/revolt.ts).
 *
 * The system runs once per second, after captures and revolts.
 */
import { BUILDING_KINDS, CITY_STATE, CITY_STATES, RESOURCES, RESOURCE_COUNT, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_COMPLETE, C_MOVING, C_UNIT } from '../ecs/columns.js';
import { handleOf } from '../ecs/entities.js';
import { FX_ONE, FX_SHIFT, floorDiv } from '../math/fixed.js';
import { ANGLE_FULL, fxCos, fxSin } from '../math/trig.js';
import { passable, spiralPassable, tileCenter } from '../nav/grid.js';
import { constructionHp, isBuilding, kindOf, maxHp, spawnBuilding } from '../buildings/buildings.js';
import { seatSlot } from '../buildings/cities.js';
import { MILLI, RELATION_NEUTRAL, RELATION_WIDTH, atWar, pay, setRelation } from '../sides.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { despawn, firstStateSide, isStateSide, rebelSide, spawnUnit, type World } from '../world.js';
import { ORDER_IDLE, commandMove } from './combat.js';
import { popCap, popUsed, release } from './production.js';
import { applyEffects } from './research.js';
import { isFreeState, standingWith, stateCitySlot, statePower, stateTie } from './state-powers.js';
import { isSheltered } from './tasks.js';
import { onBuildingComplete, recomputeTerritory } from './territory.js';

const kindIndex = (id: string): number => {
  const i = BUILDING_KINDS.findIndex((b) => b.id === id);
  if (i < 0) throw new Error(`content: a city-state builds an unknown building ${id}`);
  return i;
};
const soldier = (id: string): number => {
  const i = unitKindIndex(id);
  if (UNIT_KINDS[i]?.role !== 'military') throw new Error(`content: ${id} is no soldier`);
  return i;
};

const CITY_CENTER = BUILDING_KINDS.findIndex((b) => b.category === 'city');
const TOWER = kindIndex('tower');
const TEMPLE = kindIndex('temple');
const BUILDINGS = CITY_STATE.buildings.map((b) => ({ kind: kindIndex(b.id), age: b.age }));
const GUARD_KINDS = CITY_STATE.guardKinds.map((ids) => ids.map(soldier));
const HIRED = CITY_STATE.hired.map(soldier);
const HIRED_FIRST_AGE = CITY_STATE.hiredFirstAge.map(soldier);
const WEALTH = RESOURCES.indexOf('wealth');
const HIRING = CITY_STATES.findIndex((k) => k.power.kind === 'mercenaries');

/** Where the towers and the other buildings go: footprint corners from the middle tile, tried first; the nearest free ground after that. */
const TOWER_SPOTS: readonly (readonly [number, number])[] = [[5, 5], [-6, -6], [5, -6], [-6, 5], [-1, -9]];
const BUILDING_SPOTS: readonly (readonly [number, number])[] = [[9, -1], [-11, -1], [-1, 9], [8, 9], [-11, -10], [9, -9], [-1, -12], [-11, 8], [12, 4], [-13, 4]];
const SPOT_SEARCH = 7;
/** Guards stand on two rings around the centre: how many on the inner one, and the radii in tenths of a tile. */
const INNER_POSTS = 16;
const POST_RADII = [45, CITY_STATE.postTiles * 10] as const;
/** A guard this close to its post (tiles) stands at it. */
const AT_POST = 2;
/** Progress of the wait for a hired soldier when it is over. */
const HIRE_FULL = 30000;
/** Guards are sent to their posts this often. */
const POST_TICKS = 100;

const pair = (a: number, b: number): number => a * RELATION_WIDTH + b;

/* ----------------------------------------------------------------- founding */

/** Which city-states a match has, by index, for its number of places: drawn from the seed without a stream, so nothing else changes with them. */
export function matchCityStates(seed: number, count: number): number[] {
  const order = CITY_STATES.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    let h = Math.imul((seed >>> 0) ^ Math.imul(i + 1, 0x9e3779b1), 0xc2b2ae35);
    h ^= h >>> 15;
    const j = (h >>> 0) % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.slice(0, count);
}

/** Founds the city-states of a new match on the places its map has for them, each with its first guards, tower and buildings. */
export function foundCityStates(w: World, seed: number): void {
  const which = matchCityStates(seed, w.stateSites.length);
  const half = Math.floor(BUILDING_KINDS[CITY_CENTER]!.size / 2);
  w.stateSites.forEach((site, i) => {
    const side = firstStateSide(w) + i;
    w.sides.cityState[side] = which[i]! + 1;
    w.sides.stateHolder[side] = side;
    w.sides.stateCity[side] = spawnBuilding(w, side, CITY_CENTER, site.x - half, site.y - half, { complete: true });
  });
  recomputeTerritory(w);
  for (let side = firstStateSide(w); side <= w.playerCount + w.stateCount; side++) fillCityState(w, side);
}

/** Gives a city-state every building and guard of its age at once: at its founding, and in showcases that begin later. */
export function fillCityState(w: World, side: number): void {
  for (const next of missingBuildings(w, side)) raise(w, side, next, true);
  gather(w, side, Math.max(0, guardsWanted(w, side) - guardSlots(w, side).length));
  standGuard(w, side, guardSlots(w, side));
}

/* ------------------------------------------------------------------- growth */

/** How many guards a city-state keeps in its age. */
export function guardsWanted(w: World, side: number): number {
  return CITY_STATE.guards[w.sides.age[side]!] ?? 0;
}

/** Slots of a city-state's guards, ascending. */
export function guardSlots(w: World, side: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && c.owner[s] === side && (c.mask[s]! & C_UNIT) !== 0) out.push(s);
  return out;
}

interface Wanted {
  readonly kind: number;
  /** Its place among the spots of its sort. */
  readonly nth: number;
}

/** The towers and buildings of its age a city-state is without, in the order it builds them, towers first. */
function missingBuildings(w: World, side: number): Wanted[] {
  const c = w.cols;
  const have = new Map<number, number>();
  for (let s = 0; s < w.entities.highWater; s++) if (isBuilding(w, s) && c.owner[s] === side) have.set(c.kind[s]!, (have.get(c.kind[s]!) ?? 0) + 1);
  const age = w.sides.age[side]!;
  const out: Wanted[] = [];
  for (let nth = have.get(TOWER) ?? 0; nth < CITY_STATE.towers[age]!; nth++) out.push({ kind: TOWER, nth });
  const wanted = new Map<number, number>();
  for (const [i, b] of BUILDINGS.entries()) {
    if (b.age > age) break;
    // The cities of the ancient world build no temple.
    if (b.kind === TEMPLE && !CITY_STATES[w.sides.cityState[side]! - 1]?.religion) continue;
    const n = (wanted.get(b.kind) ?? 0) + 1;
    wanted.set(b.kind, n);
    if ((have.get(b.kind) ?? 0) < n) out.push({ kind: b.kind, nth: i });
  }
  return out;
}

/** Whether a building fits with a lane around it, on the city-state's own land and on nobody's feet. */
function fits(w: World, side: number, tx: number, ty: number, size: number): boolean {
  const { width } = w.map;
  for (let y = ty - 1; y <= ty + size; y++) {
    for (let x = tx - 1; x <= tx + size; x++) {
      if (!passable(w.nav.grid, x, y) || w.territory[y * width + x] !== side) return false;
    }
  }
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0) continue;
    const x = c.posX[s]! >> FX_SHIFT;
    const y = c.posY[s]! >> FX_SHIFT;
    if (x >= tx && y >= ty && x < tx + size && y < ty + size) return false;
  }
  return true;
}

/** Begins (or, at the founding, finishes) a building at its place in the city or on the nearest free ground. False when there is none. */
function raise(w: World, side: number, next: Wanted, complete: boolean): boolean {
  const city = stateCitySlot(w, side);
  const c = w.cols;
  const size = BUILDING_KINDS[next.kind]!.size;
  const spots = next.kind === TOWER ? TOWER_SPOTS : BUILDING_SPOTS;
  const [ox, oy] = spots[next.nth % spots.length]!;
  const x0 = (c.posX[city]! >> FX_SHIFT) + ox;
  const y0 = (c.posY[city]! >> FX_SHIFT) + oy;
  for (let r = 0; r <= SPOT_SEARCH; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !fits(w, side, x0 + dx, y0 + dy, size)) continue;
        return spawnBuilding(w, side, next.kind, x0 + dx, y0 + dy, { complete, city: w.sides.stateCity[side]! }) !== 0;
      }
    }
  }
  return false;
}

/** Adds up to `count` guards beside the city, of the kinds it has fewest of. */
function gather(w: World, side: number, count: number): void {
  const city = stateCitySlot(w, side);
  const c = w.cols;
  const kinds = GUARD_KINDS[w.sides.age[side]!]!;
  const have = kinds.map(() => 0);
  for (const s of guardSlots(w, side)) {
    const i = kinds.indexOf(c.kind[s]!);
    if (i >= 0) have[i]!++;
  }
  const spots = spiralPassable(w.nav.grid, c.posX[city]! >> FX_SHIFT, (c.posY[city]! >> FX_SHIFT) + 3, count, 12);
  for (const t of spots) {
    let least = 0;
    have.forEach((n, i) => {
      if (n < have[least]!) least = i;
    });
    have[least]!++;
    const x = t % w.map.width;
    const kind = kinds[least]!;
    spawnUnit(w, { kind, owner: side, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: unitSpeed(w, side, kind) });
  }
}

/** A second of peace: wounds close, walls are mended, a building goes on, and guards and buildings that are missing come one at a time. */
function grow(w: World, side: number, city: number, guards: readonly number[]): void {
  const c = w.cols;
  const sides = w.sides;
  const handle = handleOf(w.entities, city);
  let building = false;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isBuilding(w, s) || c.owner[s] !== side || c.city[s] !== handle) continue;
    const full = maxHp(w, s);
    if ((c.mask[s]! & C_COMPLETE) !== 0) {
      if (c.hp[s]! < full) c.hp[s] = Math.min(full, c.hp[s]! + Math.max(1, floorDiv(full * CITY_STATE.repairMilli, 1000)));
      continue;
    }
    building = true;
    const need = kindOf(w, s).buildTicks;
    c.progress[s] = Math.min(need, c.progress[s]! + TICK_RATE);
    if (c.progress[s]! < need) c.hp[s] = Math.max(c.hp[s]!, constructionHp(w, s, c.progress[s]!));
    else {
      c.mask[s] = c.mask[s]! | C_COMPLETE;
      c.hp[s] = full;
      onBuildingComplete(w, s);
    }
  }

  if (guards.length >= guardsWanted(w, side)) sides.guardTimer[side] = 0;
  else {
    sides.guardTimer[side] = sides.guardTimer[side]! + TICK_RATE;
    if (sides.guardTimer[side]! >= CITY_STATE.guardTicks) {
      sides.guardTimer[side] = 0;
      gather(w, side, 1);
    }
  }

  sides.rebuildTimer[side] = building ? 0 : Math.min(0xffff, sides.rebuildTimer[side]! + TICK_RATE);
  if (sides.rebuildTimer[side]! >= CITY_STATE.rebuildTicks) {
    sides.rebuildTimer[side] = 0;
    missingBuildings(w, side).some((next) => raise(w, side, next, false));
  }
}

/** Enters the age the clock has come to. Guards that grow stronger with it keep their wounds. */
function growOlder(w: World, side: number): void {
  let age = w.sides.age[side]!;
  while (age + 1 < CITY_STATE.ageTicks.length && w.tick >= CITY_STATE.ageTicks[age + 1]!) age++;
  if (age !== w.sides.age[side]) applyEffects(w, side, [], () => (w.sides.age[side] = age));
}

/* ------------------------------------------------------------------ defence */

function tilesFrom(w: World, a: number, b: number, tiles: number): boolean {
  const c = w.cols;
  const dx = c.posX[a]! - c.posX[b]!;
  const dy = c.posY[a]! - c.posY[b]!;
  const r = tiles * FX_ONE;
  return dx * dx + dy * dy <= r * r;
}

/** Soldiers of sides at war with the city-state near its centre, ships included, ascending. */
function besiegers(w: World, side: number, city: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, side, c.owner[s]!)) continue;
    if (UNIT_KINDS[c.kind[s]!]?.role === 'military' && !isSheltered(w, s) && tilesFrom(w, s, city, CITY_STATE.defenceTiles)) out.push(s);
  }
  return out;
}

/** Whether a side at war with the city-state has soldiers near it now. */
export function isBesieged(w: World, side: number): boolean {
  return isFreeState(w, side) && besiegers(w, side, stateCitySlot(w, side)).length > 0;
}

/** Sends guards against the enemy nearest the city: some for each enemy, never more than those that are free. Those already fighting count. */
function sally(w: World, city: number, guards: readonly number[], enemies: readonly number[]): void {
  const c = w.cols;
  const ashore = enemies.filter((s) => !UNIT_KINDS[c.kind[s]!]!.naval);
  if (ashore.length === 0) return;
  const gap = (a: number, b: number): number => {
    const dx = c.posX[a]! - c.posX[b]!;
    const dy = c.posY[a]! - c.posY[b]!;
    return dx * dx + dy * dy;
  };
  const nearest = (from: number): number => ashore.reduce((best, s) => (gap(s, from) < gap(best, from) ? s : best));
  const at = nearest(city);
  const free = guards.filter((s) => c.target[s] === 0 && (c.order[s] === ORDER_IDLE || (c.mask[s]! & C_MOVING) === 0));
  const out = guards.length - free.length;
  const more = Math.min(free.length, CITY_STATE.sallyBase + CITY_STATE.sallyPerEnemy * ashore.length - out);
  if (more <= 0) return;
  const going = [...free].sort((a, b) => gap(a, at) - gap(b, at) || a - b).slice(0, more).sort((a, b) => a - b);
  commandMove(w, going, c.posX[at]!, c.posY[at]!, true, false);
}

/** The posts around a city for so many guards: open tiles on two rings, in order. */
function posts(w: World, city: number, count: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  const rings = [Math.min(INNER_POSTS, count), Math.max(0, count - INNER_POSTS)];
  rings.forEach((n, ring) => {
    for (let i = 0; i < n; i++) {
      const angle = floorDiv(ANGLE_FULL * i, n);
      const x = (c.posX[city]! + floorDiv(fxCos(angle) * POST_RADII[ring]!, 10)) >> FX_SHIFT;
      const y = (c.posY[city]! + floorDiv(fxSin(angle) * POST_RADII[ring]!, 10)) >> FX_SHIFT;
      const t = spiralPassable(w.nav.grid, x, y, 4, 3).find((p) => !out.includes(p));
      if (t !== undefined) out.push(t);
    }
  });
  return out;
}

/** Sends every guard that is not at a post to the nearest one nobody has. */
function standGuard(w: World, side: number, guards: readonly number[]): void {
  const c = w.cols;
  const { width } = w.map;
  const free = posts(w, stateCitySlot(w, side), Math.max(guards.length, guardsWanted(w, side)));
  const gap = (x: number, y: number, t: number): number => {
    const dx = tileCenter(t % width) - x;
    const dy = tileCenter(Math.floor(t / width)) - y;
    return dx * dx + dy * dy;
  };
  const near = AT_POST * AT_POST * FX_ONE * FX_ONE;
  const take = (x: number, y: number, within: number): number => {
    let best = -1;
    free.forEach((t, i) => {
      if (gap(x, y, t) <= within && (best < 0 || gap(x, y, t) < gap(x, y, free[best]!))) best = i;
    });
    return best < 0 ? -1 : free.splice(best, 1)[0]!;
  };
  const away: number[] = [];
  for (const s of guards) {
    if (c.target[s] !== 0) continue;
    const moving = c.order[s] !== ORDER_IDLE;
    if (take(moving ? c.destX[s]! : c.posX[s]!, moving ? c.destY[s]! : c.posY[s]!, near) < 0) away.push(s);
  }
  for (const s of away) {
    const t = take(c.posX[s]!, c.posY[s]!, Number.MAX_SAFE_INTEGER);
    if (t < 0) return;
    commandMove(w, [s], tileCenter(t % width), tileCenter(Math.floor(t / width)), false, false);
  }
}

/** Guards that went too far turn back at once, whatever they are after. */
function callBack(w: World, city: number, guards: readonly number[]): void {
  const c = w.cols;
  for (const s of guards) if (!tilesFrom(w, s, city, CITY_STATE.returnTiles)) commandMove(w, [s], c.posX[city]!, c.posY[city]!, false, false);
}

/** War with a side goes on while its soldiers come near, and is over after a while without them. */
function countCalm(w: World, side: number, enemies: readonly number[]): void {
  const { calm, relation } = w.sides;
  for (let p = 0; p < w.playerCount; p++) {
    const i = pair(side, p);
    if (!atWar(w.sides, side, p)) continue;
    calm[i] = enemies.some((s) => w.cols.owner[s] === p) ? 0 : Math.min(0xffff, calm[i]! + TICK_RATE);
    if (calm[i]! < CITY_STATE.calmTicks) continue;
    calm[i] = 0;
    if (relation[i] !== RELATION_NEUTRAL) setRelation(w.sides, side, p, RELATION_NEUTRAL);
  }
}

/* ---------------------------------------------------------------- standing */

export const GIFT_CODES = ['ok', 'gift.notFree', 'gift.atWar', 'gift.wait', 'gift.full', 'gift.cannotAfford'] as const;
export type GiftCode = (typeof GIFT_CODES)[number];

/** What a gift to a city-state costs now, whole units per resource. */
export function giftPrice(w: World, side: number): number[] {
  const price = new Array<number>(RESOURCE_COUNT).fill(0);
  price[WEALTH] = CITY_STATE.giftWealth[w.sides.age[side]!] ?? 0;
  return price;
}

/** Why a side cannot send a city-state a gift, or 'ok'. */
export function checkGift(w: World, player: number, side: number): GiftCode {
  if (!Number.isInteger(side) || !isStateSide(w, side) || !isFreeState(w, side)) return 'gift.notFree';
  if (atWar(w.sides, player, side)) return 'gift.atWar';
  if (w.sides.giftWait[pair(player, side)]! > 0) return 'gift.wait';
  if (standingWith(w, player, side) >= 100) return 'gift.full';
  return giftPrice(w, side).some((v, r) => w.sides.stock[player * RESOURCE_COUNT + r]! < v * MILLI) ? 'gift.cannotAfford' : 'ok';
}

function setStanding(w: World, player: number, side: number, value: number): void {
  const v = Math.min(100, Math.max(-100, value));
  w.sides.relationScore[pair(player, side)] = v;
  w.sides.relationScore[pair(side, player)] = v;
}

export function sendGift(w: World, player: number, side: number): void {
  if (checkGift(w, player, side) !== 'ok') return;
  pay(w.sides, player, giftPrice(w, side));
  setStanding(w, player, side, standingWith(w, player, side) + CITY_STATE.giftStanding);
  w.sides.giftWait[pair(player, side)] = CITY_STATE.giftTicks;
}

/** What war does to a side's standing with a city-state; the war itself is declared in diplomacy.ts. */
export function offend(w: World, player: number, side: number): void {
  setStanding(w, player, side, Math.min(standingWith(w, player, side), CITY_STATE.warStanding));
  w.sides.calm[pair(side, player)] = 0;
}

/** Good and bad memories fade. */
function fade(w: World, side: number): void {
  for (let p = 0; p < w.playerCount; p++) {
    const wait = pair(p, side);
    w.sides.giftWait[wait] = Math.max(0, w.sides.giftWait[wait]! - TICK_RATE);
    if (w.tick % CITY_STATE.fadeTicks !== 0 || atWar(w.sides, p, side)) continue;
    const v = standingWith(w, p, side);
    if (v !== 0) setStanding(w, p, side, v - Math.sign(v));
  }
}

/* ---------------------------------------------------------- changing hands */

/** The city has a new master: its guards go their way, and it has no wars or friends of its own any more. Free again, half of its guards gather at once. */
function changeHands(w: World, side: number, holder: number): void {
  const c = w.cols;
  w.sides.stateHolder[side] = holder;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0) continue;
    const rebel = holder === side && c.owner[s] === rebelSide(w) && c.city[s] === w.sides.stateCity[side];
    if (c.owner[s] === side || rebel) despawn(w, handleOf(w.entities, s));
  }
  for (let p = 0; p < w.playerCount; p++) {
    setRelation(w.sides, side, p, RELATION_NEUTRAL);
    setStanding(w, p, side, 0);
    w.sides.calm[pair(side, p)] = 0;
  }
  w.sides.guardTimer[side] = 0;
  w.sides.rebuildTimer[side] = 0;
  if (holder === side) gather(w, side, floorDiv(guardsWanted(w, side) * CITY_STATE.freedGuardsMilli, 1000));
}

/* ------------------------------------------------- powers with a clock */

/** Hired soldiers come to the holder's city, or to a friend's seat, when there is room for them. A friend waits longer, by its share. */
function hire(w: World, player: number, side: number): void {
  const every = CITY_STATES[HIRING]!.power.amount;
  const { hireTimer, hired, age } = w.sides;
  const tie = stateTie(w, player, side);
  if (tie === 'none') {
    hireTimer[player] = 0;
    return;
  }
  // Counted in thousandths of the wait, so a share of it is exact enough.
  hireTimer[player] = Math.min(HIRE_FULL, hireTimer[player]! + floorDiv(statePower(w, player, 'mercenaries') * TICK_RATE * HIRE_FULL, every * every));
  if (hireTimer[player]! < HIRE_FULL) return;
  const kinds = age[player]! === 0 ? HIRED_FIRST_AGE : HIRED;
  const kind = kinds[hired[player]! % kinds.length]!;
  if (popUsed(w, player) + UNIT_KINDS[kind]!.pop > popCap(w, player)) return;
  const at = tie === 'holder' ? stateCitySlot(w, side) : seatSlot(w, player);
  if (at < 0) return;
  hireTimer[player] = 0;
  hired[player] = (hired[player]! + 1) & 0xffff;
  release(w, at, kind, 1);
}

/** Buildings gain or lose hit points with the power of a walled city; full ones stay full. */
function wall(w: World, player: number): void {
  const now = statePower(w, player, 'walls');
  if (now !== w.sides.stateWalls[player]) applyEffects(w, player, [], () => (w.sides.stateWalls[player] = now));
}

/** Soldiers on their side's own land, out of battle, heal with the power of the quarantine. */
function quarantine(w: World): void {
  const c = w.cols;
  const share = Array.from({ length: w.playerCount }, (_, p) => statePower(w, p, 'quarantine'));
  if (share.every((v) => v === 0)) return;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0) continue;
    const owner = c.owner[s]!;
    const heal = share[owner] ?? 0;
    const k = UNIT_KINDS[c.kind[s]!];
    if (heal === 0 || k?.role !== 'military' || k.naval || k.unitClass === 'siege' || c.target[s] !== 0 || c.cooldown[s] !== 0) continue;
    if (w.territory[(c.posY[s]! >> FX_SHIFT) * w.map.width + (c.posX[s]! >> FX_SHIFT)] !== owner) continue;
    const full = unitMaxHp(w, owner, c.kind[s]!);
    if (c.hp[s]! < full) c.hp[s] = Math.min(full, c.hp[s]! + Math.max(1, floorDiv(full * heal, 1000)));
  }
}

/* ------------------------------------------------------------------- system */

export function cityStateSystem(w: World): void {
  if (w.stateCount === 0 || w.tick % TICK_RATE !== 0) return;
  for (let side = firstStateSide(w); side <= w.playerCount + w.stateCount; side++) {
    const city = stateCitySlot(w, side);
    if (city < 0) continue;
    growOlder(w, side);
    const holder = w.cols.owner[city]!;
    if (holder !== w.sides.stateHolder[side]) changeHands(w, side, holder);
    if (holder !== side) continue;
    fade(w, side);
    const enemies = besiegers(w, side, city);
    countCalm(w, side, enemies);
    const guards = guardSlots(w, side);
    callBack(w, city, guards);
    if (enemies.length > 0) {
      sally(w, city, guards, enemies);
      continue;
    }
    grow(w, side, city, guards);
    if ((w.tick / TICK_RATE + side) % (POST_TICKS / TICK_RATE) === 0) standGuard(w, side, guardSlots(w, side));
  }
  const hiring = w.sides.cityState.indexOf(HIRING + 1);
  for (let p = 0; p < w.playerCount; p++) {
    if (hiring >= 0) hire(w, p, hiring);
    wall(w, p);
  }
  quarantine(w);
}
