/**
 * Expeditions of the Explorers' Guild (decision 0086). Each Guild sends one
 * party at a time, for Wealth alone. The side chooses what the party goes for
 * and how far: the short journey always comes home, the long one brings more
 * for its price but may be lost. All numbers are our own values.
 */
import { BUILDING_KINDS, type Cost } from './economy.js';
import { UNIT_KINDS } from './units.js';

/** What a party can go for. Order is the index used in state and commands. */
export const EXPEDITION_GOALS = ['knowledge', 'soldiers', 'materials'] as const;
export type ExpeditionGoal = (typeof EXPEDITION_GOALS)[number];

export interface ExpeditionTrip {
  readonly id: string;
  readonly nameKey: string;
  /** Ticks until the party is home. */
  readonly ticks: number;
  /** Wealth, before the parties already away raise it. */
  readonly wealth: number;
  /** Chance that the party is lost, per mille. */
  readonly lostMilli: number;
  /** What it brings home, by goal. */
  readonly knowledge: number;
  readonly soldiers: number;
  readonly materials: Cost;
}

export interface ExpeditionConfig {
  readonly trips: readonly ExpeditionTrip[];
  /** The unit kind that joins a party sent for soldiers. */
  readonly soldier: string;
  /** Each party the side has away raises the next one's price by this much, per mille. */
  readonly awayMilli: number;
}

export const EXPEDITIONS: ExpeditionConfig = {
  trips: [
    { id: 'short', nameKey: 'expedition.trip.short', ticks: 1200, wealth: 90, lostMilli: 0, knowledge: 70, soldiers: 2, materials: { food: 70, timber: 70, metal: 50 } },
    { id: 'long', nameKey: 'expedition.trip.long', ticks: 2400, wealth: 160, lostMilli: 150, knowledge: 180, soldiers: 5, materials: { food: 180, timber: 180, metal: 130 } },
  ],
  soldier: 'musketeer',
  awayMilli: 500,
};

export const GUILD_KIND = BUILDING_KINDS.findIndex((b) => b.id === 'explorers_guild');
export const EXPEDITION_SOLDIER = UNIT_KINDS.findIndex((k) => k.id === EXPEDITIONS.soldier);

/** What a trip brings home for a goal, in resources (soldiers come on foot). */
export function expeditionHaul(goal: number, trip: number): Cost {
  const t = EXPEDITIONS.trips[trip];
  if (!t) return {};
  if (EXPEDITION_GOALS[goal] === 'knowledge') return { knowledge: t.knowledge };
  return EXPEDITION_GOALS[goal] === 'materials' ? t.materials : {};
}

/** Soldiers a trip brings home for a goal. */
export function expeditionSoldiers(goal: number, trip: number): number {
  return EXPEDITION_GOALS[goal] === 'soldiers' ? (EXPEDITIONS.trips[trip]?.soldiers ?? 0) : 0;
}
