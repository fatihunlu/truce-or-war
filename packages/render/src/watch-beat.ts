/**
 * The city watch's beat (decision 0053). In peace the Guardhouse's guards are
 * cosmetic: no simulation state, worked out by the renderer on the animation
 * clock. Each guard walks a round of posts around the city, stands each post
 * for about ten seconds looking about, and every few posts goes into the
 * Guardhouse and comes out again. They walk around buildings, woods, rock and
 * water on a small tile grid around the city.
 *
 * Pure logic (no Three.js), so it can be tested; watch.ts draws the guards.
 */
import { TILE, TILE_TYPE_MASK } from '@truce-or-war/content';

/** Seconds a guard stands at a post (plus or minus POST_JITTER). */
export const POST_SECONDS = 10;
const POST_JITTER = 1;
/** Seconds inside the Guardhouse between rounds. */
const INSIDE_MIN = 5;
const INSIDE_MAX = 8;
/** Walking pace in tiles per second, and the ground covered by one full stride (two steps). */
export const WALK_SPEED = 0.95;
const STRIDE = 0.62;
/** How fast a guard turns (radians per second) and eases between standing and walking (per second). */
const TURN_RATE = 5;
const WALK_BLEND = 4;
/** Posts lie within this many tiles of the city centre; the grid reaches a little further. */
const BEAT_RADIUS = 10;
const GRID_MARGIN = 3;
/** Posts stand at least this far apart, and clear of the Guardhouse door. */
const POST_SPACING = 2.5;
const DOOR_CLEAR = 1.6;
/** A post in front of a building stands this far from its edge. */
const FRONT_GAP = 1.25;
/** A guard's body is this wide either side of its path. */
const BODY = 0.22;
const TAU = Math.PI * 2;

/**
 * The Guardhouse door per age, from the footprint's centre: it faces +z (the
 * camera). Guards wait at `outZ`, then walk through the doorway to `inZ`,
 * where the walls hide them. Matches the recipes in tools/src/asset-recipes.ts.
 */
export const GUARDHOUSE_DOOR: readonly { readonly x: number; readonly inZ: number }[] = [
  { x: 0, inZ: -0.2 },
  { x: 0, inZ: -0.15 },
  { x: -0.3, inZ: 0 },
  { x: 0, inZ: -0.1 },
  { x: 0, inZ: -0.2 },
];
const DOOR_OUT_Z = 1.35;

/** Tiles guards keep off: woods (trees stand there), rock and water. */
function blockedTile(b: number): boolean {
  const t = b & TILE_TYPE_MASK;
  return t === TILE.forest || t === TILE.mountain || t === TILE.lake;
}

export interface BeatMap {
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
}

/** Walkable tiles in a window of the map: 1 = free. */
export class BeatGrid {
  readonly free: Uint8Array;

  constructor(readonly x0: number, readonly z0: number, readonly w: number, readonly h: number) {
    this.free = new Uint8Array(w * h);
  }

  cellAt(x: number, z: number): number {
    const i = Math.floor(x) - this.x0;
    const j = Math.floor(z) - this.z0;
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }

  isFree(x: number, z: number): boolean {
    const c = this.cellAt(x, z);
    return c >= 0 && this.free[c] === 1;
  }
}

/** Footprints and blockers are (x, z, half-edge) triples, in tiles. */
export function buildGrid(
  map: BeatMap, x0: number, z0: number, x1: number, z1: number, fp: Float32Array, fpCount: number, bl: Float32Array = fp, blCount = 0,
): BeatGrid {
  const ax = Math.max(0, Math.floor(x0));
  const az = Math.max(0, Math.floor(z0));
  const bx = Math.min(map.width - 1, Math.floor(x1));
  const bz = Math.min(map.height - 1, Math.floor(z1));
  const g = new BeatGrid(ax, az, Math.max(1, bx - ax + 1), Math.max(1, bz - az + 1));
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) g.free[j * g.w + i] = blockedTile(map.tiles[(az + j) * map.width + ax + i] ?? 0) ? 0 : 1;
  }
  const block = (list: Float32Array, n: number): void => {
    for (let b = 0; b < n; b++) {
      const fx = list[b * 3]!;
      const fz = list[b * 3 + 1]!;
      const half = list[b * 3 + 2]!;
      for (let z = Math.floor(fz - half + 0.05); z <= Math.floor(fz + half - 0.05); z++) {
        for (let x = Math.floor(fx - half + 0.05); x <= Math.floor(fx + half - 0.05); x++) {
          const c = g.cellAt(x + 0.5, z + 0.5);
          if (c >= 0) g.free[c] = 0;
        }
      }
    }
  };
  block(fp, fpCount);
  block(bl, blCount);
  return g;
}

