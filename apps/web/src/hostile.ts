/** Whom the player fights, per the latest digest: sides at war with them, city-states at war with them, and rebels, who are no side of the match. */
import type { DigestMessage } from '@truce-or-war/protocol';

export function isHostile(e: Pick<DigestMessage, 'player' | 'sides' | 'cityStates'>, side: number): boolean {
  if (side === e.player) return false;
  const player = e.sides.find((s) => s.player === side);
  if (player) return player.relation === 'war';
  return e.cityStates.find((s) => s.side === side)?.war ?? true;
}
