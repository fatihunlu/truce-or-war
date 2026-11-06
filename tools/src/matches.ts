/**
 * Headless match runner.
 * Usage: pnpm matches -- --n <count> --seed <seed> [--ticks 1200]
 *
 * M0 placeholder: there are no matches yet, so it runs the benchmark world
 * for each seed and prints the final state hash. M5 replaces this with AI
 * versus AI matches and a metrics report.
 */
import { createBenchWorld, hashBenchWorld, stepBenchWorld } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const n = intArg(argv, 'n', 4);
const seed = intArg(argv, 'seed', 1);
const ticks = intArg(argv, 'ticks', 1200);

console.log(`M0 placeholder: ${n} headless bench runs, ${ticks} ticks each (real matches arrive in M5)`);
for (let i = 0; i < n; i++) {
  const s = seed + i;
  const w = createBenchWorld(s, 500, { width: 256, height: 256 });
  for (let t = 0; t < ticks; t++) stepBenchWorld(w);
  console.log(`  seed ${s}: hash ${hashBenchWorld(w).toString(16).padStart(8, '0')}`);
}
