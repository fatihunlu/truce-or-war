import { describe, expect, it } from 'vitest';
import { AGES, CITY_WORKS, RESOURCE_COUNT, WORKS_AGE } from '@truce-or-war/content';
import { capitalSlot, createMatch, step, submitCommand, workInProgress, workLevel, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';

const MIN = 20 * 60;
const MILLI = 1000;

/** A side at peace in the given age, kept at `stock` of everything. */
function play(age: number, stock: number, minutes: number): { w: World; city: number } {
  const { world: w } = createMatch({ seed: 3, playerCount: 2, unitsPerSide: 0 });
  w.sides.age[1] = age;
  const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 200 * MIN });
  while (w.tick < minutes * MIN) {
    if (w.tick % 20 === 0) for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.stock[RESOURCE_COUNT + r] = stock * MILLI;
    for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
    step(w);
  }
  return { w, city: capitalSlot(w, 1) };
}

describe('AI city works (decision 0073)', () => {
  const first = AGES.findIndex((a) => a.id === WORKS_AGE);
  const levels = (w: World, city: number): number => CITY_WORKS.reduce((n, _, k) => n + workLevel(w, city, k), 0);

  it('adds to its city when it has plenty', () => {
    const { w, city } = play(first, 5000, 4);
    expect(levels(w, city)).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it('does not before the age that opens them, nor when it is short', () => {
    const early = play(first - 1, 5000, 1);
    expect(levels(early.w, early.city)).toBe(0);
    expect(workInProgress(early.w, early.city).work).toBe(-1);
    const poor = play(first, 100, 1);
    expect(workInProgress(poor.w, poor.city).work).toBe(-1);
  }, 60_000);
});
