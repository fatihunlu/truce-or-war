import { describe, expect, it } from 'vitest';
import { FOG_INTERVAL_TICKS, UNIT_KINDS } from '@truce-or-war/content';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { createWorld, despawn, spawnUnit } from '../world.js';
import { fogBytes, isExplored, isVisible } from './fog.js';

const SCOUT = UNIT_KINDS.findIndex((k) => k.id === 'scout');
const CITIZEN = UNIT_KINDS.findIndex((k) => k.id === 'citizen');

function world() {
  return createWorld({ seed: 3, map: { width: 64, height: 64 }, playerCount: 2 });
}

describe('fog of war', () => {
  it('reveals a disc of the unit sight radius for its owner only', () => {
    const w = world();
    spawnUnit(w, { kind: CITIZEN, owner: 0, x: fxFromInt(20), y: fxFromInt(20), speed: 0 });
    stepN(w, 1);
    const r = UNIT_KINDS[CITIZEN]!.sightTiles;
    expect(isVisible(w, 0, 20 + r, 20)).toBe(true);
    expect(isVisible(w, 0, 20 + r + 1, 20)).toBe(false);
    expect(isVisible(w, 0, 20 + r, 20 + r)).toBe(false); // outside the disc corner
    expect(isVisible(w, 1, 20, 20)).toBe(false);
  });

  it('uses each kind of sight radius', () => {
    const w = world();
    spawnUnit(w, { kind: SCOUT, owner: 0, x: fxFromInt(30), y: fxFromInt(30), speed: 0 });
    stepN(w, 1);
    expect(isVisible(w, 0, 30 + UNIT_KINDS[SCOUT]!.sightTiles, 30)).toBe(true);
  });

  it('keeps explored tiles after units leave, but not visibility', () => {
    const w = world();
    const h = spawnUnit(w, { kind: CITIZEN, owner: 0, x: fxFromInt(10), y: fxFromInt(10), speed: FX_ONE >> 1 });
    stepN(w, 1);
    submitCommand(w, 0, { kind: 'move', units: [h], x: fxFromInt(50), y: fxFromInt(50) });
    stepN(w, 200);
    expect(isVisible(w, 0, 10, 10)).toBe(false);
    expect(isExplored(w, 0, 10, 10)).toBe(true);
    expect(isVisible(w, 0, 50, 50)).toBe(true);
    despawn(w, h);
    stepN(w, FOG_INTERVAL_TICKS);
    expect(isVisible(w, 0, 50, 50)).toBe(false);
    expect(isExplored(w, 0, 50, 50)).toBe(true);
  });

  it('updates only every FOG_INTERVAL_TICKS', () => {
    const w = world();
    stepN(w, 1); // tick 0 recomputed (empty)
    spawnUnit(w, { kind: CITIZEN, owner: 0, x: fxFromInt(20), y: fxFromInt(20), speed: 0 });
    stepN(w, FOG_INTERVAL_TICKS - 1);
    expect(isVisible(w, 0, 20, 20)).toBe(false);
    stepN(w, 1);
    expect(isVisible(w, 0, 20, 20)).toBe(true);
  });

  it('exports per-tile bytes and is covered by hash and snapshots', () => {
    const w = world();
    spawnUnit(w, { kind: CITIZEN, owner: 1, x: fxFromInt(40), y: fxFromInt(5), speed: 0 });
    stepN(w, 5);
    const bytes = new Uint8Array(64 * 64);
    fogBytes(w, 1, bytes);
    expect(bytes[5 * 64 + 40]).toBe(2);
    expect(bytes[60 * 64 + 2]).toBe(0);
    const restored = restoreWorld(snapshotWorld(w));
    expect(restored.fog.explored[1]).toEqual(w.fog.explored[1]);
    const base = hashState(w);
    w.fog.explored[0]![3] = 1;
    expect(hashState(w)).not.toBe(base);
  });
});
