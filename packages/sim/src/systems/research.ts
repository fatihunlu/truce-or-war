/**
 * Research and age advancement.
 *
 * - A side researches one tech at a time, at a finished Library it owns.
 *   The price is paid when research starts; cancelling refunds it. If that
 *   Library is lost, the research is cancelled and refunded.
 * - Age advancement is a side-level timer. Entering an age needs a number
 *   of completed techs, spread over enough fields, with some from the age
 *   just before, plus the age's price.
 * - Effects are typed content data, applied once on completion.
 */
import { AGES, BUILDING_KINDS, RESEARCH, RESOURCES, RESOURCE_COUNT, TECHS, type TechEffect } from '@truce-or-war/content';
import { C_BUILDING, C_UNIT } from '../ecs/columns.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { buildingSlot, isComplete, maxHp } from '../buildings/buildings.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import type { World } from '../world.js';
import { recomputeTerritory } from './territory.js';

const LIBRARY = BUILDING_KINDS.findIndex((b) => b.id === RESEARCH.building);
const TECH_AGE = TECHS.map((t) => AGES.findIndex((a) => a.id === t.age));
const TECH_REQUIRES = TECHS.map((t) => t.requires.map((r) => TECHS.findIndex((x) => x.id === r)));
const TECH_PRICE = TECHS.map((t) => terracedCost(t.cost, 0, 0));
const AGE_PRICE = AGES.map((a) => terracedCost(a.advance.cost, 0, 0));

export function techPrice(tech: number): readonly number[] {
  return TECH_PRICE[tech]!;
}

export function agePrice(age: number): readonly number[] {
  return AGE_PRICE[age]!;
}

export function hasTech(w: World, player: number, tech: number): boolean {
  return w.sides.techs[player * TECHS.length + tech] === 1;
}

export function ageOf(w: World, player: number): number {
  return w.sides.age[player]!;
}

export const RESEARCH_CODES = [
  'ok', 'research.notLibrary', 'research.busy', 'research.done', 'research.age', 'research.requires', 'research.cannotAfford',
] as const;
export type ResearchCode = (typeof RESEARCH_CODES)[number];

/** Whether a tech is available to the side, ignoring the Library, the slot and price. */
function techCode(w: World, player: number, tech: number): ResearchCode {
  if (hasTech(w, player, tech)) return 'research.done';
  if (TECH_AGE[tech]! > ageOf(w, player)) return 'research.age';
  for (const r of TECH_REQUIRES[tech]!) if (!hasTech(w, player, r)) return 'research.requires';
  return 'ok';
}

/** Why `tech` cannot be researched at `building` now, or 'ok'. */
export function checkResearch(w: World, player: number, building: number, tech: number): ResearchCode {
  if (!Number.isInteger(tech) || tech < 0 || tech >= TECHS.length) return 'research.notLibrary';
  const b = buildingSlot(w, building);
  if (b < 0 || w.cols.owner[b] !== player || w.cols.kind[b] !== LIBRARY || !isComplete(w, b)) return 'research.notLibrary';
  const code = techCode(w, player, tech);
  if (code !== 'ok') return code;
  if (w.sides.research[player] !== 0) return 'research.busy';
  if (!canAfford(w.sides, player, TECH_PRICE[tech]!)) return 'research.cannotAfford';
  return 'ok';
}

/** Status of every tech for the side (for the tech tree), ignoring the Library. */
export function techStatus(w: World, player: number, tech: number): ResearchCode {
  const code = techCode(w, player, tech);
  if (code !== 'ok') return code;
  if (w.sides.research[player] !== 0) return 'research.busy';
  if (!canAfford(w.sides, player, TECH_PRICE[tech]!)) return 'research.cannotAfford';
  return 'ok';
}

export function startResearch(w: World, player: number, building: number, tech: number): boolean {
  if (checkResearch(w, player, building, tech) !== 'ok') return false;
  pay(w.sides, player, TECH_PRICE[tech]!);
  w.sides.research[player] = tech + 1;
  w.sides.researchProgress[player] = 0;
  w.sides.researchAt[player] = building;
  return true;
}

export function cancelResearch(w: World, player: number): void {
  const current = w.sides.research[player]!;
  if (current === 0) return;
  refund(w.sides, player, TECH_PRICE[current - 1]!);
  clearResearch(w, player);
}

function clearResearch(w: World, player: number): void {
  w.sides.research[player] = 0;
  w.sides.researchProgress[player] = 0;
  w.sides.researchAt[player] = 0;
}

export const ADVANCE_CODES = ['ok', 'age.final', 'age.busy', 'age.needTechs', 'age.needFields', 'age.needPrevious', 'age.cannotAfford'] as const;
export type AdvanceCode = (typeof ADVANCE_CODES)[number];

/** Completed techs: total, distinct fields, and how many come from `age`. */
export function techTally(w: World, player: number, age: number): { total: number; fields: number; fromAge: number } {
  let total = 0;
  let fromAge = 0;
  const fields = new Set<string>();
  for (let t = 0; t < TECHS.length; t++) {
    if (!hasTech(w, player, t)) continue;
    total++;
    fields.add(TECHS[t]!.field);
    if (TECH_AGE[t] === age) fromAge++;
  }
  return { total, fields: fields.size, fromAge };
}

