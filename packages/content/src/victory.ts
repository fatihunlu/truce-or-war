/**
 * Victory types, the score and the time limit. The types in play are chosen
 * when a match is set up (decision 0092); the best score when time runs out
 * decides every match that none of them ended.
 * Values are our own initial choices, tuned through testing.
 */

export interface VictoryType {
  readonly id: string;
  readonly nameKey: string;
  /** One line for the match setup: how it is won. */
  readonly descKey: string;
}

/** The ways to win that a match can turn on or off, in the order they are shown and checked. A new type is a new row, with its rule in the sim. */
export const VICTORY_TYPES = [
  { id: 'conquest', nameKey: 'victory.type.conquest', descKey: 'victory.type.conquestDesc' },
  { id: 'culture', nameKey: 'victory.type.culture', descKey: 'victory.type.cultureDesc' },
] as const satisfies readonly VictoryType[];
export type VictoryTypeId = (typeof VICTORY_TYPES)[number]['id'];

/** The types a match is played with: the known ones among `ids`, in table order. None, or no list, means all of them. */
export function victoryTypes(ids?: readonly string[] | null): readonly VictoryTypeId[] {
  const chosen = VICTORY_TYPES.map((v) => v.id).filter((id) => ids?.includes(id));
  return chosen.length > 0 ? chosen : VICTORY_TYPES.map((v) => v.id);
}

export interface VictoryConfig {
  /** Hold an enemy capital this long to win (ticks). */
  readonly capitalHoldTicks: number;
  /** Keep a finished Great Work standing this long to win (ticks; decision 0092). */
  readonly greatWorkHoldTicks: number;
  /** Match time limit (ticks); the highest score wins when it ends. */
  readonly timeLimitTicks: number;
  /** Score weights. */
  readonly score: {
    /** Points per this many resources gathered (Culture excluded). */
    readonly gatheredPerPoint: number;
    /** Points per this much Culture gathered. */
    readonly culturePerPoint: number;
    /** Points per this many territory tiles held now. */
    readonly tilesPerPoint: number;
    /** Points per this much value (price) of enemy units and buildings destroyed. */
    readonly killValuePerPoint: number;
    /** Points per age reached beyond the first. */
    readonly agePoints: number;
  };
}

export const VICTORY: VictoryConfig = {
  capitalHoldTicks: 2400,
  greatWorkHoldTicks: 4800,
  timeLimitTicks: 42000,
  score: {
    gatheredPerPoint: 10,
    culturePerPoint: 2,
    tilesPerPoint: 10,
    killValuePerPoint: 5,
    agePoints: 100,
  },
};

/** How long the winning thing must be held, by victory type (ticks). */
export function victoryHoldTicks(id: VictoryTypeId): number {
  return id === 'conquest' ? VICTORY.capitalHoldTicks : VICTORY.greatWorkHoldTicks;
}

/** Victory reasons, as stored in state (0 = none). 'team': won by what a teammate did. A change of order needs a new snapshot version. */
export const VICTORY_REASONS = ['none', 'capital', 'score', 'culture', 'team'] as const;
export type VictoryReason = (typeof VICTORY_REASONS)[number];
