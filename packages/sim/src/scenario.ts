/**
 * Match setup helpers shared by the Worker, the headless runner and tests.
 */
import { AGES, BUILDING_KINDS, BUILDING_UPGRADES, CITY_STATE, CITY_WORKS, CLERGY_KIND, ECONOMY, EXPEDITION_GOALS, GREAT_WORK_CHOICES, GREAT_WORK_KIND, GUILD_KIND, HERO_HALL_KIND, HERO_KIND, MISSIONARY_KIND, NATIONS, POLICE, RESOURCES, RESOURCE_COUNT, UNIT_KINDS, VICTORY, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { FX_ONE, fxFromInt, fxFromRatio, type Fx } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { passable, spiralPassable, tileCenter } from './nav/grid.js';
import { fxLength } from './math/isqrt.js';
import { buildingKindIndex, maxHp, spawnBuilding } from './buildings/buildings.js';
import { HARBOR_KIND, harborBoats } from './systems/harbor.js';
import { startFishing } from './systems/fishing.js';
import { assignWork, isCitizen } from './systems/tasks.js';
import { embark } from './systems/transport.js';
import { checkPlacement } from './buildings/placement.js';
import { captureCity } from './systems/capture.js';
import { MILLI, RELATION_WAR, setRelation } from './sides.js';
import { unitAge, unitSpeed } from './units/stats.js';
import { C_BUILDING, C_CAPITAL, C_CARRIED, C_COMPLETE } from './ecs/columns.js';
import { handleOf, slotOf } from './ecs/entities.js';
import { recomputeTerritory } from './systems/territory.js';
import { firstStateSide, spawnUnit, type World } from './world.js';
import { fillCityState } from './systems/city-states.js';
import { commandExplore, commandMove } from './systems/combat.js';
import { applyEffects } from './systems/research.js';
import { unitLevelCount } from './systems/upgrades.js';
import { sendExpedition } from './systems/expeditions.js';
import { setWorkLevel, startCityWork } from './systems/city-works.js';

/** Speed of a unit kind in Q16.16 tiles per tick. */
export function kindSpeed(kind: number): Fx {
  const k = UNIT_KINDS[kind];
  return k ? fxFromRatio(k.speedMilli, 1000 * TICK_RATE) : 0;
}

/** Kinds a stress spawn may use: anything a building can train (no rebels or officers). */
const STRESS_KINDS = UNIT_KINDS.flatMap((k, i) => (k.role !== 'police' && k.id !== 'rebel' && !k.hero ? [i] : []));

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
      const spots = spiralPassable(w.nav.grid, s.x, s.y + (size >> 1) + 2, kinds.length, 12);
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
  const half = BUILDING_KINDS[CITY]!.size >> 1;
  let spot: [number, number] | null = null;
  for (let r = 13; r <= 15 && !spot; r++) {
    for (const [dx, dy] of [[towardX, towardY], [towardX, 0], [0, towardY], [-towardX, towardY], [towardX, -towardY], [-towardX, 0], [0, -towardY], [-towardX, -towardY]] as const) {
      const x = home.x + dx * r - half;
      const y = home.y + dy * r - half;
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
  const cx = spot[0] + half;
  const cy = spot[1] + half;
  spawnGroup(w, 0, unitKindIndex('citizen'), cx, cy + half + 2, 5);
  spawnGroup(w, 0, unitKindIndex('spearman'), home.x + 3, home.y + 5, 8);
  spawnGroup(w, 0, unitKindIndex('archer'), home.x - 3, home.y + 5, 4);
  const foes = spawnGroup(w, 1, unitKindIndex('spearman'), cx + towardX * 22, cy + towardY * 22, 10);
  if (foes.length > 0) commandMove(w, foes, w.cols.posX[city]!, w.cols.posY[city]!, true, false);
  return handleOf(w.entities, city) === handle ? city : -1;
}

/** Buildings the watch showcase puts around each capital, nearest first, as (kind id, tiles from the capital's centre). */
const WATCH_TOWN: readonly (readonly [string, number, number])[] = [
  ['police_station', 4, 4], ['market', -5, 3], ['library', 4, -5], ['barracks', -5, -5], ['farm', 0, 6], ['university', 6, 0],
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

/** Stock the city showcase gives every side: any addition can be built at once. */
const WORKS_STOCK = 1500;
/** Buildings around each capital of the city showcase: a full city, with every resource an addition raises. */
const WORKS_TOWN: readonly (readonly [string, number, number])[] = [
  ['university', 6, 0], ['market', -6, 2], ['culture_center', -6, -3],
  ['farm', -3, 6], ['farm', 0, 6], ['farm', 3, 6], ['farm', -3, 9], ['farm', 0, 9], ['farm', 3, 9],
  ['woodcutter_camp', 0, 0], ['woodcutter_camp', 0, 0], ['mine', 0, 0],
];
/** How far from its spot a showcase building may end up: camps and mines go where the land has them. */
const WORKS_REACH = 16;

/**
 * The city showcase (decision 0073): every side in the last age with the same
 * full city, every job in it taken. Side 0's capital has no city works yet, so
 * a player sees before and after by building them; the last side's has them
 * all, and the sides between have some, with the next one under way.
 */
export function setupWorksScenario(w: World): void {
  const CITIZEN = unitKindIndex('citizen');
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a < AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = WORKS_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    const idle: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && w.cols.owner[s] === p && isCitizen(w, s)) idle.push(s);
    }
    for (const [id, dx, dy] of WORKS_TOWN) {
      const kind = buildingKindIndex(id);
      const b = placeNear(w, p, kind, home.x + dx, home.y + dy, handleOf(w.entities, city), WORKS_REACH);
      const jobs = b < 0 ? 0 : (BUILDING_KINDS[kind]!.workers?.max ?? 0);
      if (jobs === 0) continue;
      const crew = idle.splice(0, jobs);
      if (crew.length < jobs) crew.push(...spawnGroup(w, p, CITIZEN, w.cols.tileX[b]!, w.cols.tileY[b]! + BUILDING_KINDS[kind]!.size, jobs - crew.length));
      assignWork(w, crew, handleOf(w.entities, b));
    }
    const built = w.playerCount < 2 ? 0 : Math.floor((CITY_WORKS.length * p) / (w.playerCount - 1));
    for (let k = 0; k < built; k++) setWorkLevel(w, city, k, CITY_WORKS[k]!.levels.length);
    if (p > 0 && built < CITY_WORKS.length) startCityWork(w, p, handleOf(w.entities, city), built);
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
 * galleys, a gunship and a transport with three soldiers aboard. A side is in
 * the age its Harbor's level opens in, with every level its ships can have
 * there: side 0's are the Age of Discovery's Sloops and Frigate (decision 0086).
 */
export function setupHarborScenario(w: World): void {
  const CITY = buildingKindIndex('city_center');
  const levels = BUILDING_UPGRADES['harbor']![0]!.levels.length;
  const ship = (p: number, kind: number, tile: number): number => {
    const x = tile % w.map.width;
    return slotOf(spawnUnit(w, { kind, owner: p, x: tileCenter(x), y: tileCenter((tile - x) / w.map.width), speed: unitSpeed(w, p, kind) }));
  };
  for (let p = 0; p < w.playerCount; p++) {
    const age = Math.max(0, Math.min(levels - p, AGES.length) - 1);
    for (let a = 1; a <= age; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    UNIT_KINDS.forEach((k, kind) => {
      if (k.naval) buyAll(w, p, kind);
    });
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

/** A side buys every level of a unit kind that its age allows. */
function buyAll(w: World, p: number, kind: number): void {
  w.sides.unitLevel[p * UNIT_KINDS.length + kind] = Math.max(0, Math.min(unitLevelCount(kind), w.sides.age[p]! - unitAge(kind) + 1));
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
function placeNear(w: World, p: number, kind: number, x: number, y: number, city: number, reach = 6, overLimit = false): number {
  const half = Math.floor(BUILDING_KINDS[kind]!.size / 2);
  for (let r = 0; r <= reach; r++) {
    for (let ty = y - r; ty <= y + r; ty++) {
      for (let tx = x - r; tx <= x + r; tx++) {
        if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) !== r) continue;
        const code = checkPlacement(w, p, kind, tx - half, ty - half).code;
        if (code !== 'ok' && !(overLimit && code === 'place.perCityLimit')) continue;
        const h = spawnBuilding(w, p, kind, tx - half, ty - half, { complete: true, city });
        return h === 0 ? -1 : slotOf(h);
      }
    }
  }
  return -1;
}

/**
 * The siege showcase (decision 0072): side 0 is in the last age with a
 * top-level Siege Workshop at home and every engine's levels bought, and a
 * siege column (two of each engine but the guns, one Siege Cannon and one
 * Field Gun, and an escort) halfway to side 1, at war with it. Side 1 holds a tower and a barracks before its capital, and a few
 * spearmen. The column marches on the field 13 tiles before side 1's capital:
 * on the way its engines bring down the outworks, then the capital, which waits
 * for the player's soldiers to take it. Returns the column's slots.
 */
export function setupSiegeScenario(w: World): number[] {
  const home = w.terrain.starts[0];
  const foe = w.terrain.starts[1];
  if (!home || !foe) throw new Error('scenario: needs two starts');
  for (let a = 1; a < AGES.length; a++) applyEffects(w, 0, AGES[a]!.effects, () => (w.sides.age[0] = a));
  UNIT_KINDS.forEach((k, kind) => {
    if (k.unitClass === 'siege') buyAll(w, 0, kind);
  });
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
    ...spawnGroup(w, 0, unitKindIndex('field_gun'), mx - stepX, my - stepY, 1),
    ...spawnGroup(w, 0, unitKindIndex('musketeer'), mx + stepX * 2, my + stepY * 2, 6),
    ...spawnGroup(w, 0, unitKindIndex('swordsman'), mx + stepX * 2, my + stepY * 2, 4),
  ];
  // The field 13 tiles before the capital: the outworks are within the engines' reach, the engines beyond the tower's.
  const [fieldX, fieldY] = along(13);
  commandMove(w, column, tileCenter(fieldX), tileCenter(fieldY), true, false);
  return column;
}

/** What the player has in the hero showcase: enough to train the hero again, and to grow through the ages. */
const HEROES_STOCK = 5000;
/** The escort around each hero: soldiers of the side's age, in its aura. */
const HERO_ESCORT: readonly (readonly [string, number])[] = [['spearman', 6], ['archer', 4], ['swordsman', 4], ['heavy_cavalry', 3], ['musketeer', 4]];

/**
 * The hero showcase (decision 0076): side p is in age p, with a Hall of Heroes
 * at its capital and its hero out in front among an escort. The nations are
 * the match's, so `?nation=` and the other sides' show their own look.
 */
export function setupHeroesScenario(w: World): void {
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a <= p % AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = HEROES_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    placeNear(w, p, HERO_HALL_KIND, home.x - 5, home.y + 4, handleOf(w.entities, city));
    spawnGroup(w, p, HERO_KIND, home.x + 2, home.y + 6, 1);
    for (const [id, n] of HERO_ESCORT) {
      const kind = unitKindIndex(id);
      if (unitAge(kind) <= w.sides.age[p]!) spawnGroup(w, p, kind, home.x + 2, home.y + 8, n);
    }
  }
}

/**
 * The religion showcase (decision 0084): every side is in the last age
 * with a row of five temples at home, as built and at each level of their
 * works, in its religion's manner; the first has its four worshippers. Beside
 * them its clergy tend a company of wounded soldiers, back to full health
 * within a minute, and two missionaries stand ready, the temples high enough
 * for both their skills. Choose the nations with `&nation=` and `&ai=` to see every religion.
 */
/** Wounded soldiers each side's clergy tend in the religion showcase. */
const RELIGION_WOUNDED = 6;

export function setupReligionScenario(w: World): void {
  const temple = buildingKindIndex('temple');
  const citizen = unitKindIndex('citizen');
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a < AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = HEROES_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    for (let level = 0; level <= 4; level++) {
      const s = placeNear(w, p, temple, home.x - 8 + level * 4, home.y + 6, handleOf(w.entities, city), 3, true);
      if (s < 0) continue;
      if (level > 0) {
        w.cols.upPath[s] = 1;
        w.cols.upTier[s] = level;
        w.cols.hp[s] = maxHp(w, s);
      }
      if (level !== 0) continue;
      assignWork(w, spawnGroup(w, p, citizen, home.x - 8, home.y + 10, 4), handleOf(w.entities, s));
    }
    spawnGroup(w, p, CLERGY_KIND, home.x + 7, home.y - 3, 2);
    spawnGroup(w, p, MISSIONARY_KIND, home.x + 7, home.y - 5, 2);
    for (const s of spawnGroup(w, p, unitKindIndex('musketeer'), home.x + 7, home.y - 1, RELIGION_WOUNDED)) w.cols.hp[s] = Math.max(1, Math.floor(w.cols.hp[s]! / 4));
  }
}

/** The player's side of the nations showcase enters its special unit's age this long after the start. */
export const NATIONS_TURN_SECONDS = 12;
const NATIONS_ROW = 8;

/**
 * The nations showcase (decision 0083): every side has a company of its
 * nation's special unit at home, and all it needs to train more. The player's
 * side is still an age short: its soldiers are the common kind, and become the
 * special one before the player's eyes a few seconds in.
 */
export function setupNationsScenario(w: World): void {
  for (let p = 0; p < w.playerCount; p++) {
    const special = NATIONS[w.sides.nation[p]!]?.special;
    const turn = special ? AGES.findIndex((a) => a.id === special.age) : AGES.length - 1;
    const age = p === 0 && special ? turn - 1 : turn;
    for (let a = 1; a <= age; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = HEROES_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    placeNear(w, p, buildingKindIndex('barracks'), home.x - 5, home.y + 4, handleOf(w.entities, city));
    placeNear(w, p, buildingKindIndex('stable'), home.x + 5, home.y + 4, handleOf(w.entities, city));
    spawnGroup(w, p, unitKindIndex(special?.replaces ?? 'spearman'), home.x, home.y + 8, NATIONS_ROW);
    if (p !== 0 || !special) continue;
    w.sides.advancing[p] = 1;
    w.sides.ageProgress[p] = Math.max(0, AGES[turn]!.advance.ticks - NATIONS_TURN_SECONDS * TICK_RATE);
  }
}

/** The army showcase's ranks: a row per land unit, this many in each. */
const ARMY_ROW = 6;
/** The two lines that fight in it: kind and number on each side. */
const ARMY_FIGHT: readonly (readonly [string, number])[] = [['spearman', 5], ['swordsman', 5], ['archer', 4], ['musketeer', 4], ['light_cavalry', 3], ['heavy_cavalry', 3]];

/**
 * The army showcase (decision 0085): every side is in the last age and has a
 * row of every land unit it can train on parade before its capital; the
 * player has bought the most levels for all of them (one per side in the
 * match, as far as they go) and each side after it one fewer, so levels can be compared. Beside the player's parade its soldiers fight a line of side 1's,
 * and a mixed company marches off, to see every unit walk, stand and strike.
 * Choose the nations with `&nation=` and `&ai=`.
 */
export function setupArmyScenario(w: World): void {
  const land = UNIT_KINDS.flatMap((k, i) => ((k.role === 'military' || k.role === 'scout') && !k.naval && !k.hero && k.cost.food !== undefined ? [i] : []));
  const engines = UNIT_KINDS.flatMap((k, i) => (k.unitClass === 'siege' ? [i] : []));
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a < AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = HEROES_STOCK * MILLI));
    UNIT_KINDS.forEach((_, k) => (w.sides.unitLevel[p * UNIT_KINDS.length + k] = Math.min(w.playerCount - p, unitLevelCount(k))));
    const home = w.terrain.starts[p];
    if (!home) continue;
    land.forEach((kind, row) => spawnRow(w, p, kind, home.x - 9, home.y + 5 + row * 2, ARMY_ROW));
    engines.forEach((kind, i) => spawnGroup(w, p, kind, home.x - 14, home.y + 6 + i * 3, 1));
  }
  const home = w.terrain.starts[0];
  if (!home || w.playerCount < 2) return;
  setRelation(w.sides, 0, 1, RELATION_WAR);
  ARMY_FIGHT.forEach(([id, n], i) => {
    const kind = unitKindIndex(id);
    const y = home.y + 5 + i * 2;
    spawnRow(w, 0, kind, home.x + 2, y, n);
    spawnRow(w, 1, kind, home.x + 2, y + (UNIT_KINDS[kind]!.rangeMilli > 1500 ? 5 : 1), n);
  });
  const company = land.flatMap((kind) => spawnGroup(w, 0, kind, home.x + 6, home.y - 7, 2));
  commandMove(w, company, tileCenter(home.x - 12), tileCenter(home.y - 7), true, false);
}

