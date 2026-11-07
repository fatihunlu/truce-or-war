/**
 * Effective unit stats: content values plus the owner's age upgrade and
 * completed research. Derived on use from hashed side state, so no extra
 * per-unit state is needed (current hit points are stored in `hp`).
 */
import { AGES, BATCH, COMBAT, NATIONS, TECHS, UNIT_KINDS, type UnitClass, type UnitStat } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { floorDiv, fxFromRatio, type Fx } from '../math/fixed.js';
import type { World } from '../world.js';

const UNIT_AGE = UNIT_KINDS.map((k) => AGES.findIndex((a) => a.id === k.age));

export function unitAge(kind: number): number {
  return UNIT_AGE[kind] ?? 0;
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
  const age = stat === 'speed' ? 0 : w.sides.age[player]! * COMBAT.ageUpgradeMilli;
  return age + unitStatBonus(w, player, k.unitClass, stat);
}

function scaled(base: number, milli: number): number {
  return base + floorDiv(base * milli, 1000);
}

export function unitMaxHp(w: World, player: number, kind: number): number {
  return Math.max(1, scaled(UNIT_KINDS[kind]?.hp ?? 1, bonusMilli(w, player, kind, 'hp')));
}

export function unitAttack(w: World, player: number, kind: number): number {
  return scaled(UNIT_KINDS[kind]?.attack ?? 0, bonusMilli(w, player, kind, 'attack'));
}

/** Movement speed in Q16.16 tiles per tick. */
export function unitSpeed(w: World, player: number, kind: number): Fx {
  const k = UNIT_KINDS[kind];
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
