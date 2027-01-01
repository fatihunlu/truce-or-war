/** Hold position and patrol (decision 0091). */
import { describe, expect, it } from 'vitest';
import { unitKindIndex } from '@truce-or-war/content';
import { ENT_STRIDE, ENT_WORKS, UNIT_HOLDS, UNIT_PATROLS, type Command } from '@truce-or-war/protocol';
import { isAlive, slotOf } from '../ecs/entities.js';
import { decodeCommand, encodeCommand, submitCommand } from '../commands.js';
import { buildDigest } from '../digest.js';
import { FX_ONE, fxFromInt } from '../math/fixed.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { stepN } from '../step.js';
import { unitSpeed } from '../units/stats.js';
import { writeRenderSnapshot } from '../view.js';
import { createWorld, spawnUnit, type World } from '../world.js';
import { ORDER_ATTACK_MOVE, ORDER_HOLD, ORDER_IDLE, ORDER_MOVE, ORDER_PATROL } from './combat.js';

const SPEAR = unitKindIndex('spearman');
const ARCHER = unitKindIndex('archer');
const CITIZEN = unitKindIndex('citizen');
const CATAPULT = unitKindIndex('catapult');
const at = (n: number): number => fxFromInt(n) + FX_ONE / 2;

function world(): World {
  const w = createWorld({ seed: 3, map: { width: 64, height: 64 }, playerCount: 3 });
  for (let p = 0; p < 3; p++) w.sides.smartCitizens[p] = 0;
  submitCommand(w, 0, { kind: 'declareWar', units: [], target: 1 });
  stepN(w, 3);
  return w;
}

function unit(w: World, kind: number, owner: number, x: number, y: number): number {
  return spawnUnit(w, { kind, owner, x: at(x), y: at(y), speed: unitSpeed(w, owner, kind) });
}

const x = (w: World, h: number): number => w.cols.posX[slotOf(h)]! / FX_ONE;
const place = (w: World, h: number): [number, number] => [w.cols.posX[slotOf(h)]!, w.cols.posY[slotOf(h)]!];
const order = (w: World, h: number): number => w.cols.order[slotOf(h)]!;

describe('hold position', () => {
  it('keeps a soldier on its spot with an enemy in sight, where an idle one goes after it', () => {
    const run = (hold: boolean): { moved: boolean; hurt: boolean } => {
      const w = world();
      const mine = unit(w, SPEAR, 0, 20, 30);
      const enemy = unit(w, CITIZEN, 1, 25, 30);
      const from = place(w, mine);
      if (hold) submitCommand(w, 0, { kind: 'hold', units: [mine] });
      const full = w.cols.hp[slotOf(enemy)]!;
      stepN(w, 200);
      return { moved: place(w, mine).some((v, i) => v !== from[i]), hurt: !isAlive(w.entities, enemy) || w.cols.hp[slotOf(enemy)]! < full };
    };
    expect(run(false)).toEqual({ moved: true, hurt: true });
    expect(run(true)).toEqual({ moved: false, hurt: false });
  });

  it('strikes what comes within reach, and stays when it leaves again', () => {
    const w = world();
    const archer = unit(w, ARCHER, 0, 20, 30);
    submitCommand(w, 0, { kind: 'hold', units: [archer] });
    const from = place(w, archer);
    const enemy = unit(w, CITIZEN, 1, 23, 30);
    const full = w.cols.hp[slotOf(enemy)]!;
    stepN(w, 45);
    expect(w.cols.hp[slotOf(enemy)]!).toBeLessThan(full);
    submitCommand(w, 1, { kind: 'move', units: [enemy], x: at(50), y: at(30) });
    stepN(w, 400);
    expect(place(w, archer)).toEqual(from);
    expect(order(w, archer)).toBe(ORDER_HOLD);
    expect(w.cols.target[slotOf(archer)]).toBe(0);
  });

  it('halts a march, holds an engine too, and only stops the unarmed', () => {
    const w = world();
    const units = [unit(w, SPEAR, 0, 20, 30), unit(w, CATAPULT, 0, 20, 34), unit(w, CITIZEN, 0, 20, 38)];
    submitCommand(w, 0, { kind: 'move', units, x: at(50), y: at(34) });
    stepN(w, 40);
    submitCommand(w, 0, { kind: 'hold', units });
    stepN(w, 3);
    const from = units.map((h) => place(w, h));
    stepN(w, 100);
    expect(units.map((h) => place(w, h))).toEqual(from);
    expect(units.map((h) => order(w, h))).toEqual([ORDER_HOLD, ORDER_HOLD, ORDER_IDLE]);
  });

  it('ends with the next order, queued or not, and with Stop', () => {
    for (const next of [{ kind: 'move', x: at(40), y: at(30), queue: true }, { kind: 'attackMove', x: at(40), y: at(30) }, { kind: 'stop' }] as const) {
      const w = world();
      const h = unit(w, SPEAR, 0, 20, 30);
      submitCommand(w, 0, { kind: 'hold', units: [h] });
      stepN(w, 5);
      submitCommand(w, 0, { ...next, units: [h] } as Command);
      stepN(w, 20);
      expect(order(w, h)).toBe(next.kind === 'move' ? ORDER_MOVE : next.kind === 'attackMove' ? ORDER_ATTACK_MOVE : ORDER_IDLE);
      expect(x(w, h) > 20.6).toBe(next.kind !== 'stop');
    }
  });
});

