/** Finishing order: the winner first, however they won, then by score. */
import type { SideInfo } from '@truce-or-war/protocol';

export function standings(sides: readonly SideInfo[], winner: number): SideInfo[] {
  return [...sides].sort((a, b) => Number(b.player === winner) - Number(a.player === winner) || b.score.total - a.score.total || a.player - b.player);
}