/** Soldiers of the march showcase: kind and number on the player's side, and on side 1's. */
const MARCH_ARMY: readonly (readonly [string, number])[] = [['swordsman', 8], ['musketeer', 6]];
const MARCH_ENEMY: readonly (readonly [string, number])[] = [['swordsman', 6], ['spearman', 4]];
/** Tiles from the capital to the army, and from the army to the enemy: further than either sees. */
const MARCH_CAMP = 13;
const MARCH_WAY = 14;

/**
 * The march showcase (decisions 0073, 0084): the city showcase's full city,
 * with every addition still to build and queue, and beside it a wounded army
 * with its clergy, a missionary and a few citizens standing among them. A
 * company of side 1, at war with the player, waits a short march away,
 * towards the middle of the map. Best with `&noai&reveal`.
 */
export function setupMarchScenario(w: World): void {
  setupWorksScenario(w);
  const home = w.terrain.starts[0];
  if (!home || w.playerCount < 2) return;
  setRelation(w.sides, 0, 1, RELATION_WAR);
  const side = home.y * 2 < w.map.height ? 1 : -1;
  const y = home.y + side * MARCH_CAMP;
  for (const [id, n] of MARCH_ARMY) {
    for (const s of spawnGroup(w, 0, unitKindIndex(id), home.x, y, n)) w.cols.hp[s] = Math.max(1, Math.floor((w.cols.hp[s]! * 3) / 5));
  }
  spawnGroup(w, 0, CLERGY_KIND, home.x, y, 2);
  spawnGroup(w, 0, MISSIONARY_KIND, home.x, y, 1);
  spawnGroup(w, 0, unitKindIndex('citizen'), home.x, y, 3);
  for (const [id, n] of MARCH_ENEMY) spawnGroup(w, 1, unitKindIndex(id), home.x, y + side * MARCH_WAY, n);
}

