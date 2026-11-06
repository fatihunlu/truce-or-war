/**
 * The simulation world: all gameplay state lives here, so hashState() and
 * snapshots cover it completely. Anything not reachable from World is not
 * gameplay state.
 */
import type { MapInfo, ScheduledCommand } from '@truce-or-war/protocol';
import { C_MOVER, C_OWNED, C_POSITION, C_UNIT, clearSlot, createColumns, type Columns } from './ecs/columns.js';
import { allocSlot, createEntityStore, freeSlot, handleOf, isAlive, slotOf, type EntityStore, type Handle } from './ecs/entities.js';
import { createRng, type Rng } from './math/rng.js';
import type { Fx } from './math/fixed.js';

export const MAX_PLAYERS = 8;

export interface World {
  tick: number;
  readonly seed: number;
  readonly map: MapInfo;
  readonly playerCount: number;
  readonly rng: Rng;
  readonly entities: EntityStore;
  readonly cols: Columns;
  /** Next command sequence number per player. */
  readonly nextSeq: Uint32Array;
  /** Pending commands, kept sorted by (tick, player, seq). */
  readonly commands: ScheduledCommand[];
}

export interface WorldOptions {
  readonly seed: number;
  readonly map: MapInfo;
  readonly playerCount: number;
  readonly capacity?: number;
}

export function createWorld(opts: WorldOptions): World {
  if (opts.playerCount < 1 || opts.playerCount > MAX_PLAYERS) throw new RangeError(`invalid player count ${opts.playerCount}`);
  const capacity = opts.capacity ?? 4096;
  return {
    tick: 0,
    seed: opts.seed >>> 0,
    map: { width: opts.map.width, height: opts.map.height },
    playerCount: opts.playerCount,
    rng: createRng(opts.seed),
    entities: createEntityStore(capacity),
    cols: createColumns(capacity),
    nextSeq: new Uint32Array(opts.playerCount),
    commands: [],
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
  return handleOf(w.entities, slot);
}

export function despawn(w: World, h: Handle): void {
  if (!isAlive(w.entities, h)) return;
  const slot = slotOf(h);
  clearSlot(w.cols, slot);
  freeSlot(w.entities, slot);
}

export function entityAlive(w: World, h: Handle): boolean {
  return isAlive(w.entities, h);
}