/** Cells reachable from (x, z) over free cells (8 ways, no cutting corners): 1 = reachable. */
function flood(g: BeatGrid, x: number, z: number): Uint8Array {
  const seen = new Uint8Array(g.w * g.h);
  const start = g.cellAt(x, z);
  if (start < 0) return seen;
  const queue = new Int32Array(g.w * g.h);
  let head = 0;
  let tail = 0;
  seen[start] = 1;
  queue[tail++] = start;
  while (head < tail) {
    const c = queue[head++]!;
    forNeighbours(g, c, (n) => {
      if (seen[n] === 0) {
        seen[n] = 1;
        queue[tail++] = n;
      }
    });
  }
  return seen;
}

function forNeighbours(g: BeatGrid, c: number, visit: (n: number) => void): void {
  const i = c % g.w;
  const j = (c - i) / g.w;
  const free = (di: number, dj: number): boolean => {
    const a = i + di;
    const b = j + dj;
    return a >= 0 && b >= 0 && a < g.w && b < g.h && g.free[b * g.w + a] === 1;
  };
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (free(di, dj)) visit((j + dj) * g.w + i + di);
  for (const [di, dj] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    if (free(di, dj) && free(di, 0) && free(0, dj)) visit((j + dj) * g.w + i + di);
  }
}

/** True when a body walking from a to b stays on free cells (the end cells themselves are not checked). */
export function lineFree(g: BeatGrid, ax: number, az: number, bx: number, bz: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return true;
  const nx = (-dz / d) * BODY;
  const nz = (dx / d) * BODY;
  const startCell = g.cellAt(ax, az);
  const endCell = g.cellAt(bx, bz);
  const steps = Math.ceil(d / 0.2);
  for (let k = 1; k < steps; k++) {
    const px = ax + (dx * k) / steps;
    const pz = az + (dz * k) / steps;
    for (const s of [0, 1, -1]) {
      const c = g.cellAt(px + nx * s, pz + nz * s);
      if (c === startCell || c === endCell) continue;
      if (c < 0 || g.free[c] === 0) return false;
    }
  }
  return true;
}

/**
 * A walk from (sx, sz) to (tx, tz) as flat [x, z, ...] points, around what
 * blocks the grid, with corners cut where the way is clear. Falls back to a
 * straight line when there is no way.
 */
export function findPath(g: BeatGrid, sx: number, sz: number, tx: number, tz: number): number[] {
  const s = g.cellAt(sx, sz);
  const t = g.cellAt(tx, tz);
  if (s < 0 || t < 0 || s === t || lineFree(g, sx, sz, tx, tz)) return [sx, sz, tx, tz];
  const prev = new Int32Array(g.w * g.h).fill(-1);
  const queue = new Int32Array(g.w * g.h);
  let head = 0;
  let tail = 0;
  prev[s] = s;
  queue[tail++] = s;
  while (head < tail && prev[t] === -1) {
    const c = queue[head++]!;
    forNeighbours(g, c, (n) => {
      if (prev[n] === -1) {
        prev[n] = c;
        queue[tail++] = n;
      }
    });
  }
  if (prev[t] === -1) return [sx, sz, tx, tz];
  const cells: number[] = [];
  for (let c = prev[t]!; c !== s; c = prev[c]!) cells.push(c);
  const pts: number[] = [sx, sz];
  for (let k = cells.length - 1; k >= 0; k--) {
    const c = cells[k]!;
    const i = c % g.w;
    pts.push(g.x0 + i + 0.5, g.z0 + (c - i) / g.w + 0.5);
  }
  pts.push(tx, tz);
  // Pull the string: from each point, jump to the farthest one in clear view.
  const n = pts.length / 2;
  const out = [pts[0]!, pts[1]!];
  let i = 0;
  while (i < n - 1) {
    let j = n - 1;
    while (j > i + 1 && !lineFree(g, pts[i * 2]!, pts[i * 2 + 1]!, pts[j * 2]!, pts[j * 2 + 1]!)) j--;
    out.push(pts[j * 2]!, pts[j * 2 + 1]!);
    i = j;
  }
  return out;
}

