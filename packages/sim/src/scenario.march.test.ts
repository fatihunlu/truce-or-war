import { describe, expect, it } from 'vitest';
import { CLERGY_KIND, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_UNIT } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { submitCommand } from './commands.js';
import { createMatch } from './replay.js';
import { stepN } from './step.js';

describe('the march showcase', () => {
  it('has an army with clergy that wins its fight, the clergy going along and living through it', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'march' });
    const c = w.cols;
    const slots = (p: number, test: (kind: number) => boolean): number[] => {
      const out: number[] = [];
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (c.mask[s]! & C_UNIT) !== 0 && c.owner[s] === p && test(c.kind[s]!)) out.push(s);
      return out;
    };
    const soldier = (k: number): boolean => UNIT_KINDS[k]!.role === 'military';
    const clergy = (k: number): boolean => k === CLERGY_KIND;
    stepN(w, 5 * TICK_RATE);
    // Nobody fights until the player says so.
    expect(slots(0, soldier)).toHaveLength(14);
    const enemies = slots(1, soldier);
    expect(enemies).toHaveLength(10);
    const from = c.posY[slots(0, clergy)[0]!]!;
    const units = slots(0, (k) => soldier(k) || clergy(k)).map((s) => handleOf(w.entities, s));
    submitCommand(w, 0, { kind: 'attackMove', units, x: c.posX[enemies[0]!]!, y: c.posY[enemies[0]!]! });
    stepN(w, 60 * TICK_RATE);
    expect(slots(1, soldier)).toHaveLength(0);
    expect(slots(0, clergy)).toHaveLength(2);
    expect(c.posY[slots(0, clergy)[0]!]).not.toBe(from);
  });
});