/** Why the side cannot start advancing to the next age, or 'ok'. */
export function checkAdvance(w: World, player: number): AdvanceCode {
  const next = ageOf(w, player) + 1;
  const age = AGES[next];
  if (!age) return 'age.final';
  if (w.sides.advancing[player] !== 0) return 'age.busy';
  const tally = techTally(w, player, next - 1);
  if (tally.total < age.advance.minTechs) return 'age.needTechs';
  if (tally.fields < age.advance.minFields) return 'age.needFields';
  if (tally.fromAge < age.advance.minFromPreviousAge) return 'age.needPrevious';
  if (!canAfford(w.sides, player, AGE_PRICE[next]!)) return 'age.cannotAfford';
  return 'ok';
}

export function startAdvance(w: World, player: number): boolean {
  if (checkAdvance(w, player) !== 'ok') return false;
  pay(w.sides, player, AGE_PRICE[ageOf(w, player) + 1]!);
  w.sides.advancing[player] = 1;
  w.sides.ageProgress[player] = 0;
  return true;
}

export function cancelAdvance(w: World, player: number): void {
  if (w.sides.advancing[player] === 0) return;
  refund(w.sides, player, AGE_PRICE[ageOf(w, player) + 1]!);
  w.sides.advancing[player] = 0;
  w.sides.ageProgress[player] = 0;
}

/** Applies one effect to a side. Returns true when territory must be recomputed. */
function applyEffect(w: World, player: number, e: TechEffect): boolean {
  const s = w.sides;
  switch (e.kind) {
    case 'popCap':
      s.popCap[player] = s.popCap[player]! + e.add;
      return false;
    case 'cityLimit':
      s.cityLimit[player] = s.cityLimit[player]! + e.add;
      return false;
    case 'borderRange':
      s.borderBonus[player] = s.borderBonus[player]! + e.add;
      return true;
    case 'farmsPerCity':
      s.farmsPerCity[player] = s.farmsPerCity[player]! + e.add;
      return false;
    case 'commerce': {
      const i = player * RESOURCE_COUNT + RESOURCES.indexOf(e.resource);
      s.commerce[i] = s.commerce[i]! + e.add;
      return false;
    }
    case 'commerceAll':
      for (let r = 0; r < RESOURCE_COUNT; r++) s.commerce[player * RESOURCE_COUNT + r] = s.commerce[player * RESOURCE_COUNT + r]! + e.add;
      return false;
    case 'gatherRate': {
      const i = player * RESOURCE_COUNT + RESOURCES.indexOf(e.resource);
      s.gatherBonus[i] = s.gatherBonus[i]! + e.addMilli;
      return false;
    }
    case 'buildingHp':
      s.buildingHp[player] = s.buildingHp[player]! + e.addMilli;
      return false;
    case 'stability':
      s.stabilityBonus[player] = s.stabilityBonus[player]! + e.add;
      return false;
    case 'unitStat':
      // Derived from completed techs when used (units/stats.ts).
      return false;
  }
}

/** A unit's or building's full hit points. */
function entityMaxHp(w: World, slot: number): number {
  const c = w.cols;
  if ((c.mask[slot]! & C_BUILDING) !== 0) return maxHp(w, slot);
  return unitMaxHp(w, c.owner[slot]!, c.kind[slot]!);
}

/**
 * Applies effects (techs completed, ages entered). Hit points of the side's
 * units and buildings rise by any increase of their maximum, so full ones
 * stay full; unit speeds are refreshed.
 */
export function applyEffects(w: World, player: number, effects: readonly TechEffect[], commit?: () => void): void {
  const c = w.cols;
  const own: number[] = [];
  const before: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || (c.mask[s]! & (C_BUILDING | C_UNIT)) === 0) continue;
    own.push(s);
    before.push(entityMaxHp(w, s));
  }
  // State that derived stats read (completed techs, age) changes only after
  // the old maxima are captured.
  commit?.();
  let territory = false;
  for (const e of effects) territory = applyEffect(w, player, e) || territory;
  own.forEach((s, i) => {
    c.hp[s] = Math.max(1, c.hp[s]! + entityMaxHp(w, s) - before[i]!);
    if ((c.mask[s]! & C_UNIT) !== 0) c.speed[s] = unitSpeed(w, player, c.kind[s]!);
  });
  if (territory) recomputeTerritory(w);
}

export function researchSystem(w: World): void {
  const s = w.sides;
  for (let p = 0; p < w.playerCount; p++) {
    const current = s.research[p]!;
    if (current !== 0) {
      const b = buildingSlot(w, s.researchAt[p]!);
      if (b < 0 || w.cols.owner[b] !== p || w.cols.kind[b] !== LIBRARY) {
        cancelResearch(w, p);
      } else {
        s.researchProgress[p] = s.researchProgress[p]! + 1;
        const tech = current - 1;
        if (s.researchProgress[p]! >= TECHS[tech]!.ticks) {
          clearResearch(w, p);
          applyEffects(w, p, TECHS[tech]!.effects, () => (s.techs[p * TECHS.length + tech] = 1));
        }
      }
    }
    if (s.advancing[p] !== 0) {
      const next = s.age[p]! + 1;
      s.ageProgress[p] = s.ageProgress[p]! + 1;
      if (s.ageProgress[p]! >= AGES[next]!.advance.ticks) {
        s.advancing[p] = 0;
        s.ageProgress[p] = 0;
        applyEffects(w, p, AGES[next]!.effects, () => (s.age[p] = next));
      }
    }
  }
}
