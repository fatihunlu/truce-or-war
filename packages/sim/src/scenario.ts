/**
 * Match setup helpers shared by the Worker, the headless runner and tests.
 */
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, ECONOMY, POLICE, RESOURCES, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { FX_ONE, fxFromInt, fxFromRatio, type Fx } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { passable, spiralPassable, tileCenter } from './nav/grid.js';
import { fxLength } from './math/isqrt.js';
import { buildingKindIndex, maxHp, spawnBuilding } from './buildings/buildings.js';
import { HARBOR_KIND, harborBoats } from './systems/harbor.js';
import { startFishing } from './systems/fishing.js';
import { embark } from './systems/transport.js';
import { checkPlacement } from './buildings/placement.js';
import { captureCity } from './systems/capture.js';
import { MILLI, RELATION_WAR, setRelation } from './sides.js';
import { unitSpeed } from './units/stats.js';
import { C_BUILDING, C_CAPITAL, C_CARRIED } from './ecs/columns.js';
import { handleOf, slotOf } from './ecs/entities.js';
import { recomputeTerritory } from './systems/territory.js';
import { spawnUnit, type World } from './world.js';
import { commandExplore, commandMove } from './systems/combat.js';
import { applyEffects } from './systems/research.js';

/** Speed of a unit kind in Q16.16 tiles per tick. */
export function kindSpeed(kind: number): Fx {
  const k = UNIT_KINDS[kind];
  return k ? fxFromRatio(k.speedMilli, 1000 * TICK_RATE) : 0;
}

/** Kinds a stress spawn may use: anything a building can train (no rebels or officers). */
const STRESS_KINDS = UNIT_KINDS.flatMap((k, i) => (k.role !== 'police' && k.id !== 'rebel' ? [i] : []));

/**
 * Spawns `perSide` units of mixed kinds on open tiles around each side's
 * start. Uses the `spawn` stream, so it is part of the deterministic setup.
 * Returns handles per side.
 */
export function spawnStartingUnits(w: World, perSide: number, radius = 14): number[][] {
  const out: number[][] = [];
  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p] ?? { x: Math.trunc(w.map.width / 2), y: Math.trunc(w.map.height / 2) };
    const handles: number[] = [];
    for (let i = 0; i < perSide; i++) {
      let x = s.x;
      let y = s.y;
      for (let tries = 0; tries < 64; tries++) {
        x = s.x + rngRange(w.rng, 'spawn', -radius, radius);
        y = s.y + rngRange(w.rng, 'spawn', -radius, radius);
        if (passable(w.nav.grid, x, y)) break;
      }
      const kind = STRESS_KINDS[rngInt(w.rng, 'spawn', STRESS_KINDS.length)]!;
      // Spread within the tile so units do not start stacked.
      const ox = rngInt(w.rng, 'spawn', 0x10000);
      const oy = rngInt(w.rng, 'spawn', 0x10000);
      const h = spawnUnit(w, { kind, owner: p, x: fxFromInt(x) + ox, y: fxFromInt(y) + oy, speed: kindSpeed(kind) });
      if (h !== 0) handles.push(h);
    }
    out.push(handles);
  }
  return out;
}

const CITY_CENTRE = BUILDING_KINDS.findIndex((b) => b.category === 'city');

/**
 * Standard start: a finished capital centred on each side's start tile,
 * territory claimed, and the configured starting units around it.
 * Returns the starting unit handles per side.
 */
