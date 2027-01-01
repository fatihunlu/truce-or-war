/**
 * M1 gate checks in Node: identical hashes for identical seeds and commands,
 * and snapshot/restore that continues exactly like an uninterrupted run.
 */
import { describe, expect, it } from 'vitest';
import { COLUMN_NAMES } from './ecs/columns.js';
import { submitCommand } from './commands.js';
import { FX_ONE, fxFromInt } from './math/fixed.js';
import { rngInt, rngRange } from './math/rng.js';
import { createPrng, nextInt } from './prng.js';
import { hashState, restoreWorld, snapshotWorld } from './state.js';
import { step } from './step.js';
import { createWorld, despawn, spawnUnit, type World } from './world.js';

const MAP = { width: 256, height: 256 };
const PLAYERS = 4;
const UNITS = 500;

function build(seed: number): { w: World; handles: number[] } {
  const w = createWorld({ seed, map: MAP, playerCount: PLAYERS });
  const handles: number[] = [];
  for (let i = 0; i < UNITS; i++) {
    handles.push(
      spawnUnit(w, {
        kind: rngInt(w.rng, 'spawn', 5),
        owner: i % PLAYERS,
        x: fxFromInt(rngRange(w.rng, 'spawn', 0, 255)),
        y: fxFromInt(rngRange(w.rng, 'spawn', 0, 255)),
        speed: (FX_ONE >> 3) + rngInt(w.rng, 'spawn', FX_ONE >> 3),
      }),
    );
  }
  return { w, handles };
}

/**
 * A scripted "player input" stream, independent of world state: every few
 * ticks some player orders a group of their units somewhere, or stops them,
 * and occasionally a unit dies so slots get reused.
 */
function script(scriptSeed: number) {
  const r = createPrng(scriptSeed);
  return (w: World, handles: number[]): void => {
    if (w.tick % 7 !== 0) return;
    const player = nextInt(r, PLAYERS);
    const units = Array.from({ length: 1 + nextInt(r, 12) }, () => handles[nextInt(r, handles.length)]!);
    if (nextInt(r, 5) === 0) submitCommand(w, player, { kind: 'stop', units });
    else submitCommand(w, player, { kind: 'move', units, x: nextInt(r, 256 * FX_ONE), y: nextInt(r, 256 * FX_ONE) });
    if (nextInt(r, 9) === 0) {
      const i = nextInt(r, handles.length);
      despawn(w, handles[i]!);
      handles[i] = spawnUnit(w, { kind: 0, owner: player, x: fxFromInt(128), y: fxFromInt(128), speed: FX_ONE >> 3 });
    }
  };
}

function run(seed: number, ticks: number, scriptSeed = 77): string {
  const { w, handles } = build(seed);
  const input = script(scriptSeed);
  for (let t = 0; t < ticks; t++) {
    input(w, handles);
    step(w);
  }
  return hashState(w);
}

describe('hashState determinism', () => {
  it('same seed and commands give identical hashes across repeated runs', () => {
    const first = run(2026, 1200);
    for (let i = 0; i < 3; i++) expect(run(2026, 1200)).toBe(first);
  }, 30_000);

  it('different seeds or commands give different hashes', () => {
    const base = run(2026, 300);
    expect(run(2027, 300)).not.toBe(base);
    expect(run(2026, 300, 78)).not.toBe(base);
  });

  it('matches the recorded golden hash', () => {
    // Update deliberately when the rules or state layout change.
    expect(run(42, 600)).toMatchInlineSnapshot(`"fa7cff2c0498bdb1"`);
  });

  it('covers every column and the command queue', () => {
    const { w, handles } = build(5);
    submitCommand(w, 0, { kind: 'stop', units: [handles[0]!] });
    const base = hashState(w);
    for (const name of COLUMN_NAMES) {
      const col = w.cols[name];
      const old = col[3]!;
      col[3] = old + 1;
      expect(hashState(w), name).not.toBe(base);
      col[3] = old;
    }
    expect(hashState(w)).toBe(base);
    w.commands.length = 0;
    expect(hashState(w)).not.toBe(base);
  });
});

describe('snapshot and restore', () => {
  it('round-trips to identical bytes and hash', () => {
    const { w, handles } = build(9);
    const input = script(3);
    for (let t = 0; t < 100; t++) {
      input(w, handles);
      step(w);
    }
    const bytes = snapshotWorld(w);
    const restored = restoreWorld(bytes);
    expect(hashState(restored)).toBe(hashState(w));
    expect(snapshotWorld(restored)).toEqual(bytes);
  });

  it('restoring mid-match and continuing equals an uninterrupted run', () => {
    const TOTAL = 1000;
    const SPLIT = 435; // A command issued at tick 434 is still pending for tick 436.

    const { w: a, handles: ha } = build(31);
    const inputA = script(8);
    for (let t = 0; t < TOTAL; t++) {
      inputA(a, ha);
      step(a);
    }

    const { w: b0, handles: hb } = build(31);
    const inputB = script(8);
    for (let t = 0; t < SPLIT; t++) {
      inputB(b0, hb);
      step(b0);
    }
    // Pending commands cross the snapshot boundary.
    expect(b0.commands.length).toBeGreaterThan(0);
    const b = restoreWorld(snapshotWorld(b0));
    for (let t = SPLIT; t < TOTAL; t++) {
      inputB(b, hb);
      step(b);
    }
    expect(hashState(b)).toBe(hashState(a));
  });

  it('rejects corrupt snapshots', () => {
    const bytes = snapshotWorld(build(1).w);
    const badMagic = bytes.slice();
    badMagic[0] = badMagic[0]! ^ 0xff;
    expect(() => restoreWorld(badMagic)).toThrow(/magic/);
    const badVersion = bytes.slice();
    badVersion[4] = 99;
    expect(() => restoreWorld(badVersion)).toThrow(/version/);
    expect(() => restoreWorld(bytes.slice(0, bytes.length - 4))).toThrow(/truncated/);
    expect(() => restoreWorld(bytes.slice(0, bytes.length - 1))).toThrow(/truncated/);
  });
});
