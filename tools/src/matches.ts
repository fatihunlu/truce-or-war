/**
 * Headless match runner.
 * Usage: pnpm matches -- --n <count> --seed <seed> [--ticks 1200]
 *
 * Until the AI exists (M5) a "match" is the real World on a generated map
 * with scripted group orders; it prints the final state hash per seed.
 * The replay-log runner arrives later in M1.
 */
import { MAP_GEN } from '@truce-or-war/content';
import { FX_ONE, createPrng, createWorld, hashState, nextInt, spawnStartingUnits, step, submitCommand } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const n = intArg(argv, 'n', 4);
const seed = intArg(argv, 'seed', 1);
const ticks = intArg(argv, 'ticks', 1200);

console.log(`${n} headless runs, ${ticks} ticks each (AI matches arrive in M5)`);
for (let i = 0; i < n; i++) {
  const s = seed + i;
  const w = createWorld({ seed: s, map: { width: MAP_GEN.width, height: MAP_GEN.height }, playerCount: 4, mapGen: MAP_GEN });
  const sides = spawnStartingUnits(w, 125);
  const input = createPrng(s ^ 0x6a7c);
  for (let t = 0; t < ticks; t++) {
    if (t % 40 === 0) {
      const p = (t / 40) % 4;
      const units = sides[p]!.slice(0, 1 + nextInt(input, 30));
      submitCommand(w, p, { kind: 'move', units, x: nextInt(input, 256 * FX_ONE), y: nextInt(input, 256 * FX_ONE) });
    }
    step(w);
  }
  console.log(`  seed ${s}: hash ${hashState(w)}`);
}
