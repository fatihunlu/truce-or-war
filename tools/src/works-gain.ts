/**
 * What city works are worth in real matches (decision 0073). Plays AI matches
 * and, once a minute from the age that opens them, compares each side's income
 * with what the same side would make at that moment without its works.
 *
 * Usage: pnpm --filter @truce-or-war/tools works-gain -- --n 12 --seed 1
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { AiPlayer, DEFAULT_AI, WAR_STAGGER_TICKS, withDifficulty } from '@truce-or-war/ai';
import { AGES, CITY_WORKS, RESOURCES, WORKS_AGE } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { cappedRate, citySlots, commerceLimit, createMatch, matchWinner, rawRates, step, submitCommand, workLevel, type World } from '@truce-or-war/sim';
import { intArg } from './args.js';

const PLAYERS = 4;
const TICKS_PER_MIN = TICK_RATE * 60;
const FIRST_AGE = AGES.findIndex((a) => a.id === WORKS_AGE);

interface Sample {
  readonly cities: number;
  readonly works: number;
  /** Per resource: income without works, with them, and whether the limit held it back. */
  readonly without: readonly number[];
  readonly withWorks: readonly number[];
  readonly capped: readonly boolean[];
}

const incomes = (w: World, p: number): { income: number[]; capped: boolean[] } => {
  const raw = rawRates(w);
  return {
    income: RESOURCES.map((_, r) => cappedRate(w, raw, p, r)),
    capped: RESOURCES.map((_, r) => raw[p * RESOURCES.length + r]! >= commerceLimit(w, p, r)),
  };
};

function sample(w: World, p: number): Sample {
  const now = incomes(w, p);
  // The same moment without any works; the state is put back before the match goes on.
  const saved = [w.cols.works0.slice(), w.cols.works1.slice()] as const;
  w.cols.works0.fill(0);
  w.cols.works1.fill(0);
  const bare = incomes(w, p);
  w.cols.works0.set(saved[0]);
  w.cols.works1.set(saved[1]);
  const cities = citySlots(w, p);
  let works = 0;
  for (const c of cities) for (let k = 0; k < CITY_WORKS.length; k++) if (workLevel(w, c, k) > 0) works++;
  return { cities: cities.length, works, without: bare.income, withWorks: now.income, capped: now.capped };
}

function play(seed: number): Sample[] {
  const { world: w } = createMatch({ seed, playerCount: PLAYERS, unitsPerSide: 0, difficulties: Array.from({ length: PLAYERS }, () => 'normal' as const) });
  const ais = Array.from({ length: PLAYERS }, (_, k) => {
    const p = (k + seed) % PLAYERS;
    return new AiPlayer(p, { ...withDifficulty(DEFAULT_AI, 'normal'), warAtTick: DEFAULT_AI.warAtTick + k * WAR_STAGGER_TICKS, enemies: [0, 1, 2, 3].filter((q) => q !== p) });
  });
  const out: Sample[] = [];
  while (matchWinner(w) < 0) {
    for (const ai of ais) for (const cmd of ai.think(w)) submitCommand(w, ai.player, cmd);
    step(w);
    if (w.tick % TICKS_PER_MIN !== 0) continue;
    for (let p = 0; p < PLAYERS; p++) if (w.sides.age[p]! >= FIRST_AGE && citySlots(w, p).length > 0) out.push(sample(w, p));
  }
  return out;
}

const avg = (v: readonly number[]): number => (v.length === 0 ? 0 : v.reduce((a, b) => a + b, 0) / v.length);

function report(title: string, list: readonly Sample[]): void {
  console.log(`${title}: ${list.length} side-minutes, ${avg(list.map((s) => s.cities)).toFixed(1)} cities and ${avg(list.map((s) => s.works)).toFixed(1)} works`);
  const total = (pick: (s: Sample) => readonly number[]): number => avg(list.map((s) => pick(s).reduce((a, b) => a + b, 0)));
  RESOURCES.forEach((id, r) => {
    const [a, b] = [avg(list.map((s) => s.without[r]!)), avg(list.map((s) => s.withWorks[r]!))];
    console.log(`  ${id.padEnd(10)} ${a.toFixed(0).padStart(4)} -> ${b.toFixed(0).padStart(4)}  +${((b / a - 1) * 100).toFixed(1)}%  at its limit ${(avg(list.map((s) => Number(s.capped[r]))) * 100).toFixed(0)}% of the time`);
  });
  const [a, b] = [total((s) => s.without), total((s) => s.withWorks)];
  console.log(`  all        ${a.toFixed(0).padStart(4)} -> ${b.toFixed(0).padStart(4)}  +${((b / a - 1) * 100).toFixed(1)}%`);
}

if (process.argv.includes('--child')) {
  process.on('message', (seed: number) => process.send!(play(seed)));
} else {
  const argv = process.argv.slice(2);
  const n = intArg(argv, 'n', 12);
  const seeds = Array.from({ length: n }, (_, i) => intArg(argv, 'seed', 1) + i);
  const worker = async (): Promise<Sample[]> => {
    const out: Sample[] = [];
    const child = fork(fileURLToPath(import.meta.url), ['--child'], { execArgv: process.execArgv });
    for (let seed = seeds.shift(); seed !== undefined; seed = seeds.shift()) {
      out.push(...(await new Promise<Sample[]>((resolve, reject) => {
        child.once('message', resolve);
        child.once('exit', () => reject(new Error(`match ${seed} stopped early`)));
        child.send(seed!);
      })));
      child.removeAllListeners('exit');
    }
    child.kill();
    return out;
  };
  const all = (await Promise.all(Array.from({ length: Math.min(n, Math.max(1, availableParallelism() - 2)) }, worker))).flat();
  report('every side in the last age', all);
  report('with most works built', all.filter((s) => s.works >= s.cities * 4));
}
