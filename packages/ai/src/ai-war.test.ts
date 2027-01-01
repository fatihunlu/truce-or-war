/** When an AI side goes to war, and how it ends one. */
import { describe, expect, it } from 'vitest';
import { atWar, matchWinner, victoryReason } from '@truce-or-war/sim';
import { MIN, run } from './testing.js';

describe('scripted opponent: war', () => {
  it('declares no war before its war time, and chooses one when strong enough', () => {
    const early = run(1, 3, { warAtTick: 4 * MIN });
    expect(early.log.some((l) => l.endsWith('declareWar'))).toBe(false);
    // Seed 2 pairs two Germanies with a Russia: one side is clearly stronger by minute 12. Whether a war
    // is chosen depends on the balance of power, so an even seed may stay at peace (that is by design).
    const { w, log } = run(2, 12, { warAtTick: 4 * MIN }, (m) => [1, 2, 3].some((p) => atWar(m.sides, p, 0)));
    expect(log.some((l) => l.endsWith('declareWar'))).toBe(true);
    for (const p of [1, 2, 3]) for (const q of [1, 2, 3]) if (q !== p) expect(atWar(w.sides, p, q)).toBe(false);
  }, 60_000);

  it('ends a match against a passive side by taking its capital', () => {
    const { w } = run(2, 30);
    const winner = matchWinner(w);
    expect(winner).toBeGreaterThan(0);
    expect(victoryReason(w, winner)).toBe('capital');
  }, 60_000);
});
