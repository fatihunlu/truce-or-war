/**
 * hashState(), snapshot and restore.
 *
 * visitState() walks every piece of gameplay state as a sequence of 32-bit
 * integers. The hash and the snapshot writer both consume that one stream,
 * so they can never disagree about what is covered. restoreWorld() reads
 * the same order back.
 */
import type { ScheduledCommand } from '@truce-or-war/protocol';
import { decodeCommand, encodeCommand } from './commands.js';
import { COLUMN_NAMES } from './ecs/columns.js';
import type { TilePos } from './map/terrain.js';
import { restoreFlow } from './nav/orders.js';
import { SIDE_FIELD_NAMES } from './sides.js';
import { reapplyFootprints } from './buildings/buildings.js';
import { createWorld, type World } from './world.js';

const MAGIC = 0x544f5753; // "TOWS"
/** 7: rally points on training buildings. 11: formation facing per unit (decision 0063). 13: siege set-up and shots in flight (decision 0072). 14: city works (decision 0073). 16: queued city works. 17: expeditions (decision 0086). 18: no territory victory (decision 0088). 20: city-states (decision 0093). */
export const SNAPSHOT_VERSION = 20;

type Sink = (v: number) => void;

function visitState(w: World, out: Sink): void {
  out(MAGIC);
  out(SNAPSHOT_VERSION);
  out(w.seed);
  out(w.map.width);
  out(w.map.height);
  out(w.playerCount);
  out(w.stateCount);
  out(w.entities.capacity);
  out(w.tick);

  // Terrain: start tiles, then tile bytes packed four per word.
  const t = w.terrain;
  out(t.starts.length);
  for (const s of t.starts) {
    out(s.x);
    out(s.y);
  }
  const tiles = t.tiles;
  for (let i = 0; i < tiles.length; i += 4) {
    out(tiles[i]! | ((tiles[i + 1] ?? 0) << 8) | ((tiles[i + 2] ?? 0) << 16) | ((tiles[i + 3] ?? 0) << 24));
  }

  out(w.rng.states.length);
  for (const s of w.rng.states) out(s);
  for (const s of w.nextSeq) out(s);

  const e = w.entities;
  const hw = e.highWater;
  out(hw);
  out(e.count);
  out(e.freeCount);
  for (let i = 0; i < e.freeCount; i++) out(e.freeList[i]!);
  for (let i = 0; i < hw; i++) out(e.generation[i]!);
  for (let i = 0; i < hw; i++) out(e.alive[i]!);

  for (const name of COLUMN_NAMES) {
    const col = w.cols[name];
    for (let i = 0; i < hw; i++) out(col[i]!);
  }

  out(w.commands.length);
  const buf: number[] = [];
  for (const sc of w.commands) {
    buf.length = 0;
    encodeCommand(sc.command, buf);
    out(sc.tick);
    out(sc.player);
    out(sc.seq);
    out(buf.length);
    for (const v of buf) out(v);
  }

  // Navigation: flow ids, goals and reference counts (directions are derived),
  // then waypoint paths by ascending slot.
  const nav = w.nav;
  out(nav.nextFlowId);
  out(nav.flows.length);
  for (const f of nav.flows) {
    out(f.id);
    out(f.goal);
    out(f.refs);
  }
  let pathCount = 0;
  for (let i = 0; i < hw; i++) if (nav.paths[i]) pathCount++;
  out(pathCount);
  for (let i = 0; i < hw; i++) {
    const p = nav.paths[i];
    if (!p) continue;
    out(i);
    out(p.length);
    for (const v of p) out(v);
  }

  // Fog of war: visible and explored bitsets per side.
  for (let p = 0; p < w.playerCount; p++) {
    for (const v of w.fog.visible[p]!) out(v);
    for (const v of w.fog.explored[p]!) out(v);
  }

  // Per-side state, field by field in table order.
  for (const name of SIDE_FIELD_NAMES) for (const v of w.sides[name]) out(v);

  // Territory owners, packed four tiles per word.
  const terr = w.territory;
  for (let i = 0; i < terr.length; i += 4) {
    out(terr[i]! | ((terr[i + 1] ?? 0) << 8) | ((terr[i + 2] ?? 0) << 16) | ((terr[i + 3] ?? 0) << 24));
  }

  // Siege shots in flight (decision 0072).
  out(w.shots.length);
  for (const v of w.shots) out(v);
}

/* ------------------------------- hashing -------------------------------- */

function rotl(x: number, r: number): number {
  return (x << r) | (x >>> (32 - r));
}

/**
 * 64-bit state hash as 16 hex characters: an FNV-1a lane and a murmur3 lane
 * over the same word stream.
 */
export function hashState(w: World): string {
  let a = 0x811c9dc5;
  let b = 0x9747b28c;
  let n = 0;
  visitState(w, (v) => {
    const k0 = v | 0;
    a = Math.imul(a ^ k0, 0x01000193);
    let k = Math.imul(k0, 0xcc9e2d51);
    k = Math.imul(rotl(k, 15), 0x1b873593);
    b = (Math.imul(rotl(b ^ k, 13), 5) + 0xe6546b64) | 0;
    n++;
  });
  b ^= n;
  b ^= b >>> 16;
  b = Math.imul(b, 0x85ebca6b);
  b ^= b >>> 13;
  b = Math.imul(b, 0xc2b2ae35);
  b ^= b >>> 16;
  const hex = (x: number): string => (x >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b);
}

