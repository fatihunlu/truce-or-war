import { describe, expect, it } from 'vitest';
import { createMatch } from './replay.js';
import { ENDING_SECONDS } from './scenario.js';
import { step } from './step.js';
import { matchWinner, scoreOf, victoryReason } from './systems/victory.js';
import { TICK_RATE } from '@truce-or-war/protocol';

describe('the result screen showcase', () => {
  it.each([['victory', 0], ['defeat', 1]] as const)('%s ends by capital within a few seconds', (scenario, winner) => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario });
    expect(matchWinner(w)).toBe(-1);
    for (let t = 0; t < (ENDING_SECONDS + 1) * TICK_RATE; t++) step(w);
    expect(matchWinner(w)).toBe(winner);
    expect(victoryReason(w, winner)).toBe('capital');
    expect(scoreOf(w, winner).total).toBeGreaterThan(scoreOf(w, 1 - winner).total);
  });
});