/** Units of one kind side by side along x from (x, y), a tile and a half apart, each on the nearest free ground. */
function spawnRow(w: World, owner: number, kind: number, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) spawnGroup(w, owner, kind, x + i + (i >> 1), y, 1);
}

/** The player's side of the discovery showcase enters the Age of Discovery this long after the start. */
export const DISCOVERY_TURN_SECONDS = 12;
/** The gunnery ground: this many Field Guns, and the enemy lines before them. */
const DISCOVERY_GUNS = 3;
const DISCOVERY_ENEMY: readonly (readonly [string, number])[] = [['musketeer', 6], ['swordsman', 6], ['musketeer', 6]];

/**
 * The Age of Discovery showcase (decision 0086): every side has an Explorers'
 * Guild and a Siege Workshop at home, a Hall of Heroes with its hero out, a
 * Guardhouse with its officers and a row of every soldier on parade. The
 * player's side is still an age short: a few seconds in its city, its people
 * and its soldiers take their new form before the player's eyes and its Guild
 * opens. Beside the parade three Field Guns meet lines of side 1's infantry.
 * Best with `&noai`.
 */
export function setupDiscoveryScenario(w: World): void {
  const soldiers = UNIT_KINDS.flatMap((k, i) => (k.role === 'military' && !k.naval && !k.hero && k.unitClass !== 'siege' && k.cost.food !== undefined ? [i] : []));
  const last = AGES.length - 1;
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a <= (p === 0 ? last - 1 : last); a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = HEROES_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    const handle = handleOf(w.entities, city);
    const guild = spawnGuild(w, p, home.x + 5, home.y - 4, handle);
    placeNear(w, p, buildingKindIndex('siege_workshop'), home.x - 5, home.y - 4, handle);
    placeNear(w, p, HERO_HALL_KIND, home.x - 6, home.y + 1, handle);
    const guards = placeNear(w, p, buildingKindIndex('police_station'), home.x + 6, home.y + 1, handle);
    if (guards >= 0) w.cols.policeLevel[guards] = POLICE.tiers.length - 1;
    spawnGroup(w, p, HERO_KIND, home.x + 1, home.y + 4, 1);
    // Another side's party is on the road from the start.
    if (p !== 0 && guild >= 0) sendExpedition(w, p, handleOf(w.entities, guild), p % EXPEDITION_GOALS.length, 0);
    soldiers.forEach((kind, row) => spawnRow(w, p, kind, home.x - 9, home.y + 5 + row * 2, ARMY_ROW));
  }
  w.sides.advancing[0] = 1;
  w.sides.ageProgress[0] = Math.max(0, AGES[last]!.advance.ticks - DISCOVERY_TURN_SECONDS * TICK_RATE);
  const home = w.terrain.starts[0];
  if (!home || w.playerCount < 2) return;
  setRelation(w.sides, 0, 1, RELATION_WAR);
  spawnRow(w, 0, unitKindIndex('field_gun'), home.x + 4, home.y + 5, DISCOVERY_GUNS);
  DISCOVERY_ENEMY.forEach(([id, n], i) => spawnRow(w, 1, unitKindIndex(id), home.x + 3, home.y + 13 + i, n));
}

