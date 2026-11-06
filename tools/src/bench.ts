/**
 * Headless simulation benchmark: ticks the sim World in Node and reports
 * tick time, plus the cost of hashState() and snapshots.
 * Usage: pnpm bench [-- --count 500 --ticks 2400 --seed 1]
 * Writes the full result to tools/out/bench-sim.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { FX_ONE, createPrng, createWorld, fxFromInt, hashState, nextInt, snapshotWorld, spawnUnit, step, submitCommand } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const count = intArg(argv, 'count', 500);
const ticks = intArg(argv, 'ticks', 2400);
const seed = intArg(argv, 'seed', 1);
const PLAYERS = 4;
const WARMUP = 200;

const world = createWorld({ seed, map: { width: 256, height: 256 }, playerCount: PLAYERS });
const input = createPrng(seed ^ 0x5eed);
const handles: number[] = [];
for (let i = 0; i < count; i++) {
  handles.push(spawnUnit(world, { kind: i % 5, owner: i % PLAYERS, x: fxFromInt(nextInt(input, 256)), y: fxFromInt(nextInt(input, 256)), speed: FX_ONE >> 3 }));
}

/** Keeps every unit busy: each tick, one player re-targets a group of 20. */
function issueOrders(): void {
  const player = world.tick % PLAYERS;
  const units: number[] = [];
  for (let i = 0; i < 20; i++) units.push(handles[(nextInt(input, count / PLAYERS) * PLAYERS + player) % count]!);
  submitCommand(world, player, { kind: 'move', units, x: nextInt(input, 256 * FX_ONE), y: nextInt(input, 256 * FX_ONE) });
}

for (let i = 0; i < WARMUP; i++) {
  issueOrders();
  step(world);
}

const samples = new Float64Array(ticks);
for (let i = 0; i < ticks; i++) {
  issueOrders();
  const t0 = performance.now();
  step(world);
  samples[i] = performance.now() - t0;
}

function timeIt(fn: () => unknown, reps: number): number {
  const t0 = performance.now();
  for (let i = 0; i < reps; i++) fn();
  return (performance.now() - t0) / reps;
}
const hashMs = timeIt(() => hashState(world), 50);
const snapshotMs = timeIt(() => snapshotWorld(world), 50);
const snapshotBytes = snapshotWorld(world).byteLength;

const sorted = Array.from(samples).sort((a, b) => a - b);
const pct = (p: number): number => sorted[Math.floor((sorted.length - 1) * p)]!;
const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;

const result = {
  version: 2,
  kind: 'sim-tick',
  node: process.version,
  entities: count,
  ticks,
  seed,
  tickMs: { avg, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: sorted[sorted.length - 1]! },
  hashStateMs: hashMs,
  snapshotMs,
  snapshotBytes,
  budgetMs: 10,
  withinBudget: avg < 10,
  finalHash: hashState(world),
};

const outDir = new URL('../out/', import.meta.url);
mkdirSync(outDir, { recursive: true });
writeFileSync(new URL('bench-sim.json', outDir), `${JSON.stringify(result, null, 2)}\n`);

const f = (v: number): string => v.toFixed(4);
console.log(`sim tick: ${count} entities, ${ticks} ticks`);
console.log(`  avg ${f(avg)} ms  p95 ${f(result.tickMs.p95)} ms  p99 ${f(result.tickMs.p99)} ms  max ${f(result.tickMs.max)} ms`);
console.log(`  hashState ${f(hashMs)} ms  snapshot ${f(snapshotMs)} ms (${snapshotBytes} bytes)`);
console.log(`  budget 10 ms: ${result.withinBudget ? 'OK' : 'OVER'}  hash ${result.finalHash}`);
console.log('  details: tools/out/bench-sim.json');
