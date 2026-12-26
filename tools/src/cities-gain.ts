/**
 * What more cities are worth in real matches (decision 0081). Plays AI
 * matches and, once a minute, notes each side's cities, income, limits and
 * people, and what keeps a side below its city limit from founding one.
 *
 * Usage: pnpm --filter @truce-or-war/tools cities-gain -- --n 24 --seed 1 [--map id]
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { AiPlayer, DEFAULT_AI, WAR_STAGGER_TICKS, withDifficulty } from '@truce-or-war/ai';
import { RESOURCES } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import {
  buildingKindIndex, buildingPrice, canAfford, cappedRate, checkPlacement, citySlots, commerceLimit, createMatch, matchWinner, popCap, popUsed, rawRates, step, submitCommand, type World,
} from '@truce-or-war/sim';
import { intArg, strArg } from './args.js';

const PLAYERS = 4;
const TICKS_PER_MIN = TICK_RATE * 60;
const CITY = buildingKindIndex('city_center');

interface Sample {
  readonly minute: number;
  readonly cities: number;
  readonly income: readonly number[];
  readonly capped: readonly boolean[];
  readonly pop: number;
  readonly popCap: number;
  /** Why a side below its city limit has no more cities: 'full', 'price', 'noSpot' or 'could'. */
  readonly room: string;
  readonly age: number;
}

function room(w: World, p: number): string {
  if (citySlots(w, p).length >= w.sides.cityLimit[p]!) return 'full';
  if (!canAfford(w.sides, p, buildingPrice(w, p, CITY))) return 'price';
  for (let y = 0; y < w.map.height; y += 2) for (let x = 0; x < w.map.width; x += 2) if (checkPlacement(w, p, CITY, x, y).code === 'ok') return 'could';
  return 'noSpot';
}

function play(seed: number, map: string): Sample[] {
  const { world: w } = createMatch({ seed, playerCount: PLAYERS, unitsPerSide: 0, difficulties: Array.from({ length: PLAYERS }, () => 'normal' as const), ...(map ? { map } : {}) });
  const ais = Array.from({ length: PLAYERS }, (_, k) => {
    const p = (k + seed) % PLAYERS;
    return new AiPlayer(p, { ...withDifficulty(DEFAULT_AI, 'normal'), warAtTick: DEFAULT_AI.warAtTick + k * WAR_STAGGER_TICKS, enemies: [0, 1, 2, 3].filter((q) => q !== p) });
  });
  const out: Sample[] = [];
  while (matchWinner(w) < 0) {
    for (const ai of ais) for (const cmd of ai.think(w)) submitCommand(w, ai.player, cmd);
    step(w);
    if (w.tick % TICKS_PER_MIN !== 0) continue;
    const raw = rawRates(w);
    for (let p = 0; p < PLAYERS; p++) {
      const cities = citySlots(w, p).length;
      if (cities === 0) continue;
      out.push({
        minute: w.tick / TICKS_PER_MIN, cities, age: w.sides.age[p]!, pop: popUsed(w, p), popCap: popCap(w, p), room: room(w, p),
        income: RESOURCES.map((_, r) => cappedRate(w, raw, p, r)),
        capped: RESOURCES.map((_, r) => raw[p * RESOURCES.length + r]! >= commerceLimit(w, p, r)),
      });
    }
  }
  return out;
}

const avg = (v: readonly number[]): number => (v.length === 0 ? 0 : v.reduce((a, b) => a + b, 0) / v.length);
const share = (n: number, of: number): string => `${((n * 100) / Math.max(1, of)).toFixed(0)}%`;

function report(all: readonly Sample[]): void {
  for (const minute of [10, 15, 20, 25]) {
    const now = all.filter((s) => s.minute === minute);
    console.log(`minute ${minute}: ${now.length} sides`);
    for (let n = 1; n <= 6; n++) {
      const list = now.filter((s) => s.cities === n);
      if (list.length === 0) continue;
      const total = avg(list.map((s) => s.income.reduce((a, b) => a + b, 0)));
      const each = RESOURCES.map((id, r) => `${id} ${avg(list.map((s) => s.income[r]!)).toFixed(0)}${avg(list.map((s) => Number(s.capped[r]))) >= 0.5 ? '*' : ''}`).join(', ');
      console.log(`  ${n} cities (${share(list.length, now.length)}): income ${total.toFixed(0)}, people ${avg(list.map((s) => s.pop)).toFixed(0)}/${avg(list.map((s) => s.popCap)).toFixed(0)}, age ${avg(list.map((s) => s.age)).toFixed(1)} | ${each}`);
    }
    const why = ['full', 'price', 'noSpot', 'could'].map((k) => `${k} ${share(now.filter((s) => s.room === k).length, now.length)}`).join(', ');
    console.log(`  city limit: ${why}`);
  }
  console.log('(* = at its limit in half the cases or more)');
}

if (process.argv.includes('--child')) {
  process.on('message', (job: { seed: number; map: string }) => process.send!(play(job.seed, job.map)));
} else {
  const argv = process.argv.slice(2);
  const n = intArg(argv, 'n', 24);
  const map = strArg(argv, 'map', '');
  const seeds = Array.from({ length: n }, (_, i) => intArg(argv, 'seed', 1) + i);
  const worker = async (): Promise<Sample[]> => {
    const out: Sample[] = [];
    const child = fork(fileURLToPath(import.meta.url), ['--child'], { execArgv: process.execArgv });
    for (let seed = seeds.shift(); seed !== undefined; seed = seeds.shift()) {
      out.push(...(await new Promise<Sample[]>((resolve, reject) => {
        child.once('message', resolve);
        child.once('exit', () => reject(new Error(`match ${seed} stopped early`)));
        child.send({ seed, map });
      })));
      child.removeAllListeners('exit');
    }
    child.kill();
    return out;
  };
  report((await Promise.all(Array.from({ length: Math.min(n, Math.max(1, availableParallelism() - 2)) }, worker))).flat());
}
