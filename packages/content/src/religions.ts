/**
 * Religion helpers (decision 0084): which faith a side keeps, and the names
 * its temple goes by. The rules are the same for every religion.
 */
import { peopleCityState } from './city-states.js';
import type { BuildingKind } from './economy.js';
import { NATIONS, type ReligionId } from './nations.js';
import { UNIT_KINDS } from './units.js';

/** The religion of a people by index (a nation, or a city-state after them), or undefined for none (a plain side, index 255). */
export function religionOf(nation: number): ReligionId | undefined {
  return (NATIONS[nation] ?? peopleCityState(nation))?.religion;
}

/** Translation key of a building as a side of this nation calls it: its temple by its religion, the rest by their own name. */
export function buildingNameKey(kind: BuildingKind, nation: number): string {
  const religion = kind.id === 'temple' ? religionOf(nation) : undefined;
  return religion ? `religion.${religion}.temple` : kind.nameKey;
}

/**
 * Clergy (decision 0084): one unit kind for every religion, named and dressed
 * by it. Every few seconds each one heals the wounded soldiers around it, more
 * when no enemy is near; and those soldiers take a little less from every
 * hit. Both grow with the side's best temple. Our own values.
 */
export interface ClergyConfig {
  /** Clergy a side may have, the ones in training included: this many per finished temple... */
  readonly perTemple: number;
  /** ... and this many for a temple from this level on. */
  readonly perGrandTemple: { readonly level: number; readonly count: number };
  /** Own soldiers this close (tiles) are healed and steadied. */
  readonly reachTiles: number;
  /** Healing comes in pulses this many ticks apart. */
  readonly pulseTicks: number;
  /** An enemy unit this close (tiles) to the clergy means battle: the slower healing applies. */
  readonly battleTiles: number;
  /** Hit points healed per pulse out of battle, by the side's best temple level (0 = as built, then levels 1 to 4). */
  readonly heal: readonly number[];
  /** ... and in battle. */
  readonly healInBattle: readonly number[];
  /** Every hit on a steadied soldier is this much lighter, by best temple level. Where a hero's aura also reaches, the larger applies. */
  readonly auraArmor: readonly number[];
}

export const CLERGY: ClergyConfig = {
  perTemple: 1,
  perGrandTemple: { level: 3, count: 2 },
  reachTiles: 5,
  pulseTicks: 100,
  battleTiles: 8,
  heal: [10, 12, 14, 17, 20],
  healInBattle: [4, 5, 6, 7, 8],
  auraArmor: [1, 1, 1, 2, 2],
};

export const CLERGY_KIND = UNIT_KINDS.findIndex((k) => k.role === 'clergy');

/** Translation key of the clergy as a side of this nation calls them (priest, imam, lama, monk, Shinto priest). */
export function clergyNameKey(nation: number): string {
  const religion = religionOf(nation);
  return religion ? `religion.${religion}.clergy` : (UNIT_KINDS[CLERGY_KIND]?.nameKey ?? '');
}

/** True for the unarmed who go to war with an army: clergy and missionaries. They are selected with the soldiers and keep up with their attacks. */
export function marchesWithArmy(kind: number): boolean {
  const role = UNIT_KINDS[kind]?.role;
  return role === 'clergy' || role === 'missionary';
}

/** True for soldiers the clergy look after: the same as a hero's aura, and the hero too. */
export function takesCare(kind: number): boolean {
  const k = UNIT_KINDS[kind];
  return k !== undefined && k.role === 'military' && k.naval !== true && k.unitClass !== 'siege';
}

/**
 * Missionaries (decision 0084): from the Medieval Age, one per finished temple.
 * At temple level `intelLevel` they can gather intelligence on another side:
 * they leave the map and come back after a while with its army's size and
 * strength, or are caught. At `winOverLevel` they can win an enemy soldier
 * over by standing near it. Values by the side's best temple level (0 to 4).
 */
export interface MissionaryConfig {
  readonly perTemple: number;
  readonly intelLevel: number;
  readonly winOverLevel: number;
  /** Ticks away on a mission, by best temple level (0 where the skill is shut). */
  readonly intelTicks: readonly number[];
  /** Chance to come back, per mille: base, plus per temple level above `intelLevel` and per age ahead of the target (behind takes off; at most two count), less per soldier of the target beyond the first few. */
  readonly back: {
    readonly base: number;
    readonly perLevel: number;
    readonly perAgeLead: number;
    readonly freeSoldiers: number;
    readonly perSoldier: number;
    readonly soldiersMax: number;
    readonly min: number;
    readonly max: number;
  };
  /** A caught missionary costs this much relation score with the side that caught it. */
  readonly relationDrop: number;
  /** Winning over works within this reach, centre to centre, per mille tiles... */
  readonly winOverMilli: number;
  /** ... and takes this many ticks, by best temple level (0 where the skill is shut). */
  readonly winOverTicks: readonly number[];
  /** With an enemy clergy close to the soldier, it goes at this share of the speed, per mille. */
  readonly guardedMilli: number;
  /** After winning one over, a missionary waits this long before it can try again. */
  readonly waitTicks: number;
}

export const MISSIONARY: MissionaryConfig = {
  perTemple: 1,
  intelLevel: 2,
  winOverLevel: 3,
  intelTicks: [0, 0, 2400, 1800, 1200],
  back: { base: 600, perLevel: 100, perAgeLead: 100, freeSoldiers: 10, perSoldier: 5, soldiersMax: 300, min: 100, max: 950 },
  relationDrop: 15,
  winOverMilli: 4500,
  winOverTicks: [0, 0, 0, 140, 100],
  guardedMilli: 500,
  waitTicks: 600,
};

export const MISSIONARY_KIND = UNIT_KINDS.findIndex((k) => k.role === 'missionary');

/** Translation key of the missionary as a side of this nation calls it. */
export function missionaryNameKey(nation: number): string {
  const religion = religionOf(nation);
  return religion ? `religion.${religion}.missionary` : (UNIT_KINDS[MISSIONARY_KIND]?.nameKey ?? '');
}

/** True for soldiers a missionary can win over: on foot or on horseback, not a hero (nor siege engines, ships, clergy or missionaries). */
export function canBeWonOver(kind: number): boolean {
  const k = UNIT_KINDS[kind];
  return k !== undefined && k.role === 'military' && k.hero !== true && k.naval !== true && k.unitClass !== 'siege';
}
