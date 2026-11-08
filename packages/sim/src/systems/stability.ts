/**
 * City stability. Once per second every finished city moves one step toward
 * a target: a base value, plus local culture, research and police, minus
 * recent conquest, starvation, enemy soldiers nearby, war nearby and an
 * ongoing revolt. `stabilityParts` returns each term so the HUD can explain
 * the number.
 */
import { BUILDING_KINDS, RESOURCES, STABILITY, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { handleOf } from '../ecs/entities.js';
import { FX_ONE, floorDiv } from '../math/fixed.js';
import { isBuilding } from '../buildings/buildings.js';
import { cityOutputMilli, isCityCentre } from '../buildings/cities.js';
import { atWar, stockOf } from '../sides.js';
import type { World } from '../world.js';
import { cappedRate, rawRates } from './economy.js';
import { policeBonus } from './police.js';
import { assignedWorkers } from './tasks.js';

const CULTURE_CENTER = BUILDING_KINDS.findIndex((b) => b.id === 'culture_center');
const FOOD = RESOURCES.indexOf('food');

export interface StabilityParts {
  readonly base: number;
  readonly culture: number;
  readonly research: number;
  readonly police: number;
  readonly conquest: number;
  readonly starvation: number;
  readonly enemies: number;
  readonly war: number;
  readonly revolt: number;
  /** Where the city is heading, clamped to 0-100. */
  readonly target: number;
}

/** Artists assigned to the city's finished Culture Center. */
function artists(w: World, city: number): number {
  const c = w.cols;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (isBuilding(w, s) && c.kind[s] === CULTURE_CENTER && c.city[s] === c.city[city] && (c.mask[s]! & C_COMPLETE) !== 0) return assignedWorkers(w, handleOf(w.entities, s));
  }
  return 0;
}

/** Enemy soldiers near the city, and whether any unit of a side at war is within the wider radius. */
function hostilesNear(w: World, city: number): { soldiers: number; war: boolean } {
  const c = w.cols;
  const owner = c.owner[city]!;
  const r = STABILITY.enemyRadiusTiles * FX_ONE;
  const far = STABILITY.warNearTiles * FX_ONE;
  let soldiers = 0;
  let war = false;
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || (c.mask[s]! & C_UNIT) === 0 || !atWar(w.sides, owner, c.owner[s]!)) continue;
    const dx = c.posX[s]! - c.posX[city]!;
    const dy = c.posY[s]! - c.posY[city]!;
    const d = dx * dx + dy * dy;
    if (d > far * far) continue;
    war = true;
    if (d <= r * r && UNIT_KINDS[c.kind[s]!]?.role === 'military') soldiers++;
  }
  return { soldiers, war };
}

export function stabilityParts(w: World, city: number, raw: Int32Array = rawRates(w)): StabilityParts {
  const c = w.cols;
  const owner = c.owner[city]!;
  const culture = floorDiv(artists(w, city) * STABILITY.perArtist * cityOutputMilli(w, city), 1000);
  const research = w.sides.stabilityBonus[owner]!;
  const police = policeBonus(w, c.city[city]!);
  const conquest = Math.ceil((STABILITY.conquestPenalty * c.conquest[city]!) / STABILITY.conquestTicks);
  const starving = stockOf(w.sides, owner, FOOD) < STABILITY.starvationFoodBelow && cappedRate(w, raw, owner, FOOD) < STABILITY.starvationIncomeBelow;
  const starvation = starving ? STABILITY.starvationPenalty : 0;
  const near = hostilesNear(w, city);
  const enemies = Math.min(STABILITY.enemyPressureCap, near.soldiers * STABILITY.perEnemySoldier);
  const war = near.war ? STABILITY.warNearPenalty : 0;
  const revolt = c.stability[city]! < STABILITY.revoltBelow ? STABILITY.revoltPenalty : 0;
  const sum = STABILITY.base + culture + research + police - conquest - starvation - enemies - war - revolt;
  return { base: STABILITY.base, culture, research, police, conquest, starvation, enemies, war, revolt, target: Math.min(100, Math.max(0, sum)) };
}

export function stabilitySystem(w: World): void {
  if (w.tick % TICK_RATE !== 0) return;
  const c = w.cols;
  const raw = rawRates(w);
  for (let s = 0; s < w.entities.highWater; s++) {
    if (!isCityCentre(w, s) || (c.mask[s]! & C_COMPLETE) === 0 || c.owner[s]! >= w.playerCount) continue;
    const target = stabilityParts(w, s, raw).target;
    const v = c.stability[s]!;
    c.stability[s] = v < target ? Math.min(target, v + STABILITY.stepPerSecond) : Math.max(target, v - STABILITY.stepPerSecond);
    c.conquest[s] = Math.max(0, c.conquest[s]! - TICK_RATE);
  }
}
