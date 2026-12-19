import { describe, expect, it } from 'vitest';
import { HERO_HALL_KIND, HERO_KIND, RESOURCE_COUNT } from '@truce-or-war/content';
import { C_CAPITAL, C_UNIT, capitalSlot, countBuildings, createMatch, despawn, handleOf, step, submitCommand, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';

const MIN = 20 * 60;
const MILLI = 1000;

const heroes = (w: World): number[] => {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.kind[s] === HERO_KIND && w.cols.owner[s] === 1) out.push(s);
  return out;
};

/** Plays side 1 at peace in age `age` with plenty of everything until `done`, or for `minutes`. */
function play(w: World, ai: AiPlayer, minutes: number, done: () => boolean): void {
  const end = w.tick + minutes * MIN;
  while (w.tick < end && !done()) {
    if (w.tick % 20 === 0) for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[RESOURCE_COUNT + r] = 5000 * MILLI;
    for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
    step(w);
  }
}

describe('AI heroes (decision 0076)', () => {
  it('builds the Hall at its capital, trains a hero, and another when it falls', () => {
    const { world: w } = createMatch({ seed: 3, playerCount: 2, unitsPerSide: 0 });
    w.sides.age[1] = 1;
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 200 * MIN });
    play(w, ai, 15, () => heroes(w).length > 0);
    expect(heroes(w)).toHaveLength(1);
    expect(countBuildings(w, 1, HERO_HALL_KIND)).toBe(1);
    expect(w.cols.mask[capitalSlot(w, 1)]! & C_CAPITAL).not.toBe(0);
    despawn(w, handleOf(w.entities, heroes(w)[0]!));
    expect(heroes(w)).toHaveLength(0);
    play(w, ai, 3, () => heroes(w).length > 0);
    expect(heroes(w)).toHaveLength(1);
    expect(countBuildings(w, 1, HERO_HALL_KIND)).toBe(1);
  }, 60_000);
});
