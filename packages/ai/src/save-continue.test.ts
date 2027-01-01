import { describe, expect, it } from 'vitest';
import { hashState } from '@truce-or-war/sim';
import { SETUP, newMatch, play, resume, saved } from './save-testing.js';
import { MIN } from './testing.js';

describe('saved games, over a long match', () => {
  it('continue with the same state hash and the same AI commands as an uninterrupted match', () => {
    const a = newMatch(SETUP);
    play(a, 7 * MIN);
    const b = resume(saved(a));
    expect(hashState(b.w)).toBe(hashState(a.w));
    expect(play(b, 5 * MIN)).toEqual(play(a, 5 * MIN));
    expect(hashState(b.w)).toBe(hashState(a.w));
  }, 120_000);
});
