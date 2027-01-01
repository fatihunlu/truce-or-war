/**
 * Cities: every city centre is a city; the first one is the capital. City
 * rules for placement: city limit and spacing for new cities; economic
 * radius, one-per-city buildings and the farm limit for civil buildings.
 */
import { BUILDING_KINDS, ECONOMY, STABILITY, stabilityState } from '@truce-or-war/content';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, FX_SHIFT, type Fx } from '../math/fixed.js';
import { isStateSide, type World } from '../world.js';
import { isBuilding, kindOf } from './buildings.js';
import type { PlacementResult } from './placement.js';

const FARM = BUILDING_KINDS.findIndex((b) => b.id === 'farm');

export function isCityCentre(w: World, slot: number): boolean {
  return isBuilding(w, slot) && kindOf(w, slot).category === 'city';
}

/** Slots of a side's city centres (finished or not), ascending. */
export function citySlots(w: World, player: number): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) if (isCityCentre(w, s) && w.cols.owner[s] === player) out.push(s);
  return out;
}

/** Cities that count toward a side's city limit: all it has but the city-states it took (decision 0093). */
export function limitedCities(w: World, player: number): number {
  return citySlots(w, player).filter((s) => !isStateSide(w, w.cols.origOwner[s]!)).length;
}

/** The side's own capital (one it founded and still holds), or -1. */
export function capitalSlot(w: World, player: number): number {
  return citySlots(w, player).find((s) => (w.cols.mask[s]! & C_CAPITAL) !== 0 && w.cols.origOwner[s] === player) ?? -1;
}

/** A side's seat: its own capital, or without one the first of its finished cities; -1 with neither. */
export function seatSlot(w: World, player: number): number {
  const capital = capitalSlot(w, player);
  return capital >= 0 ? capital : (citySlots(w, player).find((s) => (w.cols.mask[s]! & C_COMPLETE) !== 0) ?? -1);
}

/** Slots of a side's finished cities beyond its seat, ascending: founded later, or taken from another side (decision 0081). */
export function provinceSlots(w: World, player: number): number[] {
  const seat = seatSlot(w, player);
  return citySlots(w, player).filter((s) => s !== seat && (w.cols.mask[s]! & C_COMPLETE) !== 0);
}

/** True while the building's city is assimilating after a capture. */
export function isAssimilating(w: World, slot: number): boolean {
  const city = w.cols.city[slot]!;
  if (city === 0 || !isAlive(w.entities, city)) return false;
  return w.cols.assimilate[slotOf(city)]! > 0;
}

/** Output of the building's city, per mille: full when Calm or outside any city. */
export function cityOutputMilli(w: World, slot: number): number {
  const city = w.cols.city[slot]!;
  if (city === 0 || !isAlive(w.entities, city)) return 1000;
  const state = stabilityState(w.cols.stability[slotOf(city)]!);
  if (state === 'calm') return 1000;
  return state === 'unrest' ? STABILITY.unrestOutputMilli : STABILITY.revoltOutputMilli;
}

function distSq(ax: Fx, ay: Fx, bx: Fx, by: Fx): number {
  // |dx| < 2^25 on maps up to 512 tiles, so the squares stay exact.
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}

/**
 * The finished own city a building at (x, y) belongs to (decision 0052): the
 * nearest one (ties to the lower slot), when (x, y) is the side's own land
 * or lies within that city's border reach (its territory radius with the
 * side's border bonus, as on allied land). -1 when there is none.
 */
export function cityCovering(w: World, player: number, x: Fx, y: Fx): number {
  let best = -1;
  let bestD = 0;
  for (const s of citySlots(w, player)) {
    if ((w.cols.mask[s]! & C_COMPLETE) === 0) continue;
    const d = distSq(w.cols.posX[s]!, w.cols.posY[s]!, x, y);
    if (best < 0 || d < bestD) {
      best = s;
      bestD = d;
    }
  }
  if (best < 0) return -1;
  const tx = x >> FX_SHIFT;
  const ty = y >> FX_SHIFT;
  const inside = tx >= 0 && ty >= 0 && tx < w.map.width && ty < w.map.height;
  if (inside && w.territory[ty * w.map.width + tx] === player) return best;
  const reach = ((BUILDING_KINDS[w.cols.kind[best]!]?.territoryRadius ?? 0) + w.sides.borderBonus[player]!) * FX_ONE;
  return bestD <= reach * reach ? best : -1;
}

/**
 * True when a new city centred at (x, y) lies within founding reach (decision
 * 0070): at most ECONOMY.foundingReach tiles past the border reach (territory
 * radius with the side's border bonus) of one of the side's finished cities.
 */
export function withinFoundingReach(w: World, player: number, x: Fx, y: Fx): boolean {
  for (const s of citySlots(w, player)) {
    if ((w.cols.mask[s]! & C_COMPLETE) === 0) continue;
    const reach = ((BUILDING_KINDS[w.cols.kind[s]!]?.territoryRadius ?? 0) + w.sides.borderBonus[player]! + ECONOMY.foundingReach) * FX_ONE;
    if (distSq(w.cols.posX[s]!, w.cols.posY[s]!, x, y) <= reach * reach) return true;
  }
  return false;
}

function countInCity(w: World, city: Handle, kind: number): number {
  let n = 0;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isBuilding(w, s) && w.cols.kind[s] === kind && w.cols.city[s] === city) n++;
  }
  return n;
}

/** City-related placement rules; part of checkPlacement(). */
export function cityRulesFor(w: World, player: number, kind: number, tx: number, ty: number): PlacementResult {
  const k = BUILDING_KINDS[kind]!;
  const cx = tx * FX_ONE + (k.size * FX_ONE) / 2;
  const cy = ty * FX_ONE + (k.size * FX_ONE) / 2;

  if (k.category === 'city') {
    if (limitedCities(w, player) >= w.sides.cityLimit[player]!) return { code: 'place.cityLimit', city: 0 };
    const min = ECONOMY.minCityDistance * FX_ONE;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (isCityCentre(w, s) && distSq(w.cols.posX[s]!, w.cols.posY[s]!, cx, cy) < min * min) return { code: 'place.tooCloseToCity', city: 0 };
    }
    return { code: 'ok', city: 0 };
  }

  const citySlot = cityCovering(w, player, cx, cy);
  if (k.needsEconomicRadius && citySlot < 0) return { code: 'place.noCity', city: 0 };
  // The Hall of Heroes stands in the side's own capital, never in another city (decision 0076).
  if (k.capitalOnly && citySlot !== capitalSlot(w, player)) return { code: 'place.notCapital', city: 0 };
  const city = citySlot >= 0 ? handleOf(w.entities, citySlot) : 0;
  if (city !== 0) {
    if (k.perCity > 0 && countInCity(w, city, kind) >= k.perCity) return { code: 'place.perCityLimit', city: 0 };
    if (kind === FARM && countInCity(w, city, kind) >= w.sides.farmsPerCity[player]!) return { code: 'place.farmLimit', city: 0 };
  }
  return { code: 'ok', city };
}
