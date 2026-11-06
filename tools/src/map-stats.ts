/**
 * Generates maps for a range of seeds and summarises tile mix and fairness.
 * Usage: pnpm --filter @truce-or-war/tools map-stats -- --n 50 --seed 1
 * Writes details to tools/out/map-stats.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_GEN, TILE_MINE_SITE, TILE_TYPE_MASK, TILE_TYPES } from '@truce-or-war/content';
import { createRng, generateMap } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const n = intArg(argv, 'n', 50);
const seed = intArg(argv, 'seed', 1);

const mix = new Array<number>(TILE_TYPES.length).fill(0);
let mines = 0;
const attempts: number[] = [];
const rows: unknown[] = [];
let failures = 0;
const forest: number[] = [];
const open: number[] = [];
for (let s = seed; s < seed + n; s++) {
  try {
    const { terrain, report, attempt } = generateMap(MAP_GEN, createRng(s));
    attempts.push(attempt);
    for (const b of terrain.tiles) {
      mix[b & TILE_TYPE_MASK]!++;
      if (b & TILE_MINE_SITE) mines++;
    }
    for (const r of report.starts) {
      forest.push(r.forest);
      open.push(r.open);
    }
    rows.push({ seed: s, attempt, starts: report.starts, startTiles: terrain.starts });
  } catch (e) {
    failures++;
    rows.push({ seed: s, error: String(e) });
  }
}
const total = mix.reduce((a, b) => a + b, 0);
const pct = (v: number): string => `${((100 * v) / Math.max(1, total)).toFixed(1)}%`;
const range = (xs: number[]): string => `${Math.min(...xs)}..${Math.max(...xs)}`;

mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/map-stats.json', import.meta.url), `${JSON.stringify(rows, null, 2)}\n`);
console.log(`maps: ${n} (seeds ${seed}..${seed + n - 1}), failures: ${failures}`);
console.log(`tile mix: ${TILE_TYPES.map((t, i) => `${t.id} ${pct(mix[i]!)}`).join(', ')}`);
console.log(`mine sites per map: ${(mines / Math.max(1, n - failures)).toFixed(1)}`);
console.log(`attempts: ${range(attempts)} (avg ${(attempts.reduce((a, b) => a + b, 0) / Math.max(1, attempts.length)).toFixed(2)})`);
console.log(`per start: forest ${range(forest)}, open ${range(open)}`);
console.log('details: tools/out/map-stats.json');
