/**
 * Every soldier and scout there is a model of (decision 0086), by nation, kind
 * and age, with a piece for each level: 'unit:<kind>_<nation>@<age>' or, for a
 * nation's special unit, 'unit:<special id>@<age>'. army-gear.ts tells how the
 * two halves of a look fit together. A nation has no common unit of a kind
 * from the age its special unit takes over, but always one look of it: a
 * missionary can bring such a soldier over from another side before that age.
 */
import { AGES, NATIONS } from '@truce-or-war/content';
import { kindAge, soldier, type Maker } from './army-gear.js';
import type { Recipe } from './asset-recipes.js';
import { RIDERS } from './cavalry-recipes.js';
import { DISCOVERY_ARMY, DISCOVERY_SPECIALS } from './discovery-army-recipes.js';
import { FOOT } from './foot-recipes.js';
import { LOOKS, REBEL } from './infantry-recipes.js';
import { SPECIALS } from './special-recipes.js';

const ageOf = (id: string): number => AGES.findIndex((a) => a.id === id);
/** The Age of Discovery dresses everybody anew. */
const LAST = AGES.length - 1;
const COMMON: Readonly<Record<string, Maker>> = { ...FOOT, ...RIDERS };

export interface SoldierLook {
  readonly id: string;
  readonly kind: string;
  readonly nation: string;
  readonly age: number;
}
/** What a nation fields in place of each kind, in every age from the kind's own: its look, and what makes it. */
const FIELDED = NATIONS.flatMap(({ id: nation, special }) => Object.keys(COMMON).flatMap((kind) => {
  const first = kindAge(kind);
  const own = special?.replaces === kind ? ageOf(special.age) : AGES.length;
  return AGES.flatMap((_, age) => [
    ...(age >= first && (age < own || age === first) ? [{ id: `${kind}_${nation}@${age}`, kind, nation, age, make: (age === LAST ? DISCOVERY_ARMY : COMMON)[kind]! }] : []),
    ...(special && age >= own ? [{ id: `${special.id}@${age}`, kind, nation, age, make: (age === LAST ? DISCOVERY_SPECIALS : SPECIALS)[special.id]! }] : []),
  ]);
}));
export const SOLDIER_LOOKS: readonly SoldierLook[] = FIELDED;

export const SOLDIERS: readonly Recipe[] = [...FIELDED.flatMap(({ id, nation, age, make }) => soldier(id, make(LOOKS[nation]!, age, nation))), ...REBEL];
