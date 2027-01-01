import { describe, expect, it } from 'vitest';
import type { DigestMessage } from '@truce-or-war/protocol';
import { isHostile } from './hostile.js';

type Seen = Parameters<typeof isHostile>[0];
const digest = {
  player: 0,
  sides: [{ player: 0, relation: 'self' }, { player: 1, relation: 'war' }, { player: 2, relation: 'neutral' }],
  cityStates: [{ side: 4, war: false }, { side: 5, war: true }],
} as unknown as Pick<DigestMessage, 'player' | 'sides' | 'cityStates'> satisfies Seen;

describe('isHostile', () => {
  it('follows the relation of a side of the match', () => {
    expect([0, 1, 2].map((s) => isHostile(digest, s))).toEqual([false, true, false]);
  });
  it('counts a city-state only while it is at war with the player (decision 0093)', () => {
    expect([4, 5].map((s) => isHostile(digest, s))).toEqual([false, true]);
  });
  it('counts rebels, a side of their own outside the match list, always', () => {
    expect(isHostile(digest, 3)).toBe(true);
  });
});