export function setupBases(w: World): number[][] {
  const size = BUILDING_KINDS[CITY_CENTRE]!.size;
  const out: number[][] = [];
  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p];
    if (!s) {
      out.push([]);
      continue;
    }
    const half = Math.floor(size / 2);
    const h = spawnBuilding(w, p, CITY_CENTRE, s.x - half, s.y - half, { complete: true });
    if (h !== 0) w.cols.mask[slotOf(h)] = w.cols.mask[slotOf(h)]! | C_CAPITAL;
  }
  recomputeTerritory(w);

  for (let p = 0; p < w.playerCount; p++) {
    const s = w.terrain.starts[p];
    const handles: number[] = [];
    if (s) {
      const kinds = Object.entries(ECONOMY.startingUnits).flatMap(([id, n]) => new Array<number>(n).fill(unitKindIndex(id)));
      // Open tiles nearest the capital, skipping its own footprint (blocked).
      const spots = spiralPassable(w.nav.grid, s.x, s.y + 3, kinds.length, 12);
      kinds.forEach((kind, i) => {
        const t = spots[i % Math.max(1, spots.length)];
        if (t === undefined) return;
        const x = t % w.map.width;
        const y = (t - x) / w.map.width;
        const h = spawnUnit(w, { kind, owner: p, x: tileCenter(x), y: tileCenter(y), speed: kindSpeed(kind) });
        if (h === 0) return;
        handles.push(h);
        if (UNIT_KINDS[kind]!.role === 'scout') commandExplore(w, slotOf(h));
      });
    }
    out.push(handles);
  }
  return out;
}

function spawnGroup(w: World, owner: number, kind: number, tx: number, ty: number, n: number): number[] {
  const out: number[] = [];
  for (const t of spiralPassable(w.nav.grid, tx, ty, n, 10)) {
    const x = t % w.map.width;
    const h = spawnUnit(w, { kind, owner, x: tileCenter(x), y: tileCenter((t - x) / w.map.width), speed: unitSpeed(w, owner, kind) });
    if (h !== 0) out.push(slotOf(h));
  }
  return out;
}

/** Stock the scenario gives side 0, so the choice is police or army and not whether anything is affordable. */
const SCENARIO_STOCK: Readonly<Record<string, number>> = { food: 1500, timber: 1500, metal: 600, knowledge: 200, wealth: 800, culture: 200 };

/**
 * The owner's M4 test: side 0 has just conquered a city from side 1 and holds
 * it at low stability while a border war goes on. Enemy soldiers march on the
 * city. The player has an army at the capital and a few citizens in the city,
 * and must choose between soldiers, police and culture. Returns the city slot.
 */
export function setupUnrestScenario(w: World): number {
  const CITY = buildingKindIndex('city_center');
  const home = w.terrain.starts[0];
  const foe = w.terrain.starts[1];
  if (!home || !foe) throw new Error('scenario: needs two starts');
  RESOURCES.forEach((r, i) => (w.sides.stock[i] = (SCENARIO_STOCK[r] ?? 0) * MILLI));
  // A spot inside side 0's borders, toward the enemy, far enough from the capital.
  const towardX = Math.sign(foe.x - home.x);
  const towardY = Math.sign(foe.y - home.y);
  let spot: [number, number] | null = null;
  for (let r = 13; r <= 15 && !spot; r++) {
    for (const [dx, dy] of [[towardX, towardY], [towardX, 0], [0, towardY], [-towardX, towardY], [towardX, -towardY], [-towardX, 0], [0, -towardY], [-towardX, -towardY]] as const) {
      const x = home.x + dx * r - 1;
      const y = home.y + dy * r - 1;
      if (checkPlacement(w, 0, CITY, x, y).code === 'ok') {
        spot = [x, y];
        break;
      }
    }
  }
  if (!spot) throw new Error('scenario: no room for the conquered city');
  const handle = spawnBuilding(w, 1, CITY, spot[0], spot[1], { complete: true });
  const city = slotOf(handle);
  recomputeTerritory(w);
  captureCity(w, city, 0);
  w.cols.hp[city] = BUILDING_KINDS[CITY]!.hp;
  setRelation(w.sides, 0, 1, RELATION_WAR);
  const cx = spot[0] + 1;
  const cy = spot[1] + 1;
  spawnGroup(w, 0, unitKindIndex('citizen'), cx, cy + 3, 5);
  spawnGroup(w, 0, unitKindIndex('spearman'), home.x + 3, home.y + 5, 8);
  spawnGroup(w, 0, unitKindIndex('archer'), home.x - 3, home.y + 5, 4);
  const foes = spawnGroup(w, 1, unitKindIndex('spearman'), cx + towardX * 22, cy + towardY * 22, 10);
  if (foes.length > 0) commandMove(w, foes, w.cols.posX[city]!, w.cols.posY[city]!, true, false);
  return handleOf(w.entities, city) === handle ? city : -1;
}