/** A place a guard stands, facing `face` (radians about y; 0 looks toward +z). */
export interface Post {
  readonly x: number;
  readonly z: number;
  readonly face: number;
}

/** Distance from a point to a footprint's square, 0 inside it. */
function toFootprint(x: number, z: number, fx: number, fz: number, half: number): number {
  const dx = Math.max(0, Math.abs(x - fx) - half);
  const dz = Math.max(0, Math.abs(z - fz) - half);
  return Math.hypot(dx, dz);
}

/**
 * The posts of a Guardhouse's round, in order around the city: first in front
 * of the city's buildings (guarding them, facing the street), then on rings
 * around the city centre (facing out). Only places guards can walk to from the
 * Guardhouse door.
 */
export function choosePosts(
  g: BeatGrid, cityX: number, cityZ: number, doorX: number, doorZ: number, fp: Float32Array, fpCount: number, own: number, want: number, seed: number,
): Post[] {
  const reach = flood(g, doorX, doorZ);
  const fronts: Post[] = [];
  for (let b = 0; b < fpCount; b++) {
    if (b === own) continue;
    const fx = fp[b * 3]!;
    const fz = fp[b * 3 + 1]!;
    const half = fp[b * 3 + 2]!;
    if (Math.hypot(fx - cityX, fz - cityZ) > BEAT_RADIUS) continue;
    fronts.push({ x: fx, z: fz + half + FRONT_GAP, face: 0 });
    // A city centre is guarded on its sides too.
    if (half >= 1.4) {
      fronts.push({ x: fx + half + FRONT_GAP, z: fz + 0.3, face: Math.PI / 2 }, { x: fx - half - FRONT_GAP, z: fz + 0.3, face: -Math.PI / 2 });
    }
  }
  fronts.sort((a, b) => Math.hypot(a.x - cityX, a.z - cityZ) - Math.hypot(b.x - cityX, b.z - cityZ));
  const rings: Post[] = [];
  const turn = (seed % 360) * (Math.PI / 180);
  for (const [r, n] of [[5.5, 8], [8.5, 10]] as const) {
    for (let k = 0; k < n; k++) {
      const a = turn + (k * TAU) / n + (r > 6 ? Math.PI / n : 0);
      rings.push({ x: cityX + Math.sin(a) * r, z: cityZ + Math.cos(a) * r, face: a });
    }
  }
  const out: Post[] = [];
  const fits = (p: Post): boolean => {
    const c = g.cellAt(p.x, p.z);
    if (c < 0 || g.free[c] === 0 || reach[c] === 0) return false;
    if (Math.hypot(p.x - doorX, p.z - doorZ) < DOOR_CLEAR) return false;
    for (let b = 0; b < fpCount; b++) if (toFootprint(p.x, p.z, fp[b * 3]!, fp[b * 3 + 1]!, fp[b * 3 + 2]!) < 0.45) return false;
    return out.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= POST_SPACING);
  };
  const take = (list: readonly Post[], upTo: number): void => {
    for (const p of list) if (out.length < upTo && fits(p)) out.push(p);
  };
  take(fronts, Math.ceil(want * 0.6));
  // Rings alternate inner and outer, so the round goes in and out of the streets.
  const mixed: Post[] = [];
  for (let k = 0; k < 10; k++) {
    if (k < 8) mixed.push(rings[k]!);
    mixed.push(rings[8 + k]!);
  }
  take(mixed, want);
  take(fronts, want);
  if (out.length === 0) out.push({ x: doorX + 1, z: doorZ + 0.4, face: 0 });
  out.sort((a, b) => Math.atan2(a.x - cityX, a.z - cityZ) - Math.atan2(b.x - cityX, b.z - cityZ));
  return out;
}

