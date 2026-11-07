/**
 * Victory conditions and score. All three conditions are on by default.
 * Values are our own initial choices, tuned through testing.
 */

export interface VictoryConfig {
  /** Hold an enemy capital this long to win (ticks). */
  readonly capitalHoldTicks: number;
  /** Territory victory: share of land tiles (not lakes) to hold, per mille. */
  readonly territoryShareMilli: number;
  /** ...held continuously for this long (ticks). */
  readonly territoryHoldTicks: number;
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
  capitalHoldTicks: 1800,
  territoryShareMilli: 400,
  territoryHoldTicks: 2400,
  timeLimitTicks: 36000,
  score: {
    gatheredPerPoint: 10,
    culturePerPoint: 2,
    tilesPerPoint: 10,
    killValuePerPoint: 5,
    agePoints: 100,
  },
};

/** Victory reasons, as stored in state (0 = none). Append only. */
export const VICTORY_REASONS = ['none', 'capital', 'territory', 'score'] as const;
export type VictoryReason = (typeof VICTORY_REASONS)[number];
