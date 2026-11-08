/**
 * Nations. Names are data and may change. In Stage 1 nations differ by how
 * many soldiers one production yields, per unit and age (1, 2 or 3).
 */

export interface NationKind {
  readonly id: string;
  readonly nameKey: string;
  /** Soldiers per production, per unit id, one entry per age (missing = 1). */
  readonly batch: Readonly<Record<string, readonly number[]>>;
}

/** Order is the nation index used in state. Append only. */
export const NATIONS: readonly NationKind[] = [
  {
    id: 'turkiye', nameKey: 'nation.turkiye.name',
    // Horse peoples: cavalry and archers come in larger batches early.
    batch: {
      spearman: [1, 1, 2, 2],
      archer: [1, 2, 2, 2],
      light_cavalry: [1, 2, 2, 3],
      swordsman: [1, 1, 1, 2],
      heavy_cavalry: [1, 1, 2, 2],
      musketeer: [1, 1, 1, 2],
    },
  },
  {
    id: 'england', nameKey: 'nation.england.name',
    // Foot and missile troops: infantry and ranged come in larger batches.
    batch: {
      spearman: [1, 2, 2, 2],
      archer: [1, 1, 2, 3],
      light_cavalry: [1, 1, 1, 2],
      swordsman: [1, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2],
      musketeer: [1, 1, 1, 3],
    },
  },
];

/**
 * Cost and time trade-off of a batch, per mille of one unit's price and
 * time, by batch size (index 0 = 1 soldier). Larger batches are cheaper and
 * faster per soldier but cost more up front and take longer to arrive.
 */
export const BATCH = {
  costMilli: [1000, 1900, 2700],
  timeMilli: [1000, 1500, 1900],
} as const;

export function nationIndex(id: string): number {
  return NATIONS.findIndex((n) => n.id === id);
}