/* -------------------------------------------------------------------- guards */

export const GUARD_WALK = 0;
export const GUARD_POST = 1;
export const GUARD_INSIDE = 2;

const TO_POST = 0;
const TO_DOOR = 1;
const TO_INSIDE = 2;
const TO_OUTSIDE = 3;

export interface Guard {
  state: number;
  goal: number;
  x: number;
  z: number;
  /** Facing (radians about y; 0 looks toward +z), and where it is turning to. */
  yaw: number;
  targetYaw: number;
  /** Flat [x, z, ...] walk, and the index of the next point. */
  path: number[];
  next: number;
  /** Seconds left at a post or inside. */
  timer: number;
  /** Seconds in the current state (animation). */
  since: number;
  post: number;
  dir: number;
  /** Posts left before the next visit to the Guardhouse. */
  untilHome: number;
  speed: number;
  /** Walk cycle angle, and 0 standing .. 1 walking. */
  phase: number;
  walk: number;
  readonly seed: number;
  rng: number;
}

export interface StationSeen {
  readonly handle: number;
  readonly x: number;
  readonly z: number;
  readonly owner: number;
  /** Guards on the round. */
  readonly guards: number;
  readonly age: number;
  /** Officers are out as real units: no round. */
  readonly onDuty: boolean;
  readonly cityX: number;
  readonly cityZ: number;
}

export interface StationBeat {
  readonly handle: number;
  readonly owner: number;
  age: number;
  readonly x: number;
  readonly z: number;
  cityX: number;
  cityZ: number;
  doorOutX: number;
  doorOutZ: number;
  doorInX: number;
  doorInZ: number;
  sig: number;
  grid: BeatGrid | null;
  posts: Post[];
  readonly guards: Guard[];
  onDuty: boolean;
  seen: number;
}

/** Small seeded random numbers, so a station's round looks the same every time. */
function rand(g: Guard): number {
  g.rng = (Math.imul(g.rng, 1664525) + 1013904223) >>> 0;
  return g.rng / 4294967296;
}

