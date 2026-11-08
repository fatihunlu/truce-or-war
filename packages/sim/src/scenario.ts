/**
 * Match setup helpers shared by the Worker, the headless runner and tests.
 */
import { BUILDING_KINDS, ECONOMY, RESOURCES, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { fxFromInt, fxFromRatio, type Fx } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { passable, spiralPassable, tileCenter } from './nav/grid.js';
import { buildingKindIndex, spawnBuilding } from './buildings/buildings.js';
import { checkPlacement } from './buildings/placement.js';
import { captureCity } from './systems/capture.js';
import { MILLI, RELATION_WAR, setRelation } from './sides.js';
import { unitSpeed } from './units/stats.js';
import { C_CAPITAL } from './ecs/columns.js';
import { handleOf, slotOf } from './ecs/entities.js';
import { recomputeTerritory } from './systems/territory.js';
import { spawnUnit, type World } from './world.js';
import { commandExplore, commandMove } from './systems/combat.js';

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

/** Stock for the guided first match, so every lesson can be afforded straight away. */
const TUTORIAL_STOCK: Readonly<Record<string, number>> = { food: 900, timber: 1200, metal: 100, knowledge: 0, wealth: 400, culture: 0 };

/** The guided first match: only the learner's stock differs from a normal start. */
export function setupTutorial(w: World): void {
  RESOURCES.forEach((r, i) => (w.sides.stock[i] = (TUTORIAL_STOCK[r] ?? 0) * MILLI));
}
