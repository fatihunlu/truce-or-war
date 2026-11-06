/**
 * Headless match runner.
 * Usage: pnpm matches -- --n <count> --seed <seed> [--ticks 1200] [--units 125]
 *
 * Until the AI exists (M5), a match is the standard World driven by scripted
 * orders. Each run records a replay to tools/out/replays/, then re-simulates
 * it from scratch and checks every checkpoint hash.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { ReplayRecorder, createMatch, scriptedOrders, step, verifyReplay } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const n = intArg(argv, 'n', 4);
const seed = intArg(argv, 'seed', 1);
const ticks = intArg(argv, 'ticks', 1200);
const units = intArg(argv, 'units', 125);
const CHECKPOINT = 100;

const outDir = new URL('../out/replays/', import.meta.url);
mkdirSync(outDir, { recursive: true });

console.log(`${n} headless matches, ${ticks} ticks, ${units} units per side (scripted orders until the M5 AI)`);
let failures = 0;
for (let i = 0; i < n; i++) {
  const s = seed + i;
  const setup = { seed: s, playerCount: 4, unitsPerSide: units };
  const t0 = performance.now();
  const { world, sides } = createMatch(setup);
  const rec = new ReplayRecorder(setup);
  const orders = scriptedOrders(s ^ 0x6a7c, sides);
  while (world.tick < ticks) {
    orders(world, rec);
    if (world.tick % CHECKPOINT === 0) rec.checkpoint(world);
    step(world);
  }
  const replay = rec.finish(world);
  const ms = performance.now() - t0;
  writeFileSync(new URL(`seed-${s}.json`, outDir), JSON.stringify(replay));
  const v = verifyReplay(replay);
  if (!v.ok) failures++;
  const status = v.ok ? 'replay OK' : `REPLAY MISMATCH at tick ${v.firstMismatch?.tick ?? 'final'}`;
  console.log(`  seed ${s}: hash ${replay.finalHash}  ${replay.commands.length} commands  ${(ms / ticks).toFixed(2)} ms/tick  ${status}`);
}
console.log(`replays: tools/out/replays/  failures: ${failures}`);
if (failures > 0) process.exitCode = 1;
