/**
 * Messages shared by the simulation Worker and the main thread.
 *
 * Positions travel as Q16.16 fixed-point integers in tile units, packed as
 * [x0, z0, x1, z1, ...] in an Int32Array whose buffer is transferred, not copied.
 */

/** Simulation rate. Fixed by the brief. */
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

/** Q16.16 scale. */
export const FX_SHIFT = 16;
export const FX_ONE = 1 << FX_SHIFT;

/** Ints per entity in a position snapshot. */
export const SNAPSHOT_STRIDE = 2;

export interface MapInfo {
  readonly width: number;
  readonly height: number;
}

/** Static data about the entities in the benchmark scene, sent once. */
export interface InitMessage {
  readonly type: 'init';
  readonly map: MapInfo;
  readonly count: number;
  /** Entity kind index per entity, into the content kind list. */
  readonly kinds: Uint8Array;
  /** Team index per entity. */
  readonly teams: Uint8Array;
}

/** Per-tick render snapshot. `positions` is transferred. */
export interface SnapshotMessage {
  readonly type: 'snapshot';
  readonly tick: number;
  /** Wall time the Worker spent in the last simulation step, in milliseconds. */
  readonly tickMs: number;
  readonly positions: Int32Array;
}

export type WorkerToMain = InitMessage | SnapshotMessage;

export interface StartMessage {
  readonly type: 'start';
  readonly seed: number;
  readonly count: number;
}

/** Returns a consumed snapshot buffer to the Worker for reuse. */
export interface ReturnBufferMessage {
  readonly type: 'returnBuffer';
  readonly positions: Int32Array;
}

export interface PauseMessage {
  readonly type: 'pause';
  readonly paused: boolean;
}

export type MainToWorker = StartMessage | ReturnBufferMessage | PauseMessage;

/* ---------------------------------------------------------------------------
 * Player commands. Humans and the AI issue exactly these; sim validates them.
 * Coordinates are Q16.16 tile units; units are entity handles.
 * ------------------------------------------------------------------------- */

/** Ticks between issuing a command and executing it (100 ms at 20 Hz). */
export const INPUT_DELAY_TICKS = 2;

export interface MoveCommand {
  readonly kind: 'move';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
}

export interface StopCommand {
  readonly kind: 'stop';
  readonly units: readonly number[];
}

export type Command = MoveCommand | StopCommand;

/** A command bound to its execution slot. Processing order: tick, player, seq. */
export interface ScheduledCommand {
  readonly tick: number;
  readonly player: number;
  readonly seq: number;
  readonly command: Command;
}
