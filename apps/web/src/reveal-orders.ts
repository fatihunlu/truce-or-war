/**
 * Orders in reveal mode. The map shows enemies the side itself does not see,
 * and the simulation refuses an attack on those. Such an attack becomes an
 * attack-move to where the enemy stands, so a right click does what the
 * pointer promises. The changed command is the one recorded.
 */
import type { Command } from '@truce-or-war/protocol';
import { isAlive, isVisible, slotOf, tileOfFx, type World } from '@truce-or-war/sim';

export function revealOrder(w: World, player: number, cmd: Command): Command {
  if (cmd.kind !== 'attack' || !isAlive(w.entities, cmd.target)) return cmd;
  const t = slotOf(cmd.target);
  const x = w.cols.posX[t]!;
  const y = w.cols.posY[t]!;
  return isVisible(w, player, tileOfFx(x), tileOfFx(y)) ? cmd : { kind: 'attackMove', units: cmd.units, x, y };
}
