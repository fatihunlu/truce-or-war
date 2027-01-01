/**
 * Diplomacy settings. All numbers are our own initial values, tuned through
 * testing. Relation scores run from -100 to +100.
 */

/** Difficulty, weakest first (decision 0089). The same AI code on every level: only these numbers differ. */
export type DifficultyId = 'easy' | 'normal' | 'hard' | 'expert';

export interface DifficultyConfig {
  readonly nameKey: string;
  /** Ticks between AI decisions. */
  readonly thinkEveryTicks: number;
  /** The side's income, per mille (applied after the commerce limit). */
  readonly incomeMilli: number;
  /** Scouts the AI keeps exploring. It still sees only what its units see. */
  readonly scouts: number;
  /** Share of its population cap the AI keeps as soldiers in peace, and at war, per mille (decision 0071). */
  readonly armyPeaceMilli: number;
  readonly armyWarMilli: number;
  /** Siege (decision 0072): the age index from which the AI builds a Siege Workshop when at war, how many it keeps, and engines per soldier, per mille. */
  readonly siegeFromAge: number;
  readonly siegeWorkshops: number;
  readonly siegeShareMilli: number;
  /** Trade offers (decision 0074), before the nation's own pace: from when the AI makes them, and at least how long it waits between two. */
  readonly tradeFromTicks: number;
  readonly tradeGapTicks: number;
  /** City-states (decision 0093): from when the AI may take one by storm, and how many it keeps as friends with gifts. */
  readonly stateFromTicks: number;
  readonly stateFriends: number;
}

export const DIFFICULTIES: Readonly<Record<DifficultyId, DifficultyConfig>> = {
  easy: { nameKey: 'difficulty.easy.name', thinkEveryTicks: 50, incomeMilli: 800, scouts: 1, armyPeaceMilli: 100, armyWarMilli: 250, siegeFromAge: 2, siegeWorkshops: 1, siegeShareMilli: 100, tradeFromTicks: 6000, tradeGapTicks: 3600, stateFromTicks: 21600, stateFriends: 1 },
  normal: { nameKey: 'difficulty.normal.name', thinkEveryTicks: 20, incomeMilli: 1000, scouts: 1, armyPeaceMilli: 200, armyWarMilli: 450, siegeFromAge: 1, siegeWorkshops: 1, siegeShareMilli: 160, tradeFromTicks: 4200, tradeGapTicks: 2400, stateFromTicks: 15600, stateFriends: 1 },
  hard: { nameKey: 'difficulty.hard.name', thinkEveryTicks: 15, incomeMilli: 1100, scouts: 2, armyPeaceMilli: 200, armyWarMilli: 450, siegeFromAge: 1, siegeWorkshops: 1, siegeShareMilli: 180, tradeFromTicks: 3600, tradeGapTicks: 1900, stateFromTicks: 13800, stateFriends: 2 },
  expert: { nameKey: 'difficulty.expert.name', thinkEveryTicks: 10, incomeMilli: 1250, scouts: 3, armyPeaceMilli: 200, armyWarMilli: 450, siegeFromAge: 1, siegeWorkshops: 2, siegeShareMilli: 200, tradeFromTicks: 3000, tradeGapTicks: 1500, stateFromTicks: 12000, stateFriends: 3 },
};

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
  readonly teamScore: number;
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
  /** Relation score teammates start with in a team match. */
  teamScore: 80,
  peaceScore: 10,
  allianceScore: 20,
  tradeScore: 10,
  cancelTradeScore: -5,
  breakAllianceScore: -40,
  warOthersScore: -5,
  warAllyOfTargetScore: -15,
  breakAllianceOthersScore: -15,
};