/** A finished Guild near (x, y), though the side may not have reached its age yet; its slot or -1. */
function spawnGuild(w: World, p: number, x: number, y: number, city: number): number {
  const age = w.sides.age[p]!;
  w.sides.age[p] = AGES.length - 1;
  const s = placeNear(w, p, GUILD_KIND, x, y, city, 9);
  w.sides.age[p] = age;
  return s;
}

/** Stock of every side in the Great Work showcase: enough for any of them and an army besides. */
const GREAT_WORK_STOCK = 5000;
/** How long side 1's Great Work still has to stand when the showcase starts, in seconds. */
export const GREAT_WORK_LEFT = 150;
/** The player's column before it, and the few who guard it. */
const GREAT_WORK_COLUMN: readonly (readonly [string, number])[] = [['siege_cannon', 3], ['field_gun', 2], ['musketeer', 8], ['swordsman', 6]];
const GREAT_WORK_GUARDS: readonly (readonly [string, number])[] = [['musketeer', 4], ['spearman', 3]];

/** The column stands this many steps from the Great Work, its nearest soldier no closer than the second number, by land all the way. */
const COLUMN_STEPS = 15;
const COLUMN_NEAR = 11;

/** Open tiles of this land, with the number of steps from an open one beside (x, y), up to `most`. */
function stepsFrom(w: World, x: number, y: number, most: number): Map<number, number> {
  const width = w.map.width;
  const first = spiralPassable(w.nav.grid, x, y, 1, 10)[0];
  const steps = new Map<number, number>();
  if (first === undefined) return steps;
  steps.set(first, 0);
  // A Map keeps the order of insertion, so it is its own queue.
  for (const [t, d] of steps) {
    if (d === most) continue;
    const tx = t % width;
    const ty = (t - tx) / width;
    for (const [nx, ny] of [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]] as const) {
      if (passable(w.nav.grid, nx, ny) && !steps.has(ny * width + nx)) steps.set(ny * width + nx, d + 1);
    }
  }
  return steps;
}

