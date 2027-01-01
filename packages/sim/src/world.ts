/**
 * The simulation world: all gameplay state lives here, so hashState() and
 * snapshots cover it completely. Anything not reachable from World is not
 * gameplay state.
 */
import { UNIT_KINDS, victoryTypes, type MapGenConfig, type VictoryTypeId } from '@truce-or-war/content';
import type { MapInfo, ScheduledCommand } from '@truce-or-war/protocol';
import { C_MOVER, C_OWNED, C_POSITION, C_UNIT, clearSlot, createColumns, type Columns } from './ecs/columns.js';
import { allocSlot, createEntityStore, freeSlot, handleOf, isAlive, slotOf, type EntityStore, type Handle } from './ecs/entities.js';
import { generateMap, type CityStatePlan } from './map/generate.js';
import { createNavState, releaseNav, type NavState } from './nav/orders.js';
import { createFog, type FogState } from './systems/fog.js';
import { NO_NATION, RELATION_WAR, RELATION_WIDTH, createSides, setRelation, type Sides } from './sides.js';
import type { Terrain, TilePos } from './map/terrain.js';
import { createRng, type Rng } from './math/rng.js';
import type { Fx } from './math/fixed.js';
import { unitMaxHp } from './units/stats.js';

export const MAX_PLAYERS = 8;
if (MAX_PLAYERS + 1 > RELATION_WIDTH) throw new Error('relation table narrower than MAX_PLAYERS');
/** Territory value for unowned tiles. */
export const NO_OWNER = 255;
/** Team value for a side that plays alone. */
export const NO_TEAM = 255;

export interface World {
  tick: number;
  readonly seed: number;
  readonly map: MapInfo;
  readonly terrain: Terrain;
  readonly playerCount: number;
  /** City-states of the match (decision 0093): sides after the rebels. */
  readonly stateCount: number;
  /** Where the city-states of a new match are founded, in side order; empty in a restored world, where they stand already. */
  readonly stateSites: readonly TilePos[];
  readonly rng: Rng;
  /** Team per side (NO_TEAM = alone). Match setup, not state: replays and saves carry it in their setup. */
  readonly teams: Uint8Array;
  /** The ways to win in play (decision 0092). Match setup, like the teams. */
  readonly victories: readonly VictoryTypeId[];
  readonly entities: EntityStore;
  readonly cols: Columns;
  /** Paths and flow fields; see nav/orders.ts for what is hashed. */
  readonly nav: NavState;
  /** Fog of war per side. */
  readonly fog: FogState;
  /** Per-side resources, limits and settings. */
  readonly sides: Sides;
  /** Owner side per tile (NO_OWNER = none). Recomputed from cities and forts. */
  readonly territory: Uint8Array;
  /** Next command sequence number per player. */
  readonly nextSeq: Uint32Array;
  /** Pending commands, kept sorted by (tick, player, seq). */
  readonly commands: ScheduledCommand[];
  /**
   * Siege shots in flight (decision 0072), SHOT_STRIDE integers each in the
   * order they were loosed: see systems/siege.ts for the layout.
   */
  readonly shots: number[];
}

/** The rebel side's index: one past the last player. It issues no commands and has no fog. */
export function rebelSide(w: World): number {
  return w.playerCount;
}

/** The first city-state's side index: they follow the rebels. */
export function firstStateSide(w: World): number {
  return w.playerCount + 1;
}

/** Whether a side is a city-state (decision 0093). */
export function isStateSide(w: World, side: number): boolean {
  return side > w.playerCount && side <= w.playerCount + w.stateCount;
}

/** Sides of every kind: players, the rebels and city-states. */
export function sideCount(w: World): number {
  return w.playerCount + 1 + w.stateCount;
}

export interface WorldOptions {
  readonly seed: number;
  readonly map: MapInfo;
  readonly playerCount: number;
  readonly capacity?: number;
  /** Use this terrain (snapshots, tests). */
  readonly terrain?: Terrain;
  /** Generate terrain from the world's map stream. Ignored when `terrain` is given. */
  readonly mapGen?: MapGenConfig;
  /** City-states the generated map is made for (decision 0093). */
  readonly cityStates?: CityStatePlan;
  /** City-states of a world whose terrain is given (snapshots). */
  readonly stateCount?: number;
  /** Places for city-states on open ground (tests). */
  readonly stateSites?: readonly TilePos[];
  /** Team id per side; missing = every side for itself. */
  readonly teams?: readonly number[];
  /** The ways to win in play (content VICTORY_TYPES ids); missing = all of them. */
  readonly victories?: readonly string[];
}

