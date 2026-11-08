/**
 * Headless simulation benchmark on a generated map: ticks the sim World in
 * Node under a heavy order load and reports tick time, plus the cost of
 * hashState() and snapshots.
 * Usage: pnpm bench [-- --count 500 --ticks 2400 --seed 1 --war]
 * --war: all sides at war and every order is an attack-move toward the map
 * centre, so armies meet and fight (combat load).
 * Writes the full result to tools/out/bench-sim.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { MAP_GEN, UNIT_KINDS } from '@truce-or-war/content';
import { FX_ONE, createPrng, createWorld, fxFromInt, hashState, nextInt, passable, snapshotWorld, spawnUnit, step, submitCommand } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const count = intArg(argv, 'count', 500);
const ticks = intArg(argv, 'ticks', 2400);
const seed = intArg(argv, 'seed', 1);
const PLAYERS = 4;
const WARMUP = 200;
const war = argv.includes('--war');

const world = createWorld({ seed, map: { width: 256, height: 256 }, playerCount: PLAYERS, mapGen: MAP_GEN });
const input = createPrng(seed ^ 0x5eed);
const handles: number[] = [];
for (let i = 0; i < count; i++) {
  // Spawn on open tiles around the owner's start.
  const owner = i % PLAYERS;
  const s = world.terrain.starts[owner]!;
  let x: number;
  let y: number;
  do {
    x = s.x + nextInt(input, 31) - 15;
    y = s.y + nextInt(input, 31) - 15;
  } while (!passable(world.nav.grid, x, y));
  handles.push(spawnUnit(world, { kind: i % UNIT_KINDS.length, owner, x: fxFromInt(x), y: fxFromInt(y), speed: FX_ONE >> 3 }));
}

if (war) {
  for (let a = 0; a < PLAYERS; a++) for (let b = a + 1; b < PLAYERS; b++) submitCommand(world, a, { kind: 'declareWar', units: [], target: b });
}

/**
 * Every 5 ticks one side orders a group somewhere on the map, alternating
 * groups of 20 (shared flow field) and 4 (A* per unit).
 */
function issueOrders(): void {
  if (world.tick % 5 !== 0) return;
  const turn = world.tick / 5;
  const player = turn % PLAYERS;
  const size = turn % 2 === 0 ? 20 : 4;
  const units: number[] = [];
  for (let i = 0; i < size; i++) units.push(handles[(nextInt(input, count / PLAYERS) * PLAYERS + player) % count]!);
  if (war) {
    // Toward the centre, where the four sides meet.
    const x = (96 + nextInt(input, 64)) * FX_ONE;
    const y = (96 + nextInt(input, 64)) * FX_ONE;
    submitCommand(world, player, { kind: 'attackMove', units, x, y });
  } else submitCommand(world, player, { kind: 'move', units, x: nextInt(input, 256 * FX_ONE), y: nextInt(input, 256 * FX_ONE) });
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
const hashMs = timeIt(() => hashState(world), 20);
const snapshotMs = timeIt(() => snapshotWorld(world), 20);
const snapshotBytes = snapshotWorld(world).byteLength;

const sorted = Array.from(samples).sort((a, b) => a - b);
const pct = (p: number): number => sorted[Math.floor((sorted.length - 1) * p)]!;
const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
const over16 = sorted.filter((v) => v > 16).length;

const result = {
  version: 3,
  kind: 'sim-tick',
  node: process.version,
  entities: count,
  ticks,
  seed,
  tickMs: { avg, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: sorted[sorted.length - 1]! },
  ticksOver16ms: over16,
  activeFlows: world.nav.flows.length,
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

const f = (v: number): string => v.toFixed(3);
let survivors = 0;
for (let i = 0; i < world.entities.highWater; i++) if (world.entities.alive[i] === 1) survivors++;
console.log(`sim tick: ${count} entities${war ? ' at war' : ''}, ${ticks} ticks, generated map, group orders every 5 ticks; ${survivors} alive at the end`);
console.log(`  avg ${f(avg)} ms  p95 ${f(result.tickMs.p95)} ms  p99 ${f(result.tickMs.p99)} ms  max ${f(result.tickMs.max)} ms  >16ms: ${over16}`);
console.log(`  hashState ${f(hashMs)} ms  snapshot ${f(snapshotMs)} ms (${snapshotBytes} bytes)`);
console.log(`  budget 10 ms avg: ${result.withinBudget ? 'OK' : 'OVER'}  hash ${result.finalHash}`);
console.log('  details: tools/out/bench-sim.json');
