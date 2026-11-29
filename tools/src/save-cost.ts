/**
 * Cost of a save as a match goes on: how long `createSave` takes and how big
 * the save is, sampled every few minutes of a four-side scripted match. The
 * browser takes a resume save about every 10 seconds, so this must stay well
 * under a tick (50 ms).
 *
 * Usage: pnpm --filter @truce-or-war/tools save-cost -- [--seed 1] [--minutes 30]
 * Writes details to tools/out/save-cost.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { serialize } from 'node:v8';
import { TICK_RATE } from '@truce-or-war/protocol';
import { DEFAULT_AI, createOpponents, createSave, loadSave } from '@truce-or-war/ai';
import { ReplayRecorder, createMatch, matchWinner, step, submitCommand } from '@truce-or-war/sim';
import { intArg } from './args.js';

const argv = process.argv.slice(2);
const seed = intArg(argv, 'seed', 1);
const minutes = intArg(argv, 'minutes', 30);
const TICKS_PER_MIN = TICK_RATE * 60;
const SAMPLE_MIN = 5;
const REPEATS = 5;
const PLAYERS = 4;

const setup = { seed, playerCount: PLAYERS, unitsPerSide: 0 };
const { world } = createMatch(setup);
const recorder = new ReplayRecorder(setup);
const ais = createOpponents([1, 2, 3, 0], PLAYERS, DEFAULT_AI, 'normal');

interface Sample { minute: number; entities: number; createMs: number; cloneMs: number; loadMs: number; snapshotKb: number; replayCommands: number; totalKb: number }
const samples: Sample[] = [];

function sample(): void {
  let createMs = Infinity;
  let cloneMs = Infinity;
  let loadMs = Infinity;
  let save = createSave(world, ais, recorder, setup);
  for (let i = 0; i < REPEATS; i++) {
    const t0 = performance.now();
    save = createSave(world, ais, recorder, setup);
    createMs = Math.min(createMs, performance.now() - t0);
    const t1 = performance.now();
    structuredClone(save);
    cloneMs = Math.min(cloneMs, performance.now() - t1);
    const t2 = performance.now();
    loadSave(save);
    loadMs = Math.min(loadMs, performance.now() - t2);
  }
  samples.push({
    minute: world.tick / TICKS_PER_MIN,
    entities: world.entities.highWater,
    createMs: round(createMs),
    cloneMs: round(cloneMs),
    loadMs: round(loadMs),
    snapshotKb: Math.round(save.snapshot.byteLength / 1024),
    replayCommands: save.replay.commands.length,
    totalKb: Math.round(serialize(save).byteLength / 1024),
  });
}

const round = (ms: number): number => Math.round(ms * 100) / 100;

while (world.tick < minutes * TICKS_PER_MIN && matchWinner(world) < 0) {
  for (const ai of ais) for (const cmd of ai.think(world)) recorder.record(world.tick, submitCommand(world, ai.player, cmd));
  if (world.tick % 100 === 0) recorder.checkpoint(world);
  step(world);
  if (world.tick % (SAMPLE_MIN * TICKS_PER_MIN) === 0) sample();
}
sample();

mkdirSync('out', { recursive: true });
writeFileSync('out/save-cost.json', JSON.stringify({ seed, samples }, null, 2));
for (const s of samples) console.log(`min ${s.minute.toFixed(1)}: create ${s.createMs} ms, clone ${s.cloneMs} ms, load ${s.loadMs} ms, snapshot ${s.snapshotKb} KB, total ${s.totalKb} KB, ${s.replayCommands} commands`);