/**
 * The Great Work showcase (decision 0092): every side is in the last age with
 * a stock for one. The player's builders stand at home and may raise any of
 * its nation's three. Side 1, at war with the player, has a finished one and a
 * few minutes left to win; the player's column stands before it. Side 2 is
 * half way through building one, and side 3 has just begun. Best with `&noai`
 * and `&nation=`.
 */
export function setupGreatWorkScenario(w: World): void {
  const CITIZEN = unitKindIndex('citizen');
  const works: number[] = [];
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a < AGES.length; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCES.length + i] = GREAT_WORK_STOCK * MILLI));
    const home = w.terrain.starts[p];
    const city = capitalOf(w, p);
    if (!home || city < 0) continue;
    if (p === 0) {
      spawnGroup(w, 0, CITIZEN, home.x + 1, home.y + 5, ECONOMY.maxBuilders);
      continue;
    }
    const s = placeNear(w, p, GREAT_WORK_KIND, home.x, home.y + (home.y * 2 < w.map.height ? 8 : -8), handleOf(w.entities, city), 9);
    works[p] = s;
    if (s < 0) continue;
    w.cols.greatWork[s] = ((p - 1) % GREAT_WORK_CHOICES) + 1;
    if (p === 1) {
      w.cols.holdTicks[s] = Math.max(0, VICTORY.greatWorkHoldTicks - GREAT_WORK_LEFT * TICK_RATE);
      continue;
    }
    const share = p === 2 ? 2 : 40;
    w.cols.mask[s] = w.cols.mask[s]! & ~C_COMPLETE;
    w.cols.progress[s] = Math.floor(BUILDING_KINDS[GREAT_WORK_KIND]!.buildTicks / share);
    w.cols.hp[s] = Math.max(1, Math.floor(maxHp(w, s) / share));
    assignWork(w, spawnGroup(w, p, CITIZEN, w.cols.tileX[s]!, w.cols.tileY[s]! - 1, p === 2 ? 3 : 1), handleOf(w.entities, s));
  }
  const target = works[1] ?? -1;
  if (target < 0) return;
  setRelation(w.sides, 0, 1, RELATION_WAR);
  const x = w.cols.tileX[target]! + 2;
  const y = w.cols.tileY[target]! + 2;
  const side = y * 2 < w.map.height ? 1 : -1;
  for (const [id, n] of GREAT_WORK_GUARDS) spawnGroup(w, 1, unitKindIndex(id), x, y + side * 4, n);
  // The column: as near as the land allows to the open side of the work, and never across water from it.
  const width = w.map.width;
  const off = (t: number, cx: number, cy: number): number => (t % width - cx) * (t % width - cx) + (Math.floor(t / width) - cy) * (Math.floor(t / width) - cy);
  const steps = [...stepsFrom(w, x, y + side * 4, COLUMN_STEPS * 2)];
  const middle = steps.filter(([, d]) => d === COLUMN_STEPS).sort((a, b) => off(a[0], x, y + side * COLUMN_STEPS) - off(b[0], x, y + side * COLUMN_STEPS) || a[0] - b[0])[0]?.[0];
  if (middle === undefined) return;
  const mx = middle % width;
  const my = Math.floor(middle / width);
  const room = steps.filter(([, d]) => d >= COLUMN_NEAR).map(([t]) => t).sort((a, b) => off(a, mx, my) - off(b, mx, my) || a - b);
  let next = 0;
  for (const [id, n] of GREAT_WORK_COLUMN) {
    const kind = unitKindIndex(id);
    for (const t of room.slice(next, next + n)) spawnUnit(w, { kind, owner: 0, x: tileCenter(t % width), y: tileCenter(Math.floor(t / width)), speed: unitSpeed(w, 0, kind) });
    next += n;
  }
}

