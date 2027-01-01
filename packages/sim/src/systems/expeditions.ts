/**
 * The Explorers' Guild (decision 0086): sends a party out for Knowledge,
 * soldiers or raw materials.
 *
 * - One party per Guild at a time, paid in Wealth when it leaves; each party
 *   the side already has away makes the next one dearer.
 * - Soldiers a party goes for keep their place in the population from the
 *   moment it leaves, so its return never goes past the limit.
 * - A short trip always comes home. A long one may be lost; that is drawn
 *   when it is due, from the `expedition` stream.
 * - A Guild that falls or changes hands loses its party with it.
 */
import { EXPEDITIONS, EXPEDITION_GOALS, EXPEDITION_SOLDIER, GUILD_KIND, RESOURCES, UNIT_KINDS, buildingAge, expeditionHaul, expeditionSoldiers } from '@truce-or-war/content';
import { C_BUILDING, C_COMPLETE } from '../ecs/columns.js';
import { buildingSlot, kindOf } from '../buildings/buildings.js';
import { isAssimilating } from '../buildings/cities.js';
import { floorDiv } from '../math/fixed.js';
import { rngChance } from '../math/rng.js';
import { MILLI, addStockMilli, canAfford, pay } from '../sides.js';
import type { World } from '../world.js';
import { popCap, popUsed, release } from './production.js';
import { partiesAway } from './parties.js';

export const EXPEDITION_CODES = ['ok', 'expedition.notGuild', 'expedition.age', 'expedition.settling', 'expedition.away', 'expedition.popCap', 'expedition.cannotAfford'] as const;
export type ExpeditionCode = (typeof EXPEDITION_CODES)[number];

const WEALTH = RESOURCES.indexOf('wealth');

/** Wealth a trip costs the side now; `except` leaves the party of one Guild (slot) out of the count. */
export function expeditionWealth(w: World, player: number, trip: number, except = -1): number {
  return floorDiv((EXPEDITIONS.trips[trip]?.wealth ?? 0) * (1000 + EXPEDITIONS.awayMilli * partiesAway(w, player, except)), 1000);
}

/** Why the Guild `building` cannot send a party on this trip, or 'ok'. */
export function checkExpedition(w: World, player: number, building: number, goal: number, trip: number): ExpeditionCode {
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || w.cols.kind[b] !== GUILD_KIND || (w.cols.mask[b]! & C_COMPLETE) === 0) return 'expedition.notGuild';
  if (EXPEDITION_GOALS[goal] === undefined || EXPEDITIONS.trips[trip] === undefined) return 'expedition.notGuild';
  // A Guild taken from another side waits for its new one to reach the age.
  if (w.sides.age[player]! < buildingAge(GUILD_KIND)) return 'expedition.age';
  if (w.cols.partyGoal[b] !== 0) return 'expedition.away';
  if (isAssimilating(w, b)) return 'expedition.settling';
  const soldiers = expeditionSoldiers(goal, trip);
  if (soldiers > 0 && popUsed(w, player) + soldiers * UNIT_KINDS[EXPEDITION_SOLDIER]!.pop > popCap(w, player)) return 'expedition.popCap';
  return canAfford(w.sides, player, wealthOnly(expeditionWealth(w, player, trip))) ? 'ok' : 'expedition.cannotAfford';
}

function wealthOnly(amount: number): number[] {
  return RESOURCES.map((_, r) => (r === WEALTH ? amount : 0));
}

export function sendExpedition(w: World, player: number, building: number, goal: number, trip: number): void {
  if (checkExpedition(w, player, building, goal, trip) !== 'ok') return;
  const b = buildingSlot(w, building);
  pay(w.sides, player, wealthOnly(expeditionWealth(w, player, trip)));
  w.cols.partyGoal[b] = goal + 1;
  w.cols.partyTrip[b] = trip;
  w.cols.partyTimer[b] = EXPEDITIONS.trips[trip]!.ticks;
}

/** The party of the Guild at slot `b` is due: it comes home with what it went for, or not at all. */
function comeHome(w: World, b: number): void {
  const c = w.cols;
  const player = c.owner[b]!;
  const goal = c.partyGoal[b]! - 1;
  const trip = c.partyTrip[b]!;
  c.partyGoal[b] = 0;
  c.partyTrip[b] = 0;
  const odds = EXPEDITIONS.trips[trip]!.lostMilli;
  const lost = odds > 0 && rngChance(w.rng, 'expedition', odds, 1000);
  if (!lost) {
    const haul = expeditionHaul(goal, trip);
    RESOURCES.forEach((id, r) => {
      if ((haul[id] ?? 0) > 0) addStockMilli(w.sides, player, r, haul[id]! * MILLI);
    });
    const soldiers = expeditionSoldiers(goal, trip);
    if (soldiers > 0) release(w, b, EXPEDITION_SOLDIER, soldiers);
  }
  const s = w.sides;
  const half = kindOf(w, b).size >> 1;
  s.partySeq[player] = (s.partySeq[player]! + 1) & 0xffff;
  s.partyGoal[player] = goal;
  s.partyTrip[player] = trip;
  s.partyLost[player] = lost ? 1 : 0;
  s.partyTile[player] = (c.tileY[b]! + half) * w.map.width + c.tileX[b]! + half;
}

export function expeditionSystem(w: World): void {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.partyGoal[s] === 0 || (c.mask[s]! & C_BUILDING) === 0) continue;
    c.partyTimer[s] = c.partyTimer[s]! - 1;
    if (c.partyTimer[s] === 0) comeHome(w, s);
  }
}
