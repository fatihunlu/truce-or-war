/**
 * Full headless match against the M3 scripted opponents.
 *
 * Sides 1-3 run the scripted opponent. Side 0 is either passive (it only
 * keeps its starting units, like an absent human) or scripted too. The run
 * stops at the first victory or at the time limit plus a minute. The replay
 * is recorded and re-verified from scratch.
 *
 * Usage: pnpm match -- [--seed 1] [--side0 passive|scripted] [--war 9] [easy|normal|hard|expert] [--map wildwood] [--citystates 1]
 *   --war: minute at which the opponents declare war (default from the script)
 * Writes details to tools/out/match-run.json and the replay to tools/out/replays/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { AGES, TECHS, UNIT_KINDS, VICTORY } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { DEFAULT_AI, createOpponents } from '@truce-or-war/ai';
import {
  C_UNIT, ReplayRecorder, atWar, citySlots, createMatch, matchWinner, popUsed, scoreOf, step, submitCommand, territoryCounts, verifyReplay,
  victoryReason, type World,
} from '@truce-or-war/sim';
import { intArg, strArg } from './args.js';

const argv = process.argv.slice(2);
const seed = intArg(argv, 'seed', 1);
const side0 = argv.includes('scripted') ? 'scripted' : 'passive';
const warMinute = intArg(argv, 'war', Math.floor(DEFAULT_AI.warAtTick / (TICK_RATE * 60)));
const TICKS_PER_MIN = TICK_RATE * 60;
const PLAYERS = 4;

const difficulty = (['easy', 'normal', 'hard', 'expert'] as const).find((d) => argv.includes(d)) ?? 'normal';
const map = strArg(argv, 'map', '');
/** City-states per player (decision 0093). */
const cityStates = intArg(argv, 'citystates', 0);
const setup = { seed, playerCount: PLAYERS, unitsPerSide: 0, difficulties: Array.from({ length: PLAYERS }, (_, p) => (p === 0 ? ('normal' as const) : difficulty)), ...(map ? { map } : {}), ...(cityStates ? { cityStates } : {}) };
const { world } = createMatch(setup);
const recorder = new ReplayRecorder(setup);
const options = { ...DEFAULT_AI, warAtTick: warMinute * TICKS_PER_MIN };
// Same opponents as in the browser; a scripted side 0 declares war last.
const ais = createOpponents(side0 === 'scripted' ? [1, 2, 3, 0] : [1, 2, 3], PLAYERS, options, difficulty);

function military(w: World, p: number): number {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && UNIT_KINDS[w.cols.kind[s]!]?.role === 'military') n++;
  }
  return n;
}

function techCount(w: World, p: number): number {
  let n = 0;
  for (let t = 0; t < TECHS.length; t++) if (w.sides.techs[p * TECHS.length + t] === 1) n++;
  return n;
}

interface Event { minute: number; text: string }
const events: Event[] = [];
const ageAt: number[][] = Array.from({ length: PLAYERS }, () => []);
const minuteOf = (w: World): number => Math.round((w.tick / TICKS_PER_MIN) * 10) / 10;
const samples: unknown[] = [];
const owners = new Map<number, number>();

const t0 = performance.now();
const end = VICTORY.timeLimitTicks + TICKS_PER_MIN;
while (world.tick < end && matchWinner(world) < 0) {
  for (const ai of ais) for (const cmd of ai.think(world)) recorder.record(world.tick, submitCommand(world, ai.player, cmd));
  if (world.tick % 100 === 0) recorder.checkpoint(world);
  step(world);
  if (world.tick % TICK_RATE === 0) {
    for (let p = 0; p < PLAYERS; p++) {
      const age = world.sides.age[p]!;
      if (ageAt[p]!.length < age) {
        ageAt[p]!.push(minuteOf(world));
        events.push({ minute: minuteOf(world), text: `side ${p} enters ${AGES[age]!.id}` });
      }
    }
    for (let s = 0; s < world.entities.highWater; s++) {
      const cities = citySlots(world, world.cols.owner[s]!);
      if (!cities.includes(s)) continue;
      const before = owners.get(s);
      if (before !== undefined && before !== world.cols.owner[s]) events.push({ minute: minuteOf(world), text: `side ${world.cols.owner[s]} captures a city of side ${before}` });
      owners.set(s, world.cols.owner[s]!);
    }
  }
  if (world.tick % TICKS_PER_MIN === 0) {
    const tiles = territoryCounts(world);
    samples.push({
      minute: world.tick / TICKS_PER_MIN,
      sides: Array.from({ length: PLAYERS }, (_, p) => ({
        age: world.sides.age[p], pop: popUsed(world, p), military: military(world, p), techs: techCount(world, p),
        cities: citySlots(world, p).length, minStability: Math.min(100, ...citySlots(world, p).map((s) => world.cols.stability[s]!)), revolts: citySlots(world, p).filter((s) => world.cols.revolt[s]! > 0).length, tiles: tiles[p], score: scoreOf(world, p, tiles[p]).total, atWarWith0: atWar(world.sides, p, 0),
      })),
    });
  }
}
const ms = performance.now() - t0;
const replay = recorder.finish(world);
const check = verifyReplay(replay);
const winner = matchWinner(world);

const outDir = new URL('../out/', import.meta.url);
mkdirSync(new URL('replays/', outDir), { recursive: true });
writeFileSync(new URL(`replays/match-${seed}.json`, outDir), JSON.stringify(replay));
const result = {
  seed, side0, warMinute, minutes: world.tick / TICKS_PER_MIN, winner, reason: winner >= 0 ? victoryReason(world, winner) : 'none',
  msPerTick: ms / world.tick, replayVerified: check.ok, ageAt, events, samples,
};
writeFileSync(new URL('match-run.json', outDir), `${JSON.stringify(result, null, 2)}\n`);

console.log(`match: seed ${seed}, side 0 ${side0}, opponents declare war at minute ${warMinute}`);
console.log(`  result: ${winner >= 0 ? `side ${winner} wins by ${result.reason}` : 'no winner'} at minute ${result.minutes.toFixed(1)}`);
console.log(`  ages (minute entered Classical/Medieval/Gunpowder/Discovery): ${ageAt.map((a, p) => `${p}: ${a.join('/') || '-'}`).join('  ')}`);
for (const e of events.filter((x) => x.text.includes('captures')).slice(0, 8)) console.log(`  ${e.minute.toFixed(1)}  ${e.text}`);
const last = samples[samples.length - 1] as { sides: { pop: number; military: number; techs: number; score: number }[] } | undefined;
if (last) console.log(`  last minute: ${last.sides.map((s, p) => `${p}: pop ${s.pop} army ${s.military} techs ${s.techs} score ${s.score}`).join(' | ')}`);
console.log(`  ${result.msPerTick.toFixed(3)} ms per tick; replay ${check.ok ? 'verified' : 'MISMATCH'}`);
console.log('  details: tools/out/match-run.json');
if (!check.ok) process.exitCode = 1;