/** Buildings the watch showcase puts around each capital, nearest first, as (kind id, tiles from the capital's centre). */
const WATCH_TOWN: readonly (readonly [string, number, number])[] = [
  ['police_station', 3, 3], ['market', -5, 3], ['library', 4, -5], ['barracks', -5, -5], ['farm', 0, 6],
];

/**
 * The city watch showcase (decision 0053): side p starts in age p (mod the
 * ages there are), with a finished top-tier Guardhouse and a few buildings
 * around its capital, so every age's guards and Guardhouse can be seen.
 */
export function setupWatchScenario(w: World): void {
  const CITY = buildingKindIndex('city_center');
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a <= p % AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    const home = w.terrain.starts[p];
    if (!home) continue;
    let city = 0;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && w.cols.kind[s] === CITY && w.cols.owner[s] === p && (w.cols.mask[s]! & C_BUILDING) !== 0) city = handleOf(w.entities, s);
    }
    for (const [id, dx, dy] of WATCH_TOWN) {
      const kind = buildingKindIndex(id);
      const size = BUILDING_KINDS[kind]!.size;
      // The spot asked for, or the nearest free one around it.
      for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [2, 0], [0, 2], [-2, 0], [0, -2], [2, 2]] as const) {
        const tx = home.x + dx + ox - Math.floor(size / 2);
        const ty = home.y + dy + oy - Math.floor(size / 2);
        if (checkPlacement(w, p, kind, tx, ty).code !== 'ok') continue;
        const h = spawnBuilding(w, p, kind, tx, ty, { complete: true, city });
        if (id === 'police_station' && h !== 0) w.cols.policeLevel[slotOf(h)] = POLICE.tiers.length - 1;
        break;
      }
    }
  }
}

/** Stock for the guided first match, so every lesson can be afforded straight away. */
const TUTORIAL_STOCK: Readonly<Record<string, number>> = { food: 900, timber: 1200, metal: 100, knowledge: 0, wealth: 400, culture: 0 };

/** The guided first match: only the learner's stock differs from a normal start. */
export function setupTutorial(w: World): void {
  RESOURCES.forEach((r, i) => (w.sides.stock[i] = (TUTORIAL_STOCK[r] ?? 0) * MILLI));
}

/** Stock the sea scenario gives every side, so a Harbor level or Sea Trade can be started at once. */
const SEA_STOCK: Readonly<Record<string, number>> = { food: 600, timber: 900, metal: 300, knowledge: 200, wealth: 900, culture: 0 };

/** The spot for a Harbor nearest a start, on the shore, or null. */
function harborSpot(w: World, p: number, x: number, y: number): [number, number] | null {
  for (let r = 3; r <= 22; r++) {
    for (let ty = y - r; ty <= y + r; ty++) {
      for (let tx = x - r; tx <= x + r; tx++) {
        if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) === r && checkPlacement(w, p, HARBOR_KIND, tx, ty).code === 'ok') return [tx, ty];
      }
    }
  }
  return null;
}

/**
 * The sea showcase (decision 0069), for a sea land such as Sapphire Isles:
 * every side gets a finished Harbor on its shore, side 0 at the top level and
 * each next side one level lower, with its fishing boats at work, two archer
 * galleys, a gunship and a transport with three soldiers aboard.
 */
