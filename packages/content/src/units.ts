/**
 * Unit kinds, validated by schemas.ts. Stats are our own initial values.
 * Military kinds are placeholders until the M3 roster; they are not
 * trainable yet and appear only in the stress-test setup.
 */
import type { Cost } from './economy.js';

export type UnitRole = 'citizen' | 'scout' | 'military';

export interface EntityKind {
  /** Stable ID. */
  readonly id: string;
  /** Translation key for the display name. */
  readonly nameKey: string;
  readonly role: UnitRole;
  /** Movement speed in tiles per second, as an integer per mille (1000 = 1 tile/s). */
  readonly speedMilli: number;
  /** Sight radius in tiles. */
  readonly sightTiles: number;
  readonly cost: Cost;
  /** Training time in ticks. */
  readonly trainTicks: number;
  /** Population used. */
  readonly pop: number;
  /** Each existing unit of this kind raises the price by this much (per mille of base). */
  readonly terraceMilli: number;
}

/** Order is the kind index used in snapshots and rendering. Append only. */
export const UNIT_KINDS: readonly EntityKind[] = [
  { id: 'citizen', nameKey: 'unit.citizen.name', role: 'citizen', speedMilli: 1800, sightTiles: 7, cost: { food: 50 }, trainTicks: 240, pop: 1, terraceMilli: 20 },
  { id: 'spearman', nameKey: 'unit.spearman.name', role: 'military', speedMilli: 2000, sightTiles: 7, cost: { food: 60, timber: 20 }, trainTicks: 300, pop: 1, terraceMilli: 0 },
  { id: 'archer', nameKey: 'unit.archer.name', role: 'military', speedMilli: 2000, sightTiles: 8, cost: { food: 40, timber: 40 }, trainTicks: 300, pop: 1, terraceMilli: 0 },
  { id: 'light_cavalry', nameKey: 'unit.light_cavalry.name', role: 'military', speedMilli: 3600, sightTiles: 8, cost: { food: 80, metal: 20 }, trainTicks: 400, pop: 1, terraceMilli: 0 },
  { id: 'scout', nameKey: 'unit.scout.name', role: 'scout', speedMilli: 4000, sightTiles: 11, cost: { food: 60 }, trainTicks: 300, pop: 1, terraceMilli: 200 },
];

export function unitKindIndex(id: string): number {
  return UNIT_KINDS.findIndex((k) => k.id === id);
}

export const TEAM_COUNT = 4;

/** Fog of war is recomputed every this many ticks (4 = 5 times per second). */
export const FOG_INTERVAL_TICKS = 4;
