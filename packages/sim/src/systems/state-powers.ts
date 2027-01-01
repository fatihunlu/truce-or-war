/**
 * The powers of city-states (decision 0093): the side that holds the city has
 * the whole of its power once the city has settled, a friend of a free city a
 * share of it. Read by the economy, production, religion and the hit points
 * of buildings; everything here is 0 in a match without city-states.
 */
import { CITY_STATE, CITY_STATES, RESOURCES, friendShare, type CityStatePower } from '@truce-or-war/content';
import { isAlive, slotOf } from '../ecs/entities.js';
import { RELATION_WIDTH, atWar } from '../sides.js';
import { firstStateSide, type World } from '../world.js';

/** What a side is to a city-state: it holds the city, it is its friend, or nothing. */
export type StateTie = 'none' | 'friend' | 'holder';

/** The slot of a city-state's city, or -1. */
export function stateCitySlot(w: World, side: number): number {
  const h = w.sides.stateCity[side]!;
  return h !== 0 && isAlive(w.entities, h) ? slotOf(h) : -1;
}

/** Whether a city-state is its own master. */
export function isFreeState(w: World, side: number): boolean {
  const city = stateCitySlot(w, side);
  return city >= 0 && w.cols.owner[city] === side;
}

/** How a side stands with a free city-state: -100 to 100. */
export function standingWith(w: World, player: number, side: number): number {
  return w.sides.relationScore[player * RELATION_WIDTH + side]!;
}

/** The side's tie to a city-state. A city still settling after its capture gives nothing yet. */
export function stateTie(w: World, player: number, side: number): StateTie {
  const city = stateCitySlot(w, side);
  if (city < 0) return 'none';
  const holder = w.cols.owner[city]!;
  if (holder === player) return w.cols.assimilate[city] === 0 ? 'holder' : 'none';
  return holder === side && !atWar(w.sides, player, side) && standingWith(w, player, side) >= CITY_STATE.friendAt ? 'friend' : 'none';
}

/** What of a power's amount a tie gives. */
export function tieAmount(tie: StateTie, amount: number): number {
  if (tie === 'none') return 0;
  return tie === 'holder' ? amount : friendShare(amount);
}

/** The amount of a power a side has from city-states now; for income, of one resource. */
export function statePower(w: World, player: number, kind: CityStatePower['kind'], resource = -1): number {
  if (w.stateCount === 0 || player >= w.playerCount) return 0;
  let sum = 0;
  for (let side = firstStateSide(w); side <= w.playerCount + w.stateCount; side++) {
    const power = CITY_STATES[w.sides.cityState[side]! - 1]?.power;
    if (power?.kind !== kind) continue;
    if (power.kind === 'income' && RESOURCES.indexOf(power.resource) !== resource) continue;
    sum += tieAmount(stateTie(w, player, side), power.amount);
  }
  return sum;
}
