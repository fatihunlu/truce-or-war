/**
 * Generates maps for a range of seeds and summarises tile mix and fairness,
 * for every map type and side count (decision 0068), or one of each.
 * Usage: pnpm --filter @truce-or-war/tools map-stats -- --n 50 --seed 1 [--map wildwood] [--players 2]
 * Writes details to tools/out/map-stats.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_TYPES, MATCH_FORMATS, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, TILE_TYPES, mapGenFor } from '@truce-or-war/content';
import { createRng, floodPassable, generateMap } from '@truce-or-war/sim';
import { intArg, strArg } from './args.js';

const argv = process.argv.slice(2);
const n = intArg(argv, 'n', 50);
const seed = intArg(argv, 'seed', 1);
const onlyMap = strArg(argv, 'map', '');
const onlyPlayers = intArg(argv, 'players', 0);

const maps = MAP_TYPES.filter((m) => !onlyMap || m.id === onlyMap);
if (maps.length === 0) throw new Error(`unknown map type "${onlyMap}"`);
const sideCounts = [...new Set(MATCH_FORMATS.map((f) => f.players))].filter((p) => !onlyPlayers || p === onlyPlayers).sort();

const out: unknown[] = [];
const range = (xs: number[]): string => (xs.length ? `${Math.min(...xs)}..${Math.max(...xs)}` : '-');
const avg = (xs: number[]): string => (xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)).toFixed(1);
console.log('map          sides size  fail att  open forest hills mount  lake  sites/map  home forest  home open  reach%');
for (const m of maps) {
  for (const players of sideCounts) {
    const cfg = mapGenFor(m.id, players);
    const mix = new Array<number>(TILE_TYPES.length).fill(0);
    const attempts: number[] = [];
    const forest: number[] = [];
    const open: number[] = [];
    const reachShare: number[] = [];
    let mines = 0;
    let failures = 0;
    const rows: unknown[] = [];
    for (let s = seed; s < seed + n; s++) {
      try {
        const { terrain, report, attempt } = generateMap(cfg, createRng(s));
        attempts.push(attempt);
        let land = 0;
        for (const b of terrain.tiles) {
          mix[b & TILE_TYPE_MASK]!++;
          if (b & TILE_MINE_SITE) mines++;
          if ((b & TILE_TYPE_MASK) !== TILE.lake && (b & TILE_TYPE_MASK) !== TILE.mountain) land++;
        }
        // Share of the walkable land the first start can reach on foot (the rest is islands and enclosed valleys).
        const reach = floodPassable(terrain, terrain.starts[0]!.x, terrain.starts[0]!.y);
        let reached = 0;
        for (const r of reach) reached += r;
        reachShare.push(Math.floor((reached * 100) / Math.max(1, land)));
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
    const pct = (i: number): string => `${((100 * mix[i]!) / Math.max(1, total)).toFixed(1)}%`.padStart(6);
    console.log(
      `${m.id.padEnd(12)} ${String(players).padStart(5)} ${String(cfg.width).padStart(4)} ${String(failures).padStart(5)} ${avg(attempts).padStart(4)} ${pct(TILE.open)} ${pct(TILE.forest)} ${pct(TILE.hills)} ${pct(TILE.mountain)} ${pct(TILE.lake)} ${(mines / Math.max(1, n - failures)).toFixed(1).padStart(9)}  ${range(forest).padStart(11)}  ${range(open).padStart(9)}  ${avg(reachShare).padStart(6)}`,
    );
    out.push({ map: m.id, players, rows });
  }
}
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/map-stats.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log('details: tools/out/map-stats.json');