/** Terrain of open ground with no start areas. */
export function openTerrain(map: MapInfo): Terrain {
  return { width: map.width, height: map.height, tiles: new Uint8Array(map.width * map.height), starts: [] };
}

export function createWorld(opts: WorldOptions): World {
  if (opts.playerCount < 1 || opts.playerCount > MAX_PLAYERS) throw new RangeError(`invalid player count ${opts.playerCount}`);
  const capacity = opts.capacity ?? 4096;
  const rng = createRng(opts.seed);
  let map: MapInfo = { width: opts.map.width, height: opts.map.height };
  let terrain: Terrain;
  let stateSites = opts.stateSites ?? [];
  if (opts.terrain) terrain = opts.terrain;
  else if (opts.mapGen) {
    const made = generateMap(opts.mapGen, rng, opts.cityStates);
    terrain = made.terrain;
    stateSites = made.cityStates;
    map = { width: terrain.width, height: terrain.height };
  } else terrain = openTerrain(map);
  if (terrain.width !== map.width || terrain.height !== map.height) throw new RangeError('terrain size does not match map');
  // Extra side rows: the rebels, at war with every player from the start, then the city-states, at peace.
  const stateCount = opts.stateCount ?? stateSites.length;
  if (opts.playerCount + 1 + stateCount > RELATION_WIDTH) throw new RangeError(`too many sides: ${opts.playerCount} players and ${stateCount} city-states`);
  const sides = createSides(opts.playerCount + 1 + stateCount);
  sides.nation.fill(NO_NATION, opts.playerCount + 1);
  for (let p = 0; p < opts.playerCount; p++) setRelation(sides, p, opts.playerCount, RELATION_WAR);
  return {
    tick: 0,
    seed: opts.seed >>> 0,
    map,
    terrain,
    playerCount: opts.playerCount,
    stateCount,
    stateSites,
    rng,
    teams: Uint8Array.from({ length: opts.playerCount }, (_, p) => opts.teams?.[p] ?? NO_TEAM),
    victories: victoryTypes(opts.victories),
    entities: createEntityStore(capacity),
    cols: createColumns(capacity),
    nav: createNavState(terrain, capacity),
    fog: createFog(map.width, map.height, opts.playerCount),
    sides,
    territory: new Uint8Array(map.width * map.height).fill(NO_OWNER),
    nextSeq: new Uint32Array(opts.playerCount),
    commands: [],
    shots: [],
  };
}
export interface UnitSpec {
  readonly kind: number;
  readonly owner: number;
  readonly x: Fx;
  readonly y: Fx;
  /** Q16.16 tiles per tick. */
  readonly speed: Fx;
}

/** Spawns a unit and returns its handle, or 0 when the world is full. */
export function spawnUnit(w: World, spec: UnitSpec): Handle {
  const slot = allocSlot(w.entities);
  if (slot < 0) return 0;
  const c = w.cols;
  c.mask[slot] = C_POSITION | C_OWNED | C_MOVER | C_UNIT;
  c.kind[slot] = spec.kind;
  c.owner[slot] = spec.owner;
  c.posX[slot] = spec.x;
  c.posY[slot] = spec.y;
  c.speed[slot] = spec.speed;
  c.hp[slot] = unitMaxHp(w, spec.owner, spec.kind);
  return handleOf(w.entities, slot);
}

export function despawn(w: World, h: Handle): void {
  if (!isAlive(w.entities, h)) return;
  const slot = slotOf(h);
  // A transport that goes down takes everyone aboard with it (decision 0069).
  if ((w.cols.mask[slot]! & C_UNIT) !== 0 && UNIT_KINDS[w.cols.kind[slot]!]?.carry) {
    for (let s = 0; s < w.entities.highWater; s++) {
      if (s !== slot && w.entities.alive[s] === 1 && w.cols.carrier[s] === h) despawn(w, handleOf(w.entities, s));
    }
  }
  releaseNav(w, slot);
  clearSlot(w.cols, slot);
  freeSlot(w.entities, slot);
}

export function entityAlive(w: World, h: Handle): boolean {
  return isAlive(w.entities, h);
}
