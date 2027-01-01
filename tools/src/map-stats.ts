/**
 * Generates maps for a range of seeds and summarises tile mix and fairness,
 * for every map type and side count (decision 0068), or one of each. A second
 * table shows how equally far the city-states stand (decision 0093).
 * Usage: pnpm --filter @truce-or-war/tools map-stats -- --n 50 --seed 1 [--map wildwood] [--players 2]
 * Writes details to tools/out/map-stats.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MAP_TYPES, MATCH_FORMATS, START_NEIGHBOURS, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, TILE_TYPES, mapGenFor } from '@truce-or-war/content';
import { createRng, floodPassable, generateMap, walkField } from '@truce-or-war/sim';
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
/** City-states per land, side count and number per player: found as asked, maps tried, the walks to the first of each player, and how evenly the second lie. */
console.log('\ncity-states   sides each  as asked  maps  near: walk  longest/shortest (worst)  second: walk  one neighbour/the other (worst)  moved  ms');
for (const m of maps) {
  for (const players of sideCounts) {
    for (let each = 1; each <= m.cityStates.max; each++) {
      const cfg = mapGenFor(m.id, players);
      const tries: number[] = [];
      const walks: number[] = [];
      const spread: number[] = [];
      const second: number[] = [];
      const tilt: number[] = [];
      let asked = 0;
      // Maps with no room between neighbours, where the second ones stand near each player instead.
      let moved = 0;
      const t0 = performance.now();
      for (let s = seed; s < seed + n; s++) {
        const { terrain, attempt, cityStates } = generateMap(cfg, createRng(s), { perPlayer: each, second: m.cityStates.second });
        tries.push(attempt);
        if (cityStates.length === each * players) asked++;
        const fields = terrain.starts.map((p) => walkField(terrain, p.x, p.y));
        const walk = (p: number, k: number): number => fields[p]![cityStates[k]!.y * cfg.width + cityStates[k]!.x]! / 10;
        const own = terrain.starts.map((_, p) => walk(p, p));
        walks.push(...own);
        spread.push(Math.max(...own) / Math.min(...own));
        if (cityStates.length < 2 * players) continue;
        if (m.cityStates.second === 'own') {
          const more = terrain.starts.map((_, p) => walk(p, players + p));
          second.push(...more);
          tilt.push(Math.max(...more) / Math.min(...more));
        } else if (START_NEIGHBOURS[players]!.some(([a, b], k) => Math.max(walk(a, players + k), walk(b, players + k)) > 1.2 * Math.min(walk(a, players + k), walk(b, players + k)))) {
          moved++;
        } else {
          START_NEIGHBOURS[players]!.forEach(([a, b], k) => {
            const [x, y] = [walk(a, players + k), walk(b, players + k)];
            second.push((x + y) / 2);
            tilt.push(Math.max(x, y) / Math.min(x, y));
          });
        }
      }
      const ms = (performance.now() - t0) / n;
      const ratio = (xs: number[]): string => (xs.length ? `${(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2)} (${Math.max(...xs).toFixed(2)})` : '-');
      console.log(
        `${m.id.padEnd(13)} ${String(players).padStart(5)} ${String(each).padStart(4)} ${`${Math.round((asked * 100) / n)}%`.padStart(9)} ${avg(tries).padStart(5)}  ${avg(walks).padStart(10)}  ${ratio(spread).padStart(24)}  ${(second.length ? avg(second) : '-').padStart(12)}  ${ratio(tilt).padStart(33)} ${String(moved).padStart(6)} ${ms.toFixed(0).padStart(4)}`,
      );
      out.push({ map: m.id, players, each, asked, tries, walks, spread, second, tilt });
    }
  }
}
mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
writeFileSync(new URL('../out/map-stats.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log('details: tools/out/map-stats.json');