/* ------------------------------ snapshots ------------------------------- */

/** Serializes the world to a versioned little-endian binary snapshot. */
export function snapshotWorld(w: World): Uint8Array {
  const words: number[] = [];
  visitState(w, (v) => words.push(v));
  const bytes = new Uint8Array(words.length * 4);
  const view = new DataView(bytes.buffer);
  words.forEach((v, i) => view.setUint32(i * 4, v >>> 0, true));
  return bytes;
}

/** Rebuilds a world from snapshotWorld() output; teams and ways to win are setup, not state. Throws on a bad or newer snapshot. */
export function restoreWorld(bytes: Uint8Array, teams?: readonly number[], victories?: readonly string[]): World {
  if (bytes.byteLength % 4 !== 0) throw new RangeError('snapshot: truncated');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.byteLength / 4;
  let p = 0;
  const u32 = (): number => {
    if (p >= count) throw new RangeError('snapshot: truncated');
    return view.getUint32(4 * p++, true);
  };
  const i32 = (): number => {
    if (p >= count) throw new RangeError('snapshot: truncated');
    return view.getInt32(4 * p++, true);
  };

  if (u32() !== MAGIC) throw new RangeError('snapshot: bad magic');
  const version = u32();
  if (version !== SNAPSHOT_VERSION) throw new RangeError(`snapshot: unsupported version ${version}`);
  const seed = u32();
  const width = u32();
  const height = u32();
  const playerCount = u32();
  const stateCount = u32();
  const capacity = u32();
  const tick = u32();

  const startCount = u32();
  const starts: TilePos[] = [];
  for (let i = 0; i < startCount; i++) starts.push({ x: u32(), y: u32() });
  const tiles = new Uint8Array(width * height);
  for (let i = 0; i < tiles.length; i += 4) {
    const v = u32();
    tiles[i] = v & 0xff;
    if (i + 1 < tiles.length) tiles[i + 1] = (v >>> 8) & 0xff;
    if (i + 2 < tiles.length) tiles[i + 2] = (v >>> 16) & 0xff;
    if (i + 3 < tiles.length) tiles[i + 3] = v >>> 24;
  }

  const w = createWorld({ seed, map: { width, height }, playerCount, stateCount, capacity, terrain: { width, height, tiles, starts }, ...(teams ? { teams } : {}), ...(victories ? { victories } : {}) });
  w.tick = tick;

  const streams = u32();
  if (streams !== w.rng.states.length) throw new RangeError('snapshot: RNG stream count mismatch');
  for (let i = 0; i < streams; i++) w.rng.states[i] = u32();
  for (let i = 0; i < playerCount; i++) w.nextSeq[i] = u32();

  const e = w.entities;
  e.highWater = u32();
  e.count = u32();
  e.freeCount = u32();
  for (let i = 0; i < e.freeCount; i++) e.freeList[i] = i32();
  for (let i = 0; i < e.highWater; i++) e.generation[i] = u32();
  for (let i = 0; i < e.highWater; i++) e.alive[i] = u32();

  for (const name of COLUMN_NAMES) {
    const col = w.cols[name];
    // Typed arrays convert on assignment; signed columns read back as signed.
    const signed = col instanceof Int32Array || col instanceof Int16Array;
    for (let i = 0; i < e.highWater; i++) col[i] = signed ? i32() : u32();
  }
  // The nav grid is derived from terrain plus building footprints; rebuild it
  // before flow fields are restored below.
  reapplyFootprints(w);

  const n = u32();
  for (let i = 0; i < n; i++) {
    const tick = u32();
    const player = u32();
    const seq = u32();
    const len = u32();
    const enc = Array.from({ length: len }, () => i32());
    const [command] = decodeCommand(enc, 0);
    const sc: ScheduledCommand = { tick, player, seq, command };
    w.commands.push(sc);
  }

  w.nav.nextFlowId = u32();
  const flows = u32();
  for (let i = 0; i < flows; i++) {
    const id = u32();
    const goal = u32();
    restoreFlow(w.nav, id, goal, u32());
  }
  const paths = u32();
  for (let i = 0; i < paths; i++) {
    const slot = u32();
    const len = u32();
    const path = new Int32Array(len);
    for (let k = 0; k < len; k++) path[k] = i32();
    w.nav.paths[slot] = path;
  }

  for (let pl = 0; pl < playerCount; pl++) {
    const vis = w.fog.visible[pl]!;
    const exp = w.fog.explored[pl]!;
    for (let k = 0; k < vis.length; k++) vis[k] = u32();
    for (let k = 0; k < exp.length; k++) exp[k] = u32();
  }

  for (const name of SIDE_FIELD_NAMES) {
    const field = w.sides[name];
    const signed = field instanceof Int32Array || field instanceof Int16Array;
    for (let k = 0; k < field.length; k++) field[k] = signed ? i32() : u32();
  }

  const terr = w.territory;
  for (let i = 0; i < terr.length; i += 4) {
    const v = u32();
    terr[i] = v & 0xff;
    if (i + 1 < terr.length) terr[i + 1] = (v >>> 8) & 0xff;
    if (i + 2 < terr.length) terr[i + 2] = (v >>> 16) & 0xff;
    if (i + 3 < terr.length) terr[i + 3] = v >>> 24;
  }
  const shots = u32();
  for (let i = 0; i < shots; i++) w.shots.push(i32());
  if (p !== count) throw new RangeError('snapshot: trailing data');
  return w;
}
