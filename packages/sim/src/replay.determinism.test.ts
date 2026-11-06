import { describe, expect, it } from 'vitest';
import { createMatch, ReplayRecorder, runReplay, verifyReplay } from './replay.js';
import { scriptedOrders } from './scripted.js';
import { restoreWorld, snapshotWorld } from './state.js';
import { step } from './step.js';

const SETUP = { seed: 99, playerCount: 4, unitsPerSide: 40 };

function record(ticks: number) {
  const { world, sides } = createMatch(SETUP);
  const rec = new ReplayRecorder(SETUP);
  const orders = scriptedOrders(5, sides, 15);
  while (world.tick < ticks) {
    orders(world, rec);
    if (world.tick % 100 === 0) rec.checkpoint(world);
    step(world);
  }
  orders(world, rec); // a command issued on the final tick stays pending
  return rec.finish(world);
}

describe('replays', () => {
  it('reproduce every checkpoint and the final hash', () => {
    const replay = record(600);
    expect(replay.commands.length).toBeGreaterThan(30);
    expect(replay.checkpoints).toHaveLength(6);
    const v = verifyReplay(replay);
    expect(v.firstMismatch).toBeNull();
    expect(v.finalHash).toBe(replay.finalHash);
    expect(v.ok && v.contentMatches).toBe(true);
  });

  it('survive JSON round-trips', () => {
    const replay = JSON.parse(JSON.stringify(record(300)));
    expect(verifyReplay(replay).ok).toBe(true);
  });

  it('give the same result when snapshotted and restored mid-replay', () => {
    const replay = record(500);
    const r = runReplay(replay, (w) => (w.tick === 233 ? restoreWorld(snapshotWorld(w)) : undefined));
    expect(r.finalHash).toBe(replay.finalHash);
  });

  it('detect tampering at the first diverging checkpoint', () => {
    const replay = record(400);
    const tampered = { ...replay, commands: replay.commands.filter((_, i) => i !== 3) };
    const v = verifyReplay(tampered);
    expect(v.ok).toBe(false);
    expect(v.firstMismatch).not.toBeNull();
  });
});
