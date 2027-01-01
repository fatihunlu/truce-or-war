/**
 * What each unit kind is for a nation in an age.
 *
 * - Every soldier takes a new form with every age its side enters (decision
 *   0086): a new name and a little more strength, free, soldiers in the field
 *   included. Most of a soldier's strength still comes from the levels its
 *   side buys (upgrades.ts).
 * - A nation's special unit takes the place of a common kind from its age on
 *   (decision 0083). It gains the same with each age as the kind it replaces,
 *   so it stays as far ahead of it, and takes a last name of its own in the
 *   Age of Discovery.
 *
 * Either way the kind keeps its index, price, levels, counters and training.
 */
import { HERO } from './hero.js';
import { NATIONS, type NationPowerKind } from './nations.js';
import { AGES } from './research.js';
import { UNIT_KINDS, type EntityKind } from './units.js';

/** A kind's form from an age on: its name, and what it has gained since the kind's own values (not since the last form). */
export interface UnitForm {
  readonly id: string;
  readonly age: string;
  readonly hp: number;
  readonly attack: number;
}

/** The forms of each kind after its first, oldest first. Our own values: about 5% more with each age. */
export const UNIT_FORMS: Readonly<Record<string, readonly UnitForm[]>> = {
  spearman: [
    { id: 'shield_bearer', age: 'classical', hp: 6, attack: 0 },
    { id: 'halberdier', age: 'medieval', hp: 12, attack: 1 },
    { id: 'pikeman', age: 'gunpowder', hp: 18, attack: 1 },
    { id: 'fusilier', age: 'discovery', hp: 24, attack: 2 },
  ],
  archer: [
    { id: 'master_archer', age: 'classical', hp: 4, attack: 0 },
    { id: 'crossbowman', age: 'medieval', hp: 8, attack: 1 },
    { id: 'heavy_crossbowman', age: 'gunpowder', hp: 12, attack: 1 },
    { id: 'skirmisher', age: 'discovery', hp: 16, attack: 2 },
  ],
  light_cavalry: [
    { id: 'outrider', age: 'medieval', hp: 7, attack: 0 },
    { id: 'border_rider', age: 'gunpowder', hp: 14, attack: 1 },
    { id: 'hussar', age: 'discovery', hp: 21, attack: 1 },
  ],
  swordsman: [
    { id: 'man_at_arms', age: 'medieval', hp: 8, attack: 1 },
    { id: 'broadswordsman', age: 'gunpowder', hp: 16, attack: 1 },
    { id: 'grenadier', age: 'discovery', hp: 24, attack: 2 },
  ],
  heavy_cavalry: [
    { id: 'demi_lancer', age: 'gunpowder', hp: 14, attack: 1 },
    { id: 'cuirassier', age: 'discovery', hp: 28, attack: 2 },
  ],
  musketeer: [{ id: 'line_infantry', age: 'discovery', hp: 7, attack: 1 }],
  archer_ship: [{ id: 'sloop', age: 'discovery', hp: 15, attack: 1 }],
  bombard_ship: [{ id: 'frigate', age: 'discovery', hp: 20, attack: 1 }],
  siege_cannon: [{ id: 'heavy_cannon', age: 'discovery', hp: 20, attack: 4 }],
};

const ageAt = (id: string): number => AGES.findIndex((a) => a.id === id);
const formNameKey = (form: string): string => `form.${form}.name`;

/** The common kinds in each age, as a side without a special unit fields them: [age][kind]. */
const COMMON: readonly (readonly EntityKind[])[] = AGES.map((_, age) =>
  UNIT_KINDS.map((k) => {
    const f = (UNIT_FORMS[k.id] ?? []).filter((x) => ageAt(x.age) <= age).at(-1);
    return f ? { ...k, hp: k.hp + f.hp, attack: k.attack + f.attack, form: f.id, nameKey: formNameKey(f.id) } : k;
  }),
);

/** [nation][age][kind]. */
const FORMS: readonly (readonly (readonly EntityKind[])[])[] = NATIONS.map((n) =>
  AGES.map((_, age) => {
    const sp = n.special;
    if (!sp || age < ageAt(sp.age)) return COMMON[age]!;
    const last = age === AGES.length - 1 ? { form: sp.last, nameKey: formNameKey(sp.last) } : {};
    return UNIT_KINDS.map((k, i) => {
      if (k.id !== sp.replaces) return COMMON[age]![i]!;
      const gained = COMMON[age]![i]!;
      const own = { ...k, ...sp.stats };
      return { ...own, hp: own.hp + gained.hp - k.hp, attack: own.attack + gained.attack - k.attack, id: sp.id, nameKey: sp.nameKey, age: sp.age, ...last };
    });
  }),
);

/** The unit kind as a side with no special unit fields it in this age. */
export function commonForm(age: number, kind: number): EntityKind | undefined {
  return (COMMON[age] ?? UNIT_KINDS)[kind];
}

/** Whether a side of this nation fields its special unit in the place of this kind in this age. */
export function isSpecialForm(nation: number, age: number, kind: number): boolean {
  return unitForm(nation, age, kind)?.id !== UNIT_KINDS[kind]?.id;
}

/** The kinds a side of this nation can already train before `age` that take a new form on entering it, as kind indices. */
export function newForms(nation: number, age: number): number[] {
  if (age <= 0) return [];
  return UNIT_KINDS.flatMap((k, i) => (ageAt(k.age) < age && unitForm(nation, age, i)!.nameKey !== unitForm(nation, age - 1, i)!.nameKey ? [i] : []));
}

/** The unit kind as a side of this nation fields it in this age; a side of no nation fields the common ones. */
export function unitForm(nation: number, age: number, kind: number): EntityKind | undefined {
  return (FORMS[nation]?.[age] ?? COMMON[age] ?? UNIT_KINDS)[kind];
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
