/**
 * Research and age advancement.
 *
 * - Each finished Library a side owns researches one tech at a time, so a
 *   side with more cities (one Library each) researches in parallel
 *   (decision 0044). Two Libraries never research the same tech. The price
 *   is paid when research starts; cancelling refunds it. If a Library is
 *   lost, its research is cancelled and refunded.
 * - Age advancement is a side-level timer. Entering an age needs a number
 *   of completed techs, spread over enough fields, with some from the age
 *   just before, plus the age's price.
 * - Effects are typed content data, applied once on completion.
 */
import { AGES, BUILDING_KINDS, RESEARCH, RESOURCES, RESOURCE_COUNT, TECHS, nationPower, type TechEffect } from '@truce-or-war/content';
import { floorDiv } from '../math/fixed.js';
import { C_BUILDING, C_CARRIED, C_COMPLETE, C_UNIT } from '../ecs/columns.js';
import { handleOf } from '../ecs/entities.js';
import { unitMaxHp, unitSpeed } from '../units/stats.js';
import { buildingSlot, isBuilding, isComplete, maxHp } from '../buildings/buildings.js';
import { canAfford, pay, refund, terracedCost } from '../sides.js';
import type { World } from '../world.js';
import { recomputeTerritory } from './territory.js';

const LIBRARY = BUILDING_KINDS.findIndex((b) => b.id === RESEARCH.building);
const SLOTS = RESEARCH.slots;
const TECH_AGE = TECHS.map((t) => AGES.findIndex((a) => a.id === t.age));
const TECH_REQUIRES = TECHS.map((t) => t.requires.map((r) => TECHS.findIndex((x) => x.id === r)));
const TECH_PRICE = TECHS.map((t) => terracedCost(t.cost, 0, 0));
const AGE_PRICE = AGES.map((a) => terracedCost(a.advance.cost, 0, 0));

export function techPrice(tech: number): readonly number[] {
  return TECH_PRICE[tech]!;
}

/** What the side pays for a tech: a nation of scholars pays less (decision 0083). */
export function techPriceFor(w: World, player: number, tech: number): readonly number[] {
  const off = nationPower(w.sides.nation[player]!, 'research');
  return off === 0 ? TECH_PRICE[tech]! : TECH_PRICE[tech]!.map((v) => floorDiv(v * (1000 - off), 1000));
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
  'ok', 'research.notLibrary', 'research.busy', 'research.done', 'research.age', 'research.requires', 'research.cannotAfford', 'research.underway',
] as const;
export type ResearchCode = (typeof RESEARCH_CODES)[number];

/** One tech being researched: its slot, tech index, ticks of progress and the Library's handle. */
export interface ActiveResearch {
  readonly slot: number;
  readonly tech: number;
  readonly progress: number;
  readonly library: number;
}

/** The side's research in progress, by slot. */
export function activeResearch(w: World, player: number): ActiveResearch[] {
  const s = w.sides;
  const out: ActiveResearch[] = [];
  for (let i = 0; i < SLOTS; i++) {
    const at = player * SLOTS + i;
    if (s.research[at] !== 0) out.push({ slot: i, tech: s.research[at]! - 1, progress: s.researchProgress[at]!, library: s.researchAt[at]! });
  }
  return out;
}

function slotOfTech(w: World, player: number, tech: number): number {
  for (let i = 0; i < SLOTS; i++) if (w.sides.research[player * SLOTS + i] === tech + 1) return i;
  return -1;
}

function slotOfLibrary(w: World, player: number, library: number): number {
  for (let i = 0; i < SLOTS; i++) if (w.sides.research[player * SLOTS + i] !== 0 && w.sides.researchAt[player * SLOTS + i] === library) return i;
  return -1;
}

function freeSlot(w: World, player: number): number {
  for (let i = 0; i < SLOTS; i++) if (w.sides.research[player * SLOTS + i] === 0) return i;
  return -1;
}

/** The side's finished Libraries, as handles in slot order. */
export function libraries(w: World, player: number): number[] {
  const c = w.cols;
  const out: number[] = [];
  for (let b = 0; b < w.entities.highWater; b++) {
    if (isBuilding(w, b) && c.owner[b] === player && c.kind[b] === LIBRARY && (c.mask[b]! & C_COMPLETE) !== 0) out.push(handleOf(w.entities, b));
  }
  return out;
}

