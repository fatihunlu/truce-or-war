/**
 * Content data. In M0 this only lists the entity kinds used by the benchmark
 * scene. Zod schemas and real content arrive in M1.
 */

export interface EntityKind {
  /** Stable ID. */
  readonly id: string;
  /** Translation key for the display name. */
  readonly nameKey: string;
  /** Movement speed in tiles per second, as an integer per mille (1000 = 1 tile/s). */
  readonly speedMilli: number;
}

export const BENCH_KINDS: readonly EntityKind[] = [
  { id: 'citizen', nameKey: 'unit.citizen.name', speedMilli: 1800 },
  { id: 'spearman', nameKey: 'unit.spearman.name', speedMilli: 2000 },
  { id: 'archer', nameKey: 'unit.archer.name', speedMilli: 2000 },
  { id: 'light_cavalry', nameKey: 'unit.light_cavalry.name', speedMilli: 3600 },
  { id: 'scout', nameKey: 'unit.scout.name', speedMilli: 4000 },
];

export const TEAM_COUNT = 4;
export * from './map.js';