describe('patrol', () => {
  it('walks between where it stood and the point, again and again', () => {
    const w = world();
    const h = unit(w, SPEAR, 0, 20, 30);
    submitCommand(w, 0, { kind: 'patrol', units: [h], x: at(32), y: at(30) });
    let turns = 0;
    let far = true;
    for (let i = 0; i < 2400; i++) {
      stepN(w, 1);
      if (far ? x(w, h) > 31 : x(w, h) < 22) {
        turns++;
        far = !far;
      }
    }
    expect(turns).toBeGreaterThanOrEqual(4);
    expect(order(w, h)).toBe(ORDER_PATROL);
  });

  it('fights what it meets, then goes on with its beat', () => {
    const w = world();
    const guards = [30, 31, 32].map((y) => unit(w, SPEAR, 0, 20, y));
    submitCommand(w, 0, { kind: 'patrol', units: guards, x: at(36), y: at(31) });
    const enemy = unit(w, CITIZEN, 1, 28, 36);
    for (let i = 0; i < 1200 && isAlive(w.entities, enemy); i++) stepN(w, 1);
    expect(isAlive(w.entities, enemy)).toBe(false);
    let [low, high] = [64, 0];
    for (let i = 0; i < 1600; i++) {
      stepN(w, 1);
      low = Math.min(low, x(w, guards[0]!));
      high = Math.max(high, x(w, guards[0]!));
    }
    expect(low).toBeLessThan(23);
    expect(high).toBeGreaterThan(33);
    for (const h of guards) expect(order(w, h)).toBe(ORDER_PATROL);
  });

  it('leaves the unarmed where they are, and gives way to a queued order', () => {
    const w = world();
    const [guard, citizen] = [unit(w, SPEAR, 0, 20, 30), unit(w, CITIZEN, 0, 20, 33)];
    const from = place(w, citizen);
    submitCommand(w, 0, { kind: 'patrol', units: [guard, citizen], x: at(32), y: at(30) });
    stepN(w, 60);
    expect(place(w, citizen)).toEqual(from);
    submitCommand(w, 0, { kind: 'move', units: [guard], x: at(20), y: at(50), queue: true });
    stepN(w, 1500);
    expect(order(w, guard)).toBe(ORDER_IDLE);
    expect(w.cols.posY[slotOf(guard)]! / FX_ONE).toBeGreaterThan(48);
  });
});

describe('standing orders', () => {
  it('keep to their order when the group re-forms', () => {
    const w = world();
    const line = [30, 31, 32].map((y) => unit(w, SPEAR, 0, 20, y));
    submitCommand(w, 0, { kind: 'hold', units: line });
    stepN(w, 5);
    const from = line.map((h) => place(w, h));
    submitCommand(w, 0, { kind: 'formation', units: line, formation: 1 });
    stepN(w, 60);
    expect(line.map((h) => place(w, h))).toEqual(from);
    expect(line.map((h) => order(w, h))).toEqual([ORDER_HOLD, ORDER_HOLD, ORDER_HOLD]);
  });

  it('survive encoding, saving and loading', () => {
    for (const cmd of [{ kind: 'hold', units: [7, 9] }, { kind: 'patrol', units: [7], x: 100, y: 200 }, { kind: 'patrol', units: [7], x: 100, y: 200, formation: 2 }] as const) {
      const out: number[] = [];
      encodeCommand(cmd, out);
      expect(decodeCommand(out, 0)).toEqual([cmd, out.length]);
    }
    const w = world();
    const [a, b] = [unit(w, SPEAR, 0, 20, 30), unit(w, SPEAR, 0, 20, 40)];
    submitCommand(w, 0, { kind: 'hold', units: [a] });
    submitCommand(w, 0, { kind: 'patrol', units: [b], x: at(34), y: at(40) });
    stepN(w, 150);
    const copy = restoreWorld(snapshotWorld(w));
    stepN(w, 600);
    stepN(copy, 600);
    expect(hashState(copy)).toBe(hashState(w));
    expect([order(copy, a), order(copy, b)]).toEqual([ORDER_HOLD, ORDER_PATROL]);
  });

  it('are shown to their own side, and to a view with all revealed, and are not idleness', () => {
    const w = world();
    const units = [20, 24, 28].map((y) => unit(w, SPEAR, 0, 20, y));
    submitCommand(w, 0, { kind: 'hold', units: [units[0]!] });
    submitCommand(w, 0, { kind: 'patrol', units: [units[1]!], x: at(30), y: at(24) });
    stepN(w, 10);
    const seen = (viewer: number): number[] => {
      const out = new Int32Array(w.entities.highWater * ENT_STRIDE);
      writeRenderSnapshot(w, viewer, out);
      return units.map((h) => out[slotOf(h) * ENT_STRIDE + ENT_WORKS]!);
    };
    expect(seen(0)).toEqual([UNIT_HOLDS, UNIT_PATROLS, 0]);
    expect(seen(1)).toEqual([0, 0, 0]);
    expect(seen(-1)).toEqual(seen(0));
    expect(buildDigest(w, 0, 0).idleSoldiers).toEqual([units[2]]);
  });
});
