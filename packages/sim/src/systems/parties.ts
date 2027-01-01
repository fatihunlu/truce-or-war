/** The side's parties out on expeditions (decision 0086), as production and the Guild count them. */
import { EXPEDITION_SOLDIER, UNIT_KINDS, expeditionSoldiers } from '@truce-or-war/content';
import type { World } from '../world.js';

/** Parties a side has away, from all its Guilds but the one at slot `except`. */
export function partiesAway(w: World, player: number, except = -1): number {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) if (s !== except && w.entities.alive[s] === 1 && w.cols.partyGoal[s] !== 0 && w.cols.owner[s] === player) n++;
  return n;
}

/** Population kept free for the soldiers those parties are to bring home. */
export function partiesPop(w: World, player: number): number {
  const c = w.cols;
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] === 1 && c.partyGoal[s] !== 0 && c.owner[s] === player) n += expeditionSoldiers(c.partyGoal[s]! - 1, c.partyTrip[s]!);
  }
  return n * (UNIT_KINDS[EXPEDITION_SOLDIER]?.pop ?? 0);
}

/** The party of a Guild that changes hands does not come home. */
export function dropParty(w: World, slot: number): void {
  w.cols.partyGoal[slot] = 0;
  w.cols.partyTrip[slot] = 0;
  w.cols.partyTimer[slot] = 0;
}
