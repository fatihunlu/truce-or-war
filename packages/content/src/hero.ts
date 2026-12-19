/**
 * Heroes (decision 0076): one per side, trained at the Hall of Heroes, which
 * stands in the side's own capital only. A hero is a strong soldier that
 * steadies the soldiers around it; when it falls, another can be trained.
 * Our own values.
 *
 * A hero buys no levels: it grows with its side's age. Its dress, and that of
 * its Hall, change with the age and belong to the side's nation
 * (tools/src/hero-recipes.ts). A new nation adds a title here and a look there.
 */
import { BUILDING_KINDS } from './economy.js';
import { NATIONS } from './nations.js';
import { UNIT_KINDS } from './units.js';

export interface HeroConfig {
  /** Heroes a side may have at once, the one in training included. */
  readonly limit: number;
  /** Own soldiers this close to the hero (tiles) fight better. */
  readonly auraTiles: number;
  /** ... their hits are this much heavier, per mille, rounded to the nearest point. */
  readonly auraAttackMilli: number;
  /** ... and every hit on them is this much lighter (a hit always does at least 1). */
  readonly auraArmor: number;
  /** What each age past the first adds to the hero. */
  readonly perAge: { readonly hp: number; readonly attack: number; readonly armor: number };
}

export const HERO: HeroConfig = {
  limit: 1,
  auraTiles: 7,
  auraAttackMilli: 120,
  auraArmor: 1,
  perAge: { hp: 90, attack: 4, armor: 1 },
};

export const HERO_KIND = UNIT_KINDS.findIndex((k) => k.hero === true);
export const HERO_HALL_KIND = BUILDING_KINDS.findIndex((b) => b.trains?.includes(UNIT_KINDS[HERO_KIND]?.id ?? '') === true);

/** Title of a nation's hero (`hero.<nation>.name`), by nation index. */
export function heroNameKey(nation: number): string {
  const id = NATIONS[nation]?.id;
  return id === undefined ? (UNIT_KINDS[HERO_KIND]?.nameKey ?? '') : `hero.${id}.name`;
}

/** One line about a nation's hero (`hero.<nation>.desc`). */
export function heroDescKey(nation: number): string {
  const id = NATIONS[nation]?.id;
  return id === undefined ? 'unit.hero.desc' : `hero.${id}.desc`;
}

/** True for soldiers a hero steadies: on foot and on horseback, not ships, engines or the hero itself. */
export function takesAura(kind: number): boolean {
  const k = UNIT_KINDS[kind];
  return k !== undefined && k.role === 'military' && k.hero !== true && k.naval !== true && k.unitClass !== 'siege';
}
