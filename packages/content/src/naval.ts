/**
 * The sea (decision 0069): the Harbor, fishing, transports and sea trade.
 * All numbers are our own initial values, tuned through testing.
 *
 * - A Harbor stands on the shore. Its levels (BUILDING_UPGRADES.harbor, one
 *   per age) raise towers on its corners, make room for more fishing boats,
 *   and add to the Wealth its trade brings.
 * - Fishing boats sail to a shoal near their Harbor, fish there for a while,
 *   then move on to another shoal, picked at random; they bring in Food only
 *   while they fish.
 * - Sea trade is learned once per side at any Harbor, one level per age, and
 *   raises the trade income of every Harbor the side has.
 */
import type { Cost } from './economy.js';

export interface HarborConfig {
  /** Fishing boats one Harbor keeps before its first level (levels add `boats`). */
  readonly boats: number;
  /** A Harbor needs open water of at least this many tiles beside it. */
  readonly minSeaTiles: number;
  /** Boats fish shoals within this many tiles of their Harbor. */
  readonly fishRadiusTiles: number;
  /** At most this many boats fish one shoal at once. */
  readonly boatsPerShoal: number;
  /** A boat fishes a shoal this long, plus up to `stayJitterTicks`, then moves on. */
  readonly stayTicks: number;
  readonly stayJitterTicks: number;
  /** Each Harbor level adds this much to every boat's catch there, per mille. */
  readonly catchPerLevelMilli: number;
}

export const HARBOR: HarborConfig = {
  boats: 3,
  minSeaTiles: 120,
  fishRadiusTiles: 32,
  boatsPerShoal: 2,
  stayTicks: 500,
  stayJitterTicks: 300,
  catchPerLevelMilli: 100,
};

export interface TransportConfig {
  /** A unit boards once it is within this many tiles of its transport. */
  readonly boardTiles: number;
  /** A transport unloads onto land within this many tiles of where it stops. */
  readonly unloadTiles: number;
}

export const TRANSPORT: TransportConfig = {
  boardTiles: 3,
  unloadTiles: 3,
};

export interface SeaTradeLevel {
  readonly cost: Cost;
  readonly ticks: number;
  /** Added to every Harbor's trade income, per mille. */
  readonly tradeMilli: number;
  /** Added to the side's Wealth commerce limit, per minute. */
  readonly commerce: number;
}

/** Sea trade levels: level n needs age n - 1 (like building levels). Four: a fifth would earn a Harbor more than a Market. */
export const SEA_TRADE: readonly SeaTradeLevel[] = [
  { cost: { timber: 120, wealth: 80 }, ticks: 700, tradeMilli: 150, commerce: 40 },
  { cost: { timber: 160, wealth: 140, knowledge: 60 }, ticks: 900, tradeMilli: 150, commerce: 50 },
  { cost: { timber: 200, wealth: 220, knowledge: 120 }, ticks: 1100, tradeMilli: 200, commerce: 60 },
  { cost: { timber: 240, wealth: 320, knowledge: 200 }, ticks: 1300, tradeMilli: 250, commerce: 80 },
];
