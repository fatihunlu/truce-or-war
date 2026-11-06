/**
 * Headless simulation benchmark: ticks the sim in Node and reports tick time.
 * Usage: pnpm bench [-- --count 500 --ticks 2400 --seed 1]
 * Writes the full result to tools/out/bench-sim.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createBenchWorld, hashBenchWorld, stepBenchWorld } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const count = intArg(argv, 'count', 500);
const ticks = intArg(argv, 'ticks', 2400);
const seed = intArg(argv, 'seed', 1);
const WARMUP = 200;

const world = createBenchWorld(seed, count, { width: 256, height: 256 });
for (let i = 0; i < WARMUP; i++) stepBenchWorld(world);

const samples = new Float64Array(ticks);
for (let i = 0; i < ticks; i++) {
  const t0 = performance.now();
  stepBenchWorld(world);
  samples[i] = performance.now() - t0;
}
const sorted = Array.from(samples).sort((a, b) => a - b);
const pct = (p: number): number => sorted[Math.floor((sorted.length - 1) * p)]!;
const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;

const result = {
  version: 1,
  kind: 'sim-tick',
  node: process.version,
  entities: count,
  ticks,
  seed,
  tickMs: { avg, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: sorted[sorted.length - 1]! },
  budgetMs: 10,
  withinBudget: avg < 10,
  finalHash: hashBenchWorld(world).toString(16).padStart(8, '0'),
};

const outDir = new URL('../out/', import.meta.url);
mkdirSync(outDir, { recursive: true });
writeFileSync(new URL('bench-sim.json', outDir), `${JSON.stringify(result, null, 2)}\n`);

const f = (v: number): string => v.toFixed(4);
console.log(`sim tick: ${count} entities, ${ticks} ticks`);
console.log(`  avg ${f(avg)} ms  p95 ${f(result.tickMs.p95)} ms  p99 ${f(result.tickMs.p99)} ms  max ${f(result.tickMs.max)} ms`);
console.log(`  budget 10 ms: ${result.withinBudget ? 'OK' : 'OVER'}  hash ${result.finalHash}`);
console.log('  details: tools/out/bench-sim.json');
