/**
 * Diplomacy settings. All numbers are our own initial values, tuned through
 * testing. Relation scores run from -100 to +100.
 */

/** What one side can offer another. Order is the stored index. Append only. */
export const PROPOSALS = ['peace', 'alliance', 'trade'] as const;
export type ProposalKind = (typeof PROPOSALS)[number];

/** Why an offer ended as it did. Order is the stored index. Append only. */
export const ANSWER_REASONS = ['accepted', 'refused', 'noAnswer', 'lowTrust', 'tooStrong', 'tooWeak', 'noBenefit'] as const;
export type AnswerReason = (typeof ANSWER_REASONS)[number];

export interface DiplomacyConfig {
  /** A proposal nobody answers lapses after this long. */
  readonly proposalTicks: number;
  /** After proposing, the same side waits this long before proposing to that side again. */
  readonly proposalCooldownTicks: number;
  /** After war, peace, an alliance or a broken alliance, the pair waits this long before the next such step. */
  readonly stateCooldownTicks: number;
  /** Wealth per minute each side gets from each trade pact (within its commerce limit). */
  readonly tradeWealthPerMin: number;
  /** Score change between the two sides. */
  readonly warScore: number;
  readonly peaceScore: number;
  readonly allianceScore: number;
  readonly tradeScore: number;
  readonly cancelTradeScore: number;
  readonly breakAllianceScore: number;
  /** Score change between the side acting and every other side. */
  readonly warOthersScore: number;
  /** ...instead of `warOthersScore`, for sides allied with the victim. */
  readonly warAllyOfTargetScore: number;
  readonly breakAllianceOthersScore: number;
}

export const DIPLOMACY: DiplomacyConfig = {
  proposalTicks: 600,
  proposalCooldownTicks: 1200,
  stateCooldownTicks: 1200,
  tradeWealthPerMin: 40,
  warScore: -30,
  peaceScore: 10,
  allianceScore: 20,
  tradeScore: 10,
  cancelTradeScore: -5,
  breakAllianceScore: -40,
  warOthersScore: -5,
  warAllyOfTargetScore: -15,
  breakAllianceOthersScore: -15,
};
