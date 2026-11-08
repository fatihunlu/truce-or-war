/**
 * Cities: every city centre is a city; the first one is the capital. City
 * rules for placement: city limit and spacing for new cities; economic
 * radius, one-per-city buildings and the farm limit for civil buildings.
 */
import { BUILDING_KINDS, ECONOMY, STABILITY, stabilityState } from '@truce-or-war/content';
import { C_CAPITAL, C_COMPLETE } from '../ecs/columns.js';
import { handleOf, isAlive, slotOf, type Handle } from '../ecs/entities.js';
import { FX_ONE, type Fx } from '../math/fixed.js';
import type { World } from '../world.js';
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

/** The side's own capital (one it founded and still holds), or -1. */
export function capitalSlot(w: World, player: number): number {
  return citySlots(w, player).find((s) => (w.cols.mask[s]! & C_CAPITAL) !== 0 && w.cols.origOwner[s] === player) ?? -1;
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
 * The finished own city whose economic radius covers (x, y), nearest first
 * (ties to the lower slot), or -1.
 */
export function cityCovering(w: World, player: number, x: Fx, y: Fx): number {
  const r = ECONOMY.economicRadius * FX_ONE;
  let best = -1;
  let bestD = 0;
  for (const s of citySlots(w, player)) {
    if ((w.cols.mask[s]! & C_COMPLETE) === 0) continue;
    const d = distSq(w.cols.posX[s]!, w.cols.posY[s]!, x, y);
    if (d <= r * r && (best < 0 || d < bestD)) {
      best = s;
      bestD = d;
    }
  }
  return best;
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
    if (citySlots(w, player).length >= w.sides.cityLimit[player]!) return { code: 'place.cityLimit', city: 0 };
    const min = ECONOMY.minCityDistance * FX_ONE;
    for (let s = 0; s < w.entities.highWater; s++) {
      if (isCityCentre(w, s) && distSq(w.cols.posX[s]!, w.cols.posY[s]!, cx, cy) < min * min) return { code: 'place.tooCloseToCity', city: 0 };
    }
    return { code: 'ok', city: 0 };
  }

  const citySlot = cityCovering(w, player, cx, cy);
  if (k.needsEconomicRadius && citySlot < 0) return { code: 'place.outsideEconomicRadius', city: 0 };
  const city = citySlot >= 0 ? handleOf(w.entities, citySlot) : 0;
  if (city !== 0) {
    if (k.perCity > 0 && countInCity(w, city, kind) >= k.perCity) return { code: 'place.perCityLimit', city: 0 };
    if (kind === FARM && countInCity(w, city, kind) >= w.sides.farmsPerCity[player]!) return { code: 'place.farmLimit', city: 0 };
  }
  return { code: 'ok', city };
}
