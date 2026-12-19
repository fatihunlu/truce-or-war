import { describe, expect, it } from 'vitest';
import type { SideInfo } from '@truce-or-war/protocol';
import { standings } from './standings.js';

const side = (player: number, total: number): SideInfo => ({ player, score: { total } }) as SideInfo;

describe('standings', () => {
  const sides = [side(0, 500), side(1, 900), side(2, 700), side(3, 700)];

  it('puts the winner first even with a lower score, then orders by score', () => {
    expect(standings(sides, 0).map((s) => s.player)).toEqual([0, 1, 2, 3]);
    expect(standings(sides, 3).map((s) => s.player)).toEqual([3, 1, 2, 0]);
  });
});