export function setupHarborScenario(w: World): void {
  const CITY = buildingKindIndex('city_center');
  const levels = BUILDING_UPGRADES['harbor']![0]!.levels.length;
  const ship = (p: number, kind: number, tile: number): number => {
    const x = tile % w.map.width;
    return slotOf(spawnUnit(w, { kind, owner: p, x: tileCenter(x), y: tileCenter((tile - x) / w.map.width), speed: unitSpeed(w, p, kind) }));
  };
  for (let p = 0; p < w.playerCount; p++) {
    RESOURCES.forEach((r, i) => (w.sides.stock[p * RESOURCES.length + i] = (SEA_STOCK[r] ?? 0) * MILLI));
    const home = w.terrain.starts[p];
    if (!home) continue;
    let city = 0;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && w.cols.kind[s] === CITY && w.cols.owner[s] === p && (w.cols.mask[s]! & C_BUILDING) !== 0) city = handleOf(w.entities, s);
    }
    const spot = harborSpot(w, p, home.x, home.y);
    if (!spot) continue;
    const harbor = spawnBuilding(w, p, HARBOR_KIND, spot[0], spot[1], { complete: true, city });
    const b = slotOf(harbor);
    // As if its works were done: the Harbor Works path (index 0) at this level.
    w.cols.upTier[b] = Math.max(0, levels - p);
    if (w.cols.upTier[b]! > 0) w.cols.upPath[b] = 1;
    w.cols.hp[b] = maxHp(w, b);
    // The fleet rides at anchor off the Harbor, the boats head out to the shoals.
    const size = BUILDING_KINDS[HARBOR_KIND]!.size;
    const water = spiralPassable(w.nav.sea, spot[0] + (size >> 1), spot[1] + (size >> 1), 12, 12);
    if (water.length < 6) continue;
    for (let i = 0; i < harborBoats(w, b); i++) startFishing(w, ship(p, unitKindIndex('fishing_boat'), water[i % water.length]!), harbor);
    ship(p, unitKindIndex('archer_ship'), water[water.length - 1]!);
    ship(p, unitKindIndex('archer_ship'), water[water.length - 2]!);
    ship(p, unitKindIndex('bombard_ship'), water[water.length - 3]!);
    const t = ship(p, unitKindIndex('transport_ship'), water[water.length - 4]!);
    const spear = unitKindIndex('spearman');
    for (const tile of spiralPassable(w.nav.grid, home.x + 3, home.y + 3, 3)) {
      const s = slotOf(spawnUnit(w, { kind: spear, owner: p, x: tileCenter(tile % w.map.width), y: tileCenter(Math.floor(tile / w.map.width)), speed: unitSpeed(w, p, spear) }));
      embark(w, s, t);
      if ((w.cols.mask[s]! & C_CARRIED) === 0) throw new Error('scenario: could not board');
    }
  }
  recomputeTerritory(w);
}

/** Stock the siege showcase gives side 0, so more engines and the Workshop's levels can be had at once. */
const SIEGE_STOCK: Readonly<Record<string, number>> = { food: 800, timber: 1500, metal: 900, knowledge: 300, wealth: 900, culture: 0 };

/** The capital slot of side `p`, or -1. */
function capitalOf(w: World, p: number): number {
  const CITY = buildingKindIndex('city_center');
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && w.cols.kind[s] === CITY && w.cols.owner[s] === p && (w.cols.mask[s]! & C_BUILDING) !== 0) return s;
  }
  return -1;
}

/** Places a finished building of `kind` for side `p` at the free spot nearest (x, y); returns its slot or -1. */
function placeNear(w: World, p: number, kind: number, x: number, y: number, city: number): number {
  const half = Math.floor(BUILDING_KINDS[kind]!.size / 2);
  for (let r = 0; r <= 6; r++) {
    for (let ty = y - r; ty <= y + r; ty++) {
      for (let tx = x - r; tx <= x + r; tx++) {
        if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) !== r || checkPlacement(w, p, kind, tx - half, ty - half).code !== 'ok') continue;
        const h = spawnBuilding(w, p, kind, tx - half, ty - half, { complete: true, city });
        return h === 0 ? -1 : slotOf(h);
      }
    }
  }
  return -1;
}