/** The age the city-state showcase begins in (0 = the first), and the player's stock. */
const STATES_AGE = 2;
const STATES_STOCK = 1500;
/** The army before the nearest city-state, how many steps it stands from its centre, and how many a scout that watches each stands from it. */
const STATES_ARMY: readonly (readonly [string, number])[] = [['ram', 3], ['swordsman', 14], ['archer', 10], ['spearman', 8]];
const SCOUT = unitKindIndex('scout');
const STATES_CAMP = 26;
const STATES_WATCH = 7;

/**
 * The city-state showcase (decision 0093): every side and every city-state is
 * in the Medieval Age. The player's army, engines with it, stands before the
 * nearest city-state, near enough to storm it once war is declared. A scout
 * watches each of them, the second nearest is one gift short of being a friend, and there is Wealth for gifts. Best with `&noai`; `&citystates=2`
 * shows all eight with four sides.
 */
export function setupCityStatesScenario(w: World): void {
  const width = w.map.width;
  for (let p = 0; p < w.playerCount; p++) {
    for (let a = 1; a <= STATES_AGE; a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    RESOURCES.forEach((_, i) => (w.sides.stock[p * RESOURCE_COUNT + i] = STATES_STOCK * MILLI));
  }
  const home = w.terrain.starts[0]!;
  const walks = stepsFrom(w, home.x, home.y + 5, w.map.width * w.map.height);
  const far = (i: number): number => {
    const { x, y } = w.stateSites[i]!;
    return Math.min(...spiralPassable(w.nav.grid, x, y + 5, 1, 10).map((t) => walks.get(t) ?? Infinity));
  };
  const near = w.stateSites.map((_, i) => i).sort((a, b) => far(a) - far(b) || a - b);
  near.forEach((i, rank) => {
    const side = firstStateSide(w) + i;
    w.sides.age[side] = STATES_AGE;
    fillCityState(w, side);
    const { x, y } = w.stateSites[i]!;
    // On the way from home: of the places so many steps away, the one the player reaches first.
    const at = (steps: number): number => [...stepsFrom(w, x, y + 5, steps)].filter(([, d]) => d === steps).map(([t]) => t).sort((a, b) => (walks.get(a) ?? Infinity) - (walks.get(b) ?? Infinity) || a - b)[0] ?? -1;
    if (rank === 1) w.sides.relationScore[side] = CITY_STATE.friendAt - CITY_STATE.giftStanding / 2;
    const watch = at(STATES_WATCH);
    if (watch >= 0) spawnGroup(w, 0, SCOUT, watch % width, Math.floor(watch / width), 1);
    const camp = rank === 0 ? at(STATES_CAMP) : -1;
    if (camp >= 0) for (const [id, n] of STATES_ARMY) spawnGroup(w, 0, unitKindIndex(id), camp % width, Math.floor(camp / width), n);
  });
}

/** Time left on the capital count when an ending showcase starts. */
export const ENDING_SECONDS = 5;

/**
 * The result screen showcase: `winner` has just about held `loser`'s capital
 * long enough, so the match ends a few seconds after it starts. Each side has
 * an age and earnings of its own, so the standings have something to compare.
 */
export function setupEndingScenario(w: World, winner: number, loser: number): void {
  for (let p = 0; p < w.playerCount; p++) {
    const rank = p === winner ? w.playerCount : p === loser ? 0 : w.playerCount - p;
    for (let a = 1; a <= Math.min(rank, AGES.length - 1); a++) applyEffects(w, p, AGES[a]!.effects, () => (w.sides.age[p] = a));
    for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.earned[p * RESOURCE_COUNT + r] = (600 + rank * 500 + r * 90) * MILLI;
    w.sides.killValue[p] = rank * 400;
  }
  let capital = -1;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_CAPITAL) !== 0 && w.cols.owner[s] === loser) capital = s;
  }
  if (capital < 0) throw new Error('scenario: the losing side has no capital');
  setRelation(w.sides, winner, loser, RELATION_WAR);
  captureCity(w, capital, winner);
  w.cols.holdTicks[capital] = VICTORY.capitalHoldTicks - ENDING_SECONDS * TICK_RATE;
}