function hash(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function angleTo(from: number, to: number, maxStep: number): number {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return from + Math.max(-maxStep, Math.min(maxStep, d));
}

export class Beat {
  readonly stations = new Map<number, StationBeat>();
  private frame = 0;

  constructor(private readonly map: BeatMap) {}

  /** Steps every round by `dt` seconds. Stations not in `seen` are dropped. */
  update(seen: readonly StationSeen[], fp: Float32Array, fpCount: number, bl: Float32Array, blCount: number, dt: number): void {
    this.frame++;
    for (const s of seen) {
      let st = this.stations.get(s.handle);
      if (!st || st.owner !== s.owner) {
        st = this.create(s, fp, fpCount, bl, blCount);
        this.stations.set(s.handle, st);
      }
      st.seen = this.frame;
      this.refresh(st, s, fp, fpCount, bl, blCount);
      this.staff(st, s.guards);
      if (s.onDuty) {
        st.onDuty = true;
        continue;
      }
      if (st.onDuty) {
        // Back from duty: they come out of the Guardhouse one by one.
        st.onDuty = false;
        st.guards.forEach((g, i) => this.goInside(g, 0.8 + i * 1.3));
      }
      for (const g of st.guards) this.step(st, g, dt);
    }
    for (const [h, st] of this.stations) if (st.seen !== this.frame) this.stations.delete(h);
  }

  private create(s: StationSeen, fp: Float32Array, fpCount: number, bl: Float32Array, blCount: number): StationBeat {
    const st: StationBeat = {
      handle: s.handle, owner: s.owner, age: -1, x: s.x, z: s.z, cityX: s.cityX, cityZ: s.cityZ,
      doorOutX: 0, doorOutZ: 0, doorInX: 0, doorInZ: 0, sig: -1, grid: null, posts: [], guards: [], onDuty: s.onDuty, seen: 0,
    };
    this.refresh(st, s, fp, fpCount, bl, blCount);
    // A round already going: guards start at their posts, partway through their watch.
    for (let i = 0; i < s.guards; i++) {
      const g = this.newGuard(st, i);
      const n = st.posts.length;
      g.post = Math.floor((i * n) / Math.max(1, s.guards)) % n;
      const p = st.posts[g.post]!;
      g.x = p.x + (i >= n ? ((i % 3) - 1) * 0.5 : 0);
      g.z = p.z + (i >= n ? 0.5 : 0);
      g.yaw = g.targetYaw = p.face;
      g.state = GUARD_POST;
      g.timer = rand(g) * POST_SECONDS;
      g.since = 3;
      st.guards.push(g);
    }
    return st;
  }

  private newGuard(st: StationBeat, i: number): Guard {
    const seed = hash(st.handle * 31 + i);
    const g: Guard = {
      state: GUARD_INSIDE, goal: TO_POST, x: st.doorInX, z: st.doorInZ, yaw: 0, targetYaw: 0, path: [], next: 0, timer: 0, since: 0,
      post: i, dir: i % 2 === 0 ? 1 : -1, untilHome: 0, speed: WALK_SPEED, phase: 0, walk: 0, seed, rng: seed || 1,
    };
    g.speed = WALK_SPEED * (0.92 + 0.16 * rand(g));
    g.untilHome = 1 + Math.floor(rand(g) * 3);
    g.phase = rand(g) * TAU;
    return g;
  }

  /** Door, city, grid and posts; rebuilt when the buildings around change. */
  private refresh(st: StationBeat, s: StationSeen, fp: Float32Array, fpCount: number, bl: Float32Array, blCount: number): void {
    const door = GUARDHOUSE_DOOR[Math.min(Math.max(0, s.age), GUARDHOUSE_DOOR.length - 1)]!;
    const x0 = Math.min(s.cityX - BEAT_RADIUS, s.x - 2) - GRID_MARGIN;
    const z0 = Math.min(s.cityZ - BEAT_RADIUS, s.z - 2) - GRID_MARGIN;
    const x1 = Math.max(s.cityX + BEAT_RADIUS, s.x + 2) + GRID_MARGIN;
    const z1 = Math.max(s.cityZ + BEAT_RADIUS, s.z + 2) + GRID_MARGIN;
    let sig = (s.age * 7919 + Math.round(s.cityX * 4) * 31 + Math.round(s.cityZ * 4) * 17 + s.guards * 3) >>> 0;
    let own = -1;
    for (let b = 0; b < fpCount; b++) {
      const fx = fp[b * 3]!;
      const fz = fp[b * 3 + 1]!;
      if (fx < x0 - 2 || fx > x1 + 2 || fz < z0 - 2 || fz > z1 + 2) continue;
      if (Math.abs(fx - s.x) < 1e-3 && Math.abs(fz - s.z) < 1e-3) own = b;
      sig = (Math.imul(sig ^ (Math.round(fx * 2) * 73856093) ^ (Math.round(fz * 2) * 19349663) ^ Math.round(fp[b * 3 + 2]! * 4), 16777619) + 1) >>> 0;
    }
    for (let b = 0; b < blCount; b++) {
      const bx = bl[b * 3]!;
      const bz = bl[b * 3 + 1]!;
      if (bx < x0 || bx > x1 || bz < z0 || bz > z1) continue;
      sig = (Math.imul(sig ^ (Math.round(bx * 4) * 83492791) ^ Math.round(bz * 4), 16777619) + 7) >>> 0;
    }
    if (sig === st.sig && st.grid) return;
    st.sig = sig;
    st.age = s.age;
    st.cityX = s.cityX;
    st.cityZ = s.cityZ;
    st.doorOutX = s.x + door.x;
    st.doorOutZ = s.z + DOOR_OUT_Z;
    st.doorInX = s.x + door.x;
    st.doorInZ = s.z + door.inZ;
    st.grid = buildGrid(this.map, x0, z0, x1, z1, fp, fpCount, bl, blCount);
    // The way to the door stays open, whatever stands by it.
    for (const dz of [0, 1]) {
      const c = st.grid.cellAt(st.doorOutX, st.doorOutZ + dz);
      if (c >= 0) st.grid.free[c] = 1;
    }
    const want = Math.max(4, Math.min(9, s.guards + 3));
    st.posts = choosePosts(st.grid, s.cityX, s.cityZ, st.doorOutX, st.doorOutZ, fp, fpCount, own, want, hash(st.handle));
    // Walkers find a new way; a guard whose post is gone takes the nearest one.
    for (const g of st.guards) {
      if (g.post >= st.posts.length) g.post = g.post % st.posts.length;
      if (g.state === GUARD_WALK && (g.goal === TO_POST || g.goal === TO_DOOR)) this.walkTo(st, g, g.goal);
    }
  }

  /** Adds guards (from inside the Guardhouse) or sends extra ones home. */
  private staff(st: StationBeat, n: number): void {
    for (let i = st.guards.length; i < n; i++) {
      const g = this.newGuard(st, i);
      this.goInside(g, 0.6 + (i - st.guards.length) * 1.4);
      g.post = Math.floor((i * st.posts.length) / Math.max(1, n)) % st.posts.length;
      st.guards.push(g);
    }
    if (st.guards.length > n) st.guards.length = n;
  }

  private goInside(g: Guard, seconds: number): void {
    g.state = GUARD_INSIDE;
    g.timer = seconds;
    g.since = 0;
    g.walk = 0;
  }

  private walkTo(st: StationBeat, g: Guard, goal: number): void {
    g.goal = goal;
    g.state = GUARD_WALK;
    g.since = 0;
    if (goal === TO_INSIDE) g.path = [g.x, g.z, st.doorInX, st.doorInZ];
    else if (goal === TO_OUTSIDE) g.path = [st.doorInX, st.doorInZ, st.doorOutX, st.doorOutZ];
    else {
      const p = goal === TO_DOOR ? { x: st.doorOutX, z: st.doorOutZ } : st.posts[g.post]!;
      g.path = st.grid ? findPath(st.grid, g.x, g.z, p.x, p.z) : [g.x, g.z, p.x, p.z];
    }
    g.next = 1;
  }

  private step(st: StationBeat, g: Guard, dt: number): void {
    g.since += dt;
    if (g.state === GUARD_WALK) {
      let left = dt * g.speed;
      while (left > 0 && g.next < g.path.length / 2) {
        const tx = g.path[g.next * 2]!;
        const tz = g.path[g.next * 2 + 1]!;
        const dx = tx - g.x;
        const dz = tz - g.z;
        const d = Math.hypot(dx, dz);
        if (d > 1e-4) g.targetYaw = Math.atan2(dx, dz);
        if (d <= left) {
          g.x = tx;
          g.z = tz;
          left -= d;
          g.next++;
        } else {
          g.x += (dx / d) * left;
          g.z += (dz / d) * left;
          left = 0;
        }
      }
      g.phase = (g.phase + (dt * TAU * g.speed) / STRIDE) % TAU;
      if (g.next >= g.path.length / 2) this.arrive(st, g);
    } else if (g.state === GUARD_POST) {
      g.timer -= dt;
      // Halfway through the watch, a short turn to look along the street.
      const face = st.posts[g.post]?.face ?? g.targetYaw;
      const shift = g.since > 5 && g.since < 8 ? ((g.seed & 2) === 0 ? 0.45 : -0.45) : 0;
      g.targetYaw = face + shift;
      if (g.timer <= 0) this.depart(st, g);
    } else {
      g.timer -= dt;
      if (g.timer <= 0) {
        g.x = st.doorInX;
        g.z = st.doorInZ;
        g.yaw = g.targetYaw = 0;
        this.walkTo(st, g, TO_OUTSIDE);
      }
    }
    g.yaw = angleTo(g.yaw, g.targetYaw, TURN_RATE * dt);
    const want = g.state === GUARD_WALK ? 1 : 0;
    g.walk += Math.max(-WALK_BLEND * dt, Math.min(WALK_BLEND * dt, want - g.walk));
  }

  private arrive(st: StationBeat, g: Guard): void {
    if (g.goal === TO_POST) {
      g.state = GUARD_POST;
      g.timer = POST_SECONDS + (rand(g) * 2 - 1) * POST_JITTER;
      g.since = 0;
      g.targetYaw = st.posts[g.post]?.face ?? g.targetYaw;
    } else if (g.goal === TO_DOOR) {
      this.walkTo(st, g, TO_INSIDE);
    } else if (g.goal === TO_INSIDE) {
      this.goInside(g, INSIDE_MIN + rand(g) * (INSIDE_MAX - INSIDE_MIN));
    } else {
      g.untilHome = 2 + Math.floor(rand(g) * 3);
      g.post = (g.post + g.dir + st.posts.length) % st.posts.length;
      this.walkTo(st, g, TO_POST);
    }
  }

  private depart(st: StationBeat, g: Guard): void {
    g.untilHome--;
    if (g.untilHome <= 0) this.walkTo(st, g, TO_DOOR);
    else {
      g.post = (g.post + g.dir + st.posts.length) % st.posts.length;
      this.walkTo(st, g, TO_POST);
    }
  }
}

/* --------------------------------------------------------------------- poses */

/** Joint angles of a guard, in radians (and tiles for `bob`). Arms and legs turn about x: negative swings forward. */
export interface GuardPose {
  bob: number;
  lean: number;
  roll: number;
  headYaw: number;
  headRoll: number;
  armL: number;
  armR: number;
  legL: number;
  legR: number;
  /** Whole body toppling forward (a fallen officer). */
  fall: number;
}

export function newPose(): GuardPose {
  return { bob: 0, lean: 0, roll: 0, headYaw: 0, headRoll: 0, armL: 0, armR: 0, legL: 0, legR: 0, fall: 0 };
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/** Head turns while on watch: [seconds, yaw] keys, the sign flipped for half the guards. */
const LOOK_KEYS: readonly (readonly [number, number])[] = [[0, 0], [1.4, 0], [2.1, 0.8], [3.7, 0.8], [4.6, -0.75], [6.2, -0.75], [6.9, 0], [8.4, 0], [8.9, 0.35], [9.8, 0.35], [10.4, 0]];

function lookAt(t: number): number {
  for (let k = 1; k < LOOK_KEYS.length; k++) {
    const [t1, v1] = LOOK_KEYS[k]!;
    if (t <= t1) {
      const [t0, v0] = LOOK_KEYS[k - 1]!;
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
  }
  return 0;
}

/** The walk cycle at `phase`, weighted by `w` (0 standing .. 1 walking). */
export function walkPose(phase: number, w: number, out: GuardPose): GuardPose {
  const s = Math.sin(phase);
  out.legL = 0.62 * s * w;
  out.legR = -out.legL;
  // Arms swing against the legs; the weapon arm only a little, held a touch forward.
  out.armL = -0.5 * s * w;
  out.armR = (-0.16 - 0.07 * s) * w;
  out.bob = 0.035 * Math.abs(Math.cos(phase)) * w;
  out.roll = 0.065 * s * w;
  out.lean = 0.08 * w;
  out.headRoll = -out.roll * 0.6;
  out.headYaw = 0;
  out.fall = 0;
  return out;
}

/** A guard on the round: walking, or standing watch (breathing, looking about, grounding the spear on arrival). */
export function beatPose(g: Guard, time: number, out: GuardPose): GuardPose {
  walkPose(g.phase, g.walk, out);
  const still = 1 - g.walk;
  out.bob += 0.006 * Math.sin(time * 2.2 + (g.seed % 97)) * still;
  if (g.state === GUARD_POST) {
    out.headYaw = lookAt(g.since) * ((g.seed & 1) === 0 ? 1 : -1) * still;
    // Arriving: the spear comes up and down to the ground.
    if (g.since < 0.7) {
      const k = Math.sin((Math.PI * g.since) / 0.7);
      out.armR -= 0.3 * k;
      out.bob -= 0.012 * k;
    }
  }
  return out;
}

/** An officer on duty (a real unit): walking while it moves, leaning and thrusting as it fights. */
export function dutyPose(moving: boolean, time: number, seed: number, tilt: number, lunge: number, out: GuardPose): GuardPose {
  walkPose(time * TAU * 2.4 + (seed % 97), moving ? 1 : 0, out);
  out.lean += tilt;
  out.armR -= Math.min(1.3, Math.max(0, lunge) * 6 + Math.max(0, tilt) * 1.5);
  return out;
}
