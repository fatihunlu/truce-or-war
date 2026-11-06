/**
 * Content data. Unit kinds are placeholders until the Zod content schemas;
 * stats are our own initial values.
 */

export interface EntityKind {
  /** Stable ID. */
  readonly id: string;
  /** Translation key for the display name. */
  readonly nameKey: string;
  /** Movement speed in tiles per second, as an integer per mille (1000 = 1 tile/s). */
  readonly speedMilli: number;
  /** Sight radius in tiles. */
  readonly sightTiles: number;
}

export const UNIT_KINDS: readonly EntityKind[] = [
  { id: 'citizen', nameKey: 'unit.citizen.name', speedMilli: 1800, sightTiles: 7 },
  { id: 'spearman', nameKey: 'unit.spearman.name', speedMilli: 2000, sightTiles: 7 },
  { id: 'archer', nameKey: 'unit.archer.name', speedMilli: 2000, sightTiles: 8 },
  { id: 'light_cavalry', nameKey: 'unit.light_cavalry.name', speedMilli: 3600, sightTiles: 8 },
  { id: 'scout', nameKey: 'unit.scout.name', speedMilli: 4000, sightTiles: 11 },
];

export const TEAM_COUNT = 4;

/** Fog of war is recomputed every this many ticks (4 = 5 times per second). */
export const FOG_INTERVAL_TICKS = 4;
export * from './map.js';
