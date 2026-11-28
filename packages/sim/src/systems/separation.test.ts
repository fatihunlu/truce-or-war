import { describe, expect, it } from 'vitest';
import { unitKindIndex } from '@truce-or-war/content';
import { slotOf } from '../ecs/entities.js';
import { submitCommand } from '../commands.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { stepN } from '../step.js';
import { unitSpeed } from '../units/stats.js';
import { createWorld, spawnUnit, type World } from '../world.js';

const CITIZEN = unitKindIndex('citizen');
const SPEAR = unitKindIndex('spearman');

function world(): World {
  const w = createWorld({ seed: 8, map: { width: 64, height: 64 }, playerCount: 2 });
  w.sides.smartCitizens[0] = 0;
  w.sides.smartCitizens[1] = 0;
  return w;
}

function unit(w: World, kind: number, x: number, y: number, owner = 0): number {
  return spawnUnit(w, { kind, owner, x, y, speed: unitSpeed(w, owner, kind) });
}

function pos(w: World, u: number): [number, number] {
  return [w.cols.posX[slotOf(u)]!, w.cols.posY[slotOf(u)]!];
}

function moved(w: World, u: number, from: readonly [number, number]): number {
  const [x, y] = pos(w, u);
  return Math.max(Math.abs(x - from[0]), Math.abs(y - from[1]));
}

describe('separation', () => {
  it('a unit sent through its own idle citizens leaves them where they stand', () => {
    // Regression (owner, 2026-11-28): one citizen given an order shoved the others aside.
    const w = world();
    const step = Math.floor((7 * FX_ONE) / 10);
    const idle = [0, 1, 2].map((i) => unit(w, CITIZEN, fxFromInt(20) + i * step, fxFromInt(20)));
    const mover = unit(w, CITIZEN, fxFromInt(24), fxFromInt(20) + FX_ONE / 2);
    stepN(w, 40);
    const before = idle.map((u) => pos(w, u));
    submitCommand(w, 0, { kind: 'move', units: [mover], x: fxFromInt(5), y: fxFromInt(20) });
    stepN(w, 200);
    idle.forEach((u, i) => expect(moved(w, u, before[i]!)).toBe(0));
    expect(pos(w, mover)[0] >> 16).toBeLessThan(8);
  });

  it('units standing on top of each other still spread apart', () => {
    const w = world();
    const a = unit(w, CITIZEN, fxFromInt(20), fxFromInt(20));
    const b = unit(w, CITIZEN, fxFromInt(20), fxFromInt(20));
    stepN(w, 40);
    expect(moved(w, a, pos(w, b))).toBeGreaterThan(FX_ONE / 2);
  });

  it('an enemy walking into standing units still pushes them', () => {
    const w = world();
    const guard = unit(w, SPEAR, fxFromInt(20), fxFromInt(20), 1);
    const start = pos(w, guard);
    const walker = unit(w, SPEAR, fxFromInt(24), fxFromInt(20));
    submitCommand(w, 0, { kind: 'move', units: [walker], x: fxFromInt(10), y: fxFromInt(20) });
    stepN(w, 60);
    expect(moved(w, guard, start)).toBeGreaterThan(0);
  });
});
