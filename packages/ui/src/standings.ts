/** Finishing order: the winner first, however they won, its team next (decision 0092), then by score. */
import type { SideInfo } from '@truce-or-war/protocol';

export function standings(sides: readonly SideInfo[], winner: number, winners: readonly number[] = [winner]): SideInfo[] {
  const place = (s: SideInfo): number => (s.player === winner ? 2 : winners.includes(s.player) ? 1 : 0);
  return [...sides].sort((a, b) => place(b) - place(a) || b.score.total - a.score.total || a.player - b.player);
}

export interface TeamTotal {
  readonly team: number;
  readonly sides: readonly SideInfo[];
  readonly total: number;
}

/** The teams' scores added up, the best first; none in a match without teams. */
export function teamTotals(sides: readonly SideInfo[]): TeamTotal[] {
  const teams = [...new Set(sides.map((s) => s.team).filter((team) => team >= 0))];
  return teams
    .map((team) => {
      const members = sides.filter((s) => s.team === team);
      return { team, sides: members, total: members.reduce((sum, s) => sum + s.score.total, 0) };
    })
    .sort((a, b) => b.total - a.total || a.team - b.team);
}
