/**
 * What each unit kind is for a nation in an age (decision 0083): a nation's
 * special unit takes the place of a common kind from its age on. It keeps the
 * kind's index, price, levels and training, so a soldier already in the field
 * becomes the special one the moment its side enters the age.
 */
import { HERO } from './hero.js';
import { NATIONS, type NationPowerKind } from './nations.js';
import { AGES } from './research.js';
import { UNIT_KINDS, type EntityKind } from './units.js';

/** [nation][age][kind]. */
const FORMS: readonly (readonly (readonly EntityKind[])[])[] = NATIONS.map((n) =>
  AGES.map((_, age) => {
    const sp = n.special;
    if (!sp || age < AGES.findIndex((a) => a.id === sp.age)) return UNIT_KINDS;
    return UNIT_KINDS.map((k) => (k.id === sp.replaces ? { ...k, ...sp.stats, id: sp.id, nameKey: sp.nameKey, age: sp.age } : k));
  }),
);

/** The unit kind as a side of this nation fields it in this age. The plain kind for no nation (rebels). */
export function unitForm(nation: number, age: number, kind: number): EntityKind | undefined {
  return (FORMS[nation]?.[age] ?? UNIT_KINDS)[kind];
}

/** The special unit a nation gets on entering `age`, as its kind index, or -1. */
export function specialUnitAt(nation: number, age: number): number {
  const sp = NATIONS[nation]?.special;
  return sp && AGES[age]?.id === sp.age ? UNIT_KINDS.findIndex((k) => k.id === sp.replaces) : -1;
}

/** How far a nation's hero's aura reaches, in thousandths of a tile (decision 0083). */
export function heroAuraMilli(nation: number): number {
  return HERO.auraTiles * (1000 + nationPower(nation, 'heroAura'));
}

/** A nation's power of a kind, per mille (0 = it has none). */
export function nationPower(nation: number, kind: NationPowerKind): number {
  for (const p of NATIONS[nation]?.powers ?? []) if (p.kind === kind) return p.milli;
  return 0;
}
