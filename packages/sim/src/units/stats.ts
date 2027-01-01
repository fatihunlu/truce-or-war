/**
 * Effective unit stats: content values plus the owner's levels for the kind
 * (bought upgrades, decision 0050) and completed research. Derived on use from hashed side state, so no extra
 * per-unit state is needed (current hit points are stored in `hp`).
 */
import { AGES, BATCH, BUILDING_KINDS, HERO, NATIONS, TECHS, UNIT_KINDS, UNIT_UPGRADES, commonForm, nationPower, unitForm, type EntityKind, type NationPowerKind, type UnitClass, type UnitStat } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { floorDiv, fxFromRatio, type Fx } from '../math/fixed.js';
import type { World } from '../world.js';

const UNIT_AGE = UNIT_KINDS.map((k) => AGES.findIndex((a) => a.id === k.age));

export function unitAge(kind: number): number {
  return UNIT_AGE[kind] ?? 0;
}

/** A unit kind as this side fields it now: its form of the age (decision 0086), or its nation's special unit from its age on (decision 0083). */
export function formOf(w: World, player: number, kind: number): EntityKind | undefined {
  return unitForm(w.sides.nation[player]!, w.sides.age[player]!, kind);
}

/** The side's nation's power of a kind, per mille. */
export function powerOf(w: World, player: number, kind: NationPowerKind): number {
  return nationPower(w.sides.nation[player]!, kind);
}

/** Sum of a side's completed unit-stat modifiers for a class and stat, per mille. */
export function unitStatBonus(w: World, player: number, unitClass: UnitClass, stat: UnitStat): number {
  let sum = 0;
  const base = player * TECHS.length;
  for (let t = 0; t < TECHS.length; t++) {
    if (w.sides.techs[base + t] !== 1) continue;
    for (const e of TECHS[t]!.effects) {
      if (e.kind === 'unitStat' && e.stat === stat && (e.unitClass === unitClass || e.unitClass === 'all')) sum += e.addMilli;
    }
  }
  return sum;
}

/** Total per-mille bonus for a stat of one unit kind owned by `player`. */
function bonusMilli(w: World, player: number, kind: number, stat: UnitStat): number {
  const k = UNIT_KINDS[kind];
  if (!k?.unitClass) return 0;
  return unitStatBonus(w, player, k.unitClass, stat);
}

function scaled(base: number, milli: number): number {
  return base + floorDiv(base * milli, 1000);
}

/** Trainable infantry, oldest first (officers measure themselves against these). */
const INFANTRY = UNIT_KINDS.map((k, i) => ({ k, kind: i, age: UNIT_AGE[i]! }))
  .filter(({ k }) => k.role === 'military' && !k.hero && k.unitClass === 'infantry' && BUILDING_KINDS.some((b) => b.trains?.includes(k.id)))
  .sort((a, b) => a.age - b.age);

const LEVELS = UNIT_KINDS.map((k) => UNIT_UPGRADES[k.id] ?? []);

/** What the side's levels of a unit kind add to one stat. A hero has no levels: each age past the first adds to it (decision 0076). */
function levelSum(w: World, player: number, kind: number, stat: 'hp' | 'attack' | 'armor'): number {
  if (UNIT_KINDS[kind]?.hero) return HERO.perAge[stat] * (w.sides.age[player] ?? 0);
  const n = w.sides.unitLevel[player * UNIT_KINDS.length + kind]!;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += LEVELS[kind]![i]![stat];
  return sum;
}

/** Reach of a unit kind in per mille tiles, with the side's levels (siege engines reach further each level; decision 0072). */
export function unitRange(w: World, player: number, kind: number): number {
  const k = formOf(w, player, kind);
  if (!k) return 0;
  const n = w.sides.unitLevel[player * UNIT_KINDS.length + kind]!;
  let tenths = 0;
  for (let i = 0; i < n; i++) tenths += LEVELS[kind]![i]!.rangeTenths ?? 0;
  return k.rangeMilli + tenths * 100;
}

/** Armor of a unit: taken off each hit it receives. */
export function unitArmor(w: World, player: number, kind: number): number {
  return levelSum(w, player, kind, 'armor');
}

/** A kind's base hit points or attack, with its levels; officers derive theirs from the best infantry of the owner's age. */
function baseStat(w: World, player: number, kind: number, stat: 'hp' | 'attack'): number {
  const k = formOf(w, player, kind);
  if (!k) return stat === 'hp' ? 1 : 0;
  if (k.matchInfantryMilli === undefined) return k[stat] + levelSum(w, player, kind, stat);
  const age = w.sides.age[player]!;
  let best = k[stat];
  for (const inf of INFANTRY) if (inf.age <= age) best = floorDiv(commonForm(age, inf.kind)![stat] * k.matchInfantryMilli, 1000);
  return best;
}

export function unitMaxHp(w: World, player: number, kind: number): number {
  return Math.max(1, scaled(baseStat(w, player, kind, 'hp'), bonusMilli(w, player, kind, 'hp')));
}

export function unitAttack(w: World, player: number, kind: number): number {
  return scaled(baseStat(w, player, kind, 'attack'), bonusMilli(w, player, kind, 'attack'));
}

/** Movement speed in Q16.16 tiles per tick. */
export function unitSpeed(w: World, player: number, kind: number): Fx {
  const k = formOf(w, player, kind);
  if (!k) return 0;
  return fxFromRatio(scaled(k.speedMilli, bonusMilli(w, player, kind, 'speed')), 1000 * TICK_RATE);
}

/** Soldiers one production yields for the side's nation and age (1-3). */
export function batchSize(w: World, player: number, kind: number): number {
  const k = UNIT_KINDS[kind];
  const nation = NATIONS[w.sides.nation[player]!];
  if (!k || !nation) return 1;
  return nation.batch[k.id]?.[w.sides.age[player]!] ?? 1;
}

export function batchCostMilli(batch: number): number {
  return BATCH.costMilli[batch - 1] ?? 1000;
}

export function batchTicks(kind: number, batch: number): number {
  return Math.max(1, floorDiv((UNIT_KINDS[kind]?.trainTicks ?? 1) * (BATCH.timeMilli[batch - 1] ?? 1000), 1000));
}