/**
 * The siege showcase (decision 0072): side 0 is in the Gunpowder age with a
 * top-level Siege Workshop at home, and a siege column (two of each engine
 * but the cannon, one Siege Cannon, and an escort) halfway to side 1, at war
 * with it. Side 1 holds a tower and a barracks before its capital, and a few
 * spearmen. The column marches on the field 13 tiles before side 1's capital:
 * on the way its engines bring down the outworks, then the capital, which waits
 * for the player's soldiers to take it. Returns the column's slots.
 */
export function setupSiegeScenario(w: World): number[] {
  const home = w.terrain.starts[0];
  const foe = w.terrain.starts[1];
  if (!home || !foe) throw new Error('scenario: needs two starts');
  const top = AGES.findIndex((a) => a.id === 'gunpowder');
  for (let a = 1; a <= top; a++) applyEffects(w, 0, AGES[a]!.effects, () => (w.sides.age[0] = a));
  RESOURCES.forEach((r, i) => (w.sides.stock[i] = (SIEGE_STOCK[r] ?? 0) * MILLI));
  setRelation(w.sides, 0, 1, RELATION_WAR);
  const capital = capitalOf(w, 0);
  const foeCapital = capitalOf(w, 1);
  if (capital < 0 || foeCapital < 0) throw new Error('scenario: needs two capitals');
  // The Workshop in front of the capital (toward the camera), its Siege Works done.
  const stepX = Math.sign(foe.x - home.x);
  const stepY = Math.sign(foe.y - home.y);
  const WORKSHOP = buildingKindIndex('siege_workshop');
  const shop = placeNear(w, 0, WORKSHOP, home.x, home.y + 6, handleOf(w.entities, capital));
  if (shop >= 0) {
    w.cols.upTier[shop] = BUILDING_UPGRADES['siege_workshop']![0]!.levels.length;
    w.cols.upPath[shop] = 1;
    w.cols.hp[shop] = maxHp(w, shop);
  }
  // Along the line from side 1's capital toward home: r tiles out, and `side` tiles across it.
  const dx = home.x - foe.x;
  const dy = home.y - foe.y;
  const len = Math.max(1, fxLength(fxFromInt(dx), fxFromInt(dy)));
  const along = (r: number, side = 0): [number, number] => [
    foe.x + Math.trunc(((dx * r - dy * side) * FX_ONE) / len),
    foe.y + Math.trunc(((dy * r + dx * side) * FX_ONE) / len),
  ];
  // Side 1's outworks: a tower and a barracks before the capital, toward the column.
  const foeCity = handleOf(w.entities, foeCapital);
  const [towerX, towerY] = along(5, -2);
  const [barracksX, barracksY] = along(6, 3);
  placeNear(w, 1, buildingKindIndex('tower'), towerX, towerY, foeCity);
  placeNear(w, 1, buildingKindIndex('barracks'), barracksX, barracksY, foeCity);
  recomputeTerritory(w);
  const [guardX, guardY] = along(4);
  spawnGroup(w, 1, unitKindIndex('spearman'), guardX, guardY, 4);
  // The column, halfway between the capitals.
  const mx = (home.x + foe.x) >> 1;
  const my = (home.y + foe.y) >> 1;
  const column = [
    ...spawnGroup(w, 0, unitKindIndex('ram'), mx, my, 2),
    ...spawnGroup(w, 0, unitKindIndex('catapult'), mx - stepX * 2, my - stepY * 2, 2),
    ...spawnGroup(w, 0, unitKindIndex('trebuchet'), mx - stepX * 4, my - stepY * 4, 2),
    ...spawnGroup(w, 0, unitKindIndex('siege_cannon'), mx - stepX * 3, my - stepY * 3, 1),
    ...spawnGroup(w, 0, unitKindIndex('musketeer'), mx + stepX * 2, my + stepY * 2, 6),
    ...spawnGroup(w, 0, unitKindIndex('swordsman'), mx + stepX * 2, my + stepY * 2, 4),
  ];
  // The field 13 tiles before the capital: the outworks are within the engines' reach, the engines beyond the tower's.
  const [fieldX, fieldY] = along(13);
  commandMove(w, column, tileCenter(fieldX), tileCenter(fieldY), true, false);
  return column;
}