/** The first of the side's finished Libraries with nothing to research (lowest slot), or 0. */
export function idleLibrary(w: World, player: number): number {
  if (freeSlot(w, player) < 0) return 0;
  return libraries(w, player).find((h) => slotOfLibrary(w, player, h) < 0) ?? 0;
}

/** Whether a tech is available to the side, ignoring the Library, the slot and price. */
function techCode(w: World, player: number, tech: number): ResearchCode {
  if (hasTech(w, player, tech)) return 'research.done';
  if (slotOfTech(w, player, tech) >= 0) return 'research.underway';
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
  if (slotOfLibrary(w, player, building) >= 0 || freeSlot(w, player) < 0) return 'research.busy';
  if (!canAfford(w.sides, player, techPriceFor(w, player, tech))) return 'research.cannotAfford';
  return 'ok';
}

/**
 * Status of a tech for the side (tech tree, AI). 'ok' means it can start now
 * at an idle Library. Pass `idle` (see idleLibrary) when checking many techs,
 * so the Libraries are scanned once.
 */
export function techStatus(w: World, player: number, tech: number, idle = idleLibrary(w, player)): ResearchCode {
  const code = techCode(w, player, tech);
  if (code !== 'ok') return code;
  if (idle === 0) return libraries(w, player).length > 0 ? 'research.busy' : 'research.notLibrary';
  if (!canAfford(w.sides, player, techPriceFor(w, player, tech))) return 'research.cannotAfford';
  return 'ok';
}

export function startResearch(w: World, player: number, building: number, tech: number): boolean {
  if (checkResearch(w, player, building, tech) !== 'ok') return false;
  pay(w.sides, player, techPriceFor(w, player, tech));
  const at = player * SLOTS + freeSlot(w, player);
  w.sides.research[at] = tech + 1;
  w.sides.researchProgress[at] = 0;
  w.sides.researchAt[at] = building;
  return true;
}

/** Cancels and refunds the research at a Library (building 0: every research of the side). */
export function cancelResearch(w: World, player: number, building: number): void {
  for (let i = 0; i < SLOTS; i++) {
    const at = player * SLOTS + i;
    const current = w.sides.research[at]!;
    if (current === 0 || (building !== 0 && w.sides.researchAt[at] !== building)) continue;
    refund(w.sides, player, techPriceFor(w, player, current - 1));
    clearSlot(w, at);
  }
}

function clearSlot(w: World, at: number): void {
  w.sides.research[at] = 0;
  w.sides.researchProgress[at] = 0;
  w.sides.researchAt[at] = 0;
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
    // Units aboard a transport (decision 0069) count as units here.
    if (w.entities.alive[s] !== 1 || c.owner[s] !== player || (c.mask[s]! & (C_BUILDING | C_UNIT | C_CARRIED)) === 0) continue;
    own.push(s);
    before.push(entityMaxHp(w, s));
  }
  // State that derived stats read (completed techs, age) changes only after
  // the old maxima are captured.
  commit?.();
  let territory = false;
  for (const e of effects) territory = applyEffect(w, player, e) || territory;
  own.forEach((s, i) => {
    // A special unit may have less health than the common one it replaces: never above the new maximum.
    const max = entityMaxHp(w, s);
    c.hp[s] = Math.min(max, Math.max(1, c.hp[s]! + max - before[i]!));
    if ((c.mask[s]! & (C_UNIT | C_CARRIED)) !== 0) c.speed[s] = unitSpeed(w, player, c.kind[s]!);
  });
  if (territory) recomputeTerritory(w);
}

export function researchSystem(w: World): void {
  const s = w.sides;
  for (let p = 0; p < w.playerCount; p++) {
    for (let i = 0; i < SLOTS; i++) {
      const at = p * SLOTS + i;
      const current = s.research[at]!;
      if (current === 0) continue;
      const b = buildingSlot(w, s.researchAt[at]!);
      if (b < 0 || w.cols.owner[b] !== p || w.cols.kind[b] !== LIBRARY) {
        cancelResearch(w, p, s.researchAt[at]!);
        continue;
      }
      s.researchProgress[at] = s.researchProgress[at]! + 1;
      const tech = current - 1;
      if (s.researchProgress[at]! >= TECHS[tech]!.ticks) {
        clearSlot(w, at);
        applyEffects(w, p, TECHS[tech]!.effects, () => (s.techs[p * TECHS.length + tech] = 1));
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
