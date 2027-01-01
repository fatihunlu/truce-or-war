import { describe, expect, it } from 'vitest';
import type { SideInfo } from '@truce-or-war/protocol';
import { standings, teamTotals } from './standings.js';

const side = (player: number, total: number): SideInfo => ({ player, score: { total } }) as SideInfo;

describe('standings', () => {
  const sides = [side(0, 500), side(1, 900), side(2, 700), side(3, 700)];

  it('puts the winner first even with a lower score, then orders by score', () => {
    expect(standings(sides, 0).map((s) => s.player)).toEqual([0, 1, 2, 3]);
    expect(standings(sides, 3).map((s) => s.player)).toEqual([3, 1, 2, 0]);
  });

  it("puts the winner's team next to it, whatever its score (decision 0092)", () => {
    expect(standings(sides, 3, [0, 3]).map((s) => s.player)).toEqual([3, 0, 1, 2]);
  });

  it("adds up the teams' scores, the best team first, and has none in a match without teams", () => {
    const inTeam = (s: SideInfo, team: number): SideInfo => ({ ...s, team });
    const totals = teamTotals([inTeam(sides[0]!, 0), inTeam(sides[1]!, 1), inTeam(sides[2]!, 0), inTeam(sides[3]!, 1)]);
    expect(totals.map((x) => [x.team, x.total])).toEqual([[1, 1600], [0, 1200]]);
    expect(totals[0]!.sides.map((s) => s.player)).toEqual([1, 3]);
    expect(teamTotals(sides.map((s) => inTeam(s, -1)))).toEqual([]);
  });
});
