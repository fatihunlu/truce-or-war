/**
 * M0 benchmark world: entities roam toward random targets near their team's
 * start corner. Integer and Q16.16 math only. This is a performance spike,
 * not the M1 ECS; it will be replaced.
 */
import { BENCH_KINDS, TEAM_COUNT } from '@truce-or-war/content';
import { FX_ONE, FX_SHIFT, SNAPSHOT_STRIDE, TICK_RATE, type MapInfo } from '@truce-or-war/protocol';
import { createPrng, nextInt, type Prng } from './prng.js';

export interface BenchWorld {
  tick: number;
  readonly count: number;
  readonly map: MapInfo;
  readonly rng: Prng;
  readonly kinds: Uint8Array;
  readonly teams: Uint8Array;
  /** Q16.16 tile coordinates. */
  readonly px: Int32Array;
  readonly pz: Int32Array;
  readonly tx: Int32Array;
  readonly tz: Int32Array;
  /** Q16.16 distance moved per tick. */
  readonly step: Int32Array;
}

const ROAM_RADIUS = 48;
const SPAWN_RADIUS = 20;

function teamCenter(team: number, map: MapInfo): [number, number] {
  const qx = team % 2 === 0 ? 1 : 3;
  const qz = team < 2 ? 1 : 3;
  return [Math.trunc((map.width * qx) / 4), Math.trunc((map.height * qz) / 4)];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function pickTarget(w: BenchWorld, id: number): void {
  const cx = w.px[id]! >> FX_SHIFT;
  const cz = w.pz[id]! >> FX_SHIFT;
  const x = clamp(cx + nextInt(w.rng, ROAM_RADIUS * 2 + 1) - ROAM_RADIUS, 0, w.map.width - 1);
  const z = clamp(cz + nextInt(w.rng, ROAM_RADIUS * 2 + 1) - ROAM_RADIUS, 0, w.map.height - 1);
  // Aim at the tile centre.
  w.tx[id] = (x << FX_SHIFT) + (FX_ONE >> 1);
  w.tz[id] = (z << FX_SHIFT) + (FX_ONE >> 1);
}

export function createBenchWorld(seed: number, count: number, map: MapInfo): BenchWorld {
  const w: BenchWorld = {
    tick: 0,
    count,
    map,
    rng: createPrng(seed),
    kinds: new Uint8Array(count),
    teams: new Uint8Array(count),
    px: new Int32Array(count),
    pz: new Int32Array(count),
    tx: new Int32Array(count),
    tz: new Int32Array(count),
    step: new Int32Array(count),
  };
  for (let id = 0; id < count; id++) {
    const team = id % TEAM_COUNT;
    const kind = nextInt(w.rng, BENCH_KINDS.length);
    const [cx, cz] = teamCenter(team, map);
    w.teams[id] = team;
    w.kinds[id] = kind;
    w.px[id] = clamp(cx + nextInt(w.rng, SPAWN_RADIUS * 2 + 1) - SPAWN_RADIUS, 0, map.width - 1) << FX_SHIFT;
    w.pz[id] = clamp(cz + nextInt(w.rng, SPAWN_RADIUS * 2 + 1) - SPAWN_RADIUS, 0, map.height - 1) << FX_SHIFT;
    // speedMilli tiles/s -> Q16.16 per tick. Max ~4000 * 65536 < 2^53.
    w.step[id] = Math.trunc((BENCH_KINDS[kind]!.speedMilli * FX_ONE) / (1000 * TICK_RATE));
    pickTarget(w, id);
  }
  return w;
}

/** Advances one tick. Entities are processed in ascending ID order. */
export function stepBenchWorld(w: BenchWorld): void {
  for (let id = 0; id < w.count; id++) {
    const dx = w.tx[id]! - w.px[id]!;
    const dz = w.tz[id]! - w.pz[id]!;
    const ax = Math.abs(dx);
    const az = Math.abs(dz);
    // Octagonal distance approximation: max + 3/8 min. Avoids sqrt.
    const dist = Math.max(ax, az) + ((Math.min(ax, az) * 3) >> 3);
    const step = w.step[id]!;
    if (dist <= step) {
      w.px[id] = w.tx[id]!;
      w.pz[id] = w.tz[id]!;
      pickTarget(w, id);
      continue;
    }
    // |dx| < 2^25 and step < 2^14, so the products stay exact.
    w.px[id] = w.px[id]! + Math.trunc((dx * step) / dist);
    w.pz[id] = w.pz[id]! + Math.trunc((dz * step) / dist);
  }
  w.tick++;
}

/** Writes positions into `out` (length >= count * SNAPSHOT_STRIDE). */
export function writePositions(w: BenchWorld, out: Int32Array): void {
  for (let id = 0; id < w.count; id++) {
    out[id * SNAPSHOT_STRIDE] = w.px[id]!;
    out[id * SNAPSHOT_STRIDE + 1] = w.pz[id]!;
  }
}

/** FNV-1a over the gameplay state of the bench world. M1 adds the real hashState(). */
export function hashBenchWorld(w: BenchWorld): number {
  let h = 0x811c9dc5;
  const mix = (v: number): void => {
    for (let s = 0; s < 32; s += 8) {
      h ^= (v >>> s) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
  };
  mix(w.tick);
  mix(w.rng.state);
  for (const arr of [w.px, w.pz, w.tx, w.tz, w.step]) {
    for (let i = 0; i < w.count; i++) mix(arr[i]!);
  }
  for (let i = 0; i < w.count; i++) mix((w.kinds[i]! << 8) | w.teams[i]!);
  return h >>> 0;
}
