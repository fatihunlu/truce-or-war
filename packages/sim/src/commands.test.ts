import { describe, expect, it } from 'vitest';
import { INPUT_DELAY_TICKS } from '@truce-or-war/protocol';
import { C_MOVING } from './ecs/columns.js';
import { slotOf } from './ecs/entities.js';
import { RESOURCE_COUNT } from '@truce-or-war/content';
import { TEST_GRANT, decodeCommand, encodeCommand, scheduleCommand, submitCommand } from './commands.js';
import { stockOf } from './sides.js';
import { FX_ONE, fxFromInt } from './math/fixed.js';
import { step, stepN } from './step.js';
import { createWorld, despawn, spawnUnit, type World } from './world.js';

const MAP = { width: 64, height: 64 };
const SPEED = FX_ONE >> 2; // 0.25 tiles per tick

function setup(): { w: World; a: number; b: number } {
  const w = createWorld({ seed: 1, map: MAP, playerCount: 2 });
  const a = spawnUnit(w, { kind: 0, owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: SPEED });
  const b = spawnUnit(w, { kind: 0, owner: 1, x: fxFromInt(20), y: fxFromInt(20), speed: SPEED });
  return { w, a, b };
}

const moving = (w: World, h: number): boolean => (w.cols.mask[slotOf(h)]! & C_MOVING) !== 0;

describe('grantResources (temporary testing aid)', () => {
  it('adds the grant to every resource of the issuing side only', () => {
    const { w } = setup();
    const before = Array.from({ length: RESOURCE_COUNT }, (_, r) => [stockOf(w.sides, 0, r), stockOf(w.sides, 1, r)] as const);
    submitCommand(w, 0, { kind: 'grantResources', units: [] });
    stepN(w, INPUT_DELAY_TICKS + 1);
    before.forEach(([mine, theirs], r) => {
      expect(stockOf(w.sides, 0, r)).toBe(mine + TEST_GRANT);
      expect(stockOf(w.sides, 1, r)).toBe(theirs);
    });
  });

  it('survives encoding, so replays can repeat it', () => {
    const out: number[] = [];
    encodeCommand({ kind: 'grantResources', units: [] }, out);
    expect(decodeCommand(out, 0)[0]).toEqual({ kind: 'grantResources', units: [] });
  });
});

describe('command scheduling', () => {
  it('executes after the input delay, not before', () => {
    const { w, a } = setup();
    const sc = submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(30), y: fxFromInt(10) });
    expect(sc.tick).toBe(INPUT_DELAY_TICKS);
    stepN(w, INPUT_DELAY_TICKS);
    expect(moving(w, a)).toBe(false);
    step(w);
    expect(moving(w, a)).toBe(true);
  });

  it('assigns increasing sequence numbers per player', () => {
    const { w, a, b } = setup();
    const s1 = submitCommand(w, 0, { kind: 'stop', units: [a] });
    const s2 = submitCommand(w, 0, { kind: 'stop', units: [a] });
    const s3 = submitCommand(w, 1, { kind: 'stop', units: [b] });
    expect([s1.seq, s2.seq, s3.seq]).toEqual([0, 1, 0]);
  });

  it('processes in (tick, player, seq) order regardless of arrival order', () => {
    const { w, a } = setup();
    const target = (x: number) => ({ kind: 'move', units: [a], x: fxFromInt(x), y: fxFromInt(10) }) as const;
    // Arrive out of order; the last one by (tick, player, seq) must win.
    scheduleCommand(w, { tick: 1, player: 0, seq: 5, command: target(40) });
    scheduleCommand(w, { tick: 1, player: 0, seq: 3, command: target(30) });
    scheduleCommand(w, { tick: 0, player: 0, seq: 9, command: target(50) });
    expect(w.commands.map((c) => c.seq)).toEqual([9, 3, 5]);
    stepN(w, 2);
    expect(w.cols.moveX[slotOf(a)]).toBe(fxFromInt(40));
  });

  it('rejects commands for past ticks', () => {
    const { w, a } = setup();
    stepN(w, 5);
    expect(scheduleCommand(w, { tick: 4, player: 0, seq: 0, command: { kind: 'stop', units: [a] } })).toBe(false);
    expect(w.commands).toHaveLength(0);
  });
});

describe('command validation', () => {
  it('ignores units owned by another player', () => {
    const { w, b } = setup();
    submitCommand(w, 0, { kind: 'move', units: [b], x: fxFromInt(1), y: fxFromInt(1) });
    stepN(w, INPUT_DELAY_TICKS + 1);
    expect(moving(w, b)).toBe(false);
  });

  it('ignores dead and stale handles', () => {
    const { w, a } = setup();
    despawn(w, a);
    const reused = spawnUnit(w, { kind: 0, owner: 0, x: 0, y: 0, speed: SPEED });
    expect(slotOf(reused)).toBe(slotOf(a));
    submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(5), y: fxFromInt(5) });
    stepN(w, INPUT_DELAY_TICKS + 1);
    expect(moving(w, reused)).toBe(false);
  });

  it('clamps move targets inside the map and rejects non-integer coordinates', () => {
    const { w, a } = setup();
    submitCommand(w, 0, { kind: 'move', units: [a], x: -FX_ONE * 100, y: fxFromInt(1000) });
    stepN(w, INPUT_DELAY_TICKS + 1);
    expect(w.cols.moveX[slotOf(a)]).toBe(0);
    expect(w.cols.moveY[slotOf(a)]).toBe(fxFromInt(MAP.height) - 1);
    submitCommand(w, 0, { kind: 'stop', units: [a] });
    submitCommand(w, 0, { kind: 'move', units: [a], x: 1.5, y: 0 });
    stepN(w, INPUT_DELAY_TICKS + 1);
    expect(moving(w, a)).toBe(false);
  });

  it('stop cancels movement', () => {
    const { w, a } = setup();
    submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(40), y: fxFromInt(10) });
    stepN(w, 5);
    submitCommand(w, 0, { kind: 'stop', units: [a] });
    stepN(w, INPUT_DELAY_TICKS + 1);
    const x = w.cols.posX[slotOf(a)];
    stepN(w, 5);
    expect(w.cols.posX[slotOf(a)]).toBe(x);
  });
});

describe('movement', () => {
  it('arrives exactly on the target and stops', () => {
    const { w, a } = setup();
    const tx = fxFromInt(13) + 12345;
    const ty = fxFromInt(14) + 999;
    submitCommand(w, 0, { kind: 'move', units: [a], x: tx, y: ty });
    stepN(w, 200);
    const s = slotOf(a);
    expect([w.cols.posX[s], w.cols.posY[s]]).toEqual([tx, ty]);
    expect(moving(w, a)).toBe(false);
  });

  it('moves at the configured speed', () => {
    const { w, a } = setup();
    submitCommand(w, 0, { kind: 'move', units: [a], x: fxFromInt(50), y: fxFromInt(10) });
    stepN(w, INPUT_DELAY_TICKS + 1 + 8);
    // 9 movement ticks at 0.25 tiles per tick along +x.
    expect(w.cols.posX[slotOf(a)]).toBe(fxFromInt(10) + 9 * SPEED);
  });
});
