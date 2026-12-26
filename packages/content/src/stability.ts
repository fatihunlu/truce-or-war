/**
 * City stability, revolt and police settings. All numbers are our own
 * initial values, tuned through testing. Stability is whole points, 0-100.
 */

export interface StabilityConfig {
  /** A new city starts here. */
  readonly start: number;
  /** A city with no bonus or pressure drifts to this value. */
  readonly base: number;
  /** A captured city restarts here. */
  readonly capturedStart: number;
  /** At or above: Calm. */
  readonly calmAt: number;
  /** Below: Revolt. Between this and `calmAt`: Unrest. */
  readonly revoltBelow: number;
  /** Output of a city in Unrest and in Revolt, per mille. */
  readonly unrestOutputMilli: number;
  readonly revoltOutputMilli: number;
  /** Stability moves toward its target by this much per second. */
  readonly stepPerSecond: number;
  /** Bonus per artist working in the city's Culture Center. */
  readonly perArtist: number;
  /** Bonus per worshipper in the city's temple (decision 0084): a little, Culture stays the way to calm. */
  readonly perWorshipper: number;
  /** Pressure right after a capture, fading to 0 over `conquestTicks`. */
  readonly conquestPenalty: number;
  readonly conquestTicks: number;
  /** A side is starving with less Food than this and income below `starvationIncomeBelow` per minute. */
  readonly starvationPenalty: number;
  readonly starvationFoodBelow: number;
  readonly starvationIncomeBelow: number;
  /** Starving costs stability only after this many seconds in a row: a short dip (Food spent before the first farms yield) does not. */
  readonly starvationGraceSeconds: number;
  /** Pressure per enemy soldier within `enemyRadiusTiles` of the city centre, up to the cap. */
  readonly perEnemySoldier: number;
  readonly enemyPressureCap: number;
  readonly enemyRadiusTiles: number;
  /** Pressure while any unit of a side at war is within `warNearTiles`. */
  readonly warNearPenalty: number;
  readonly warNearTiles: number;
  /** Extra pressure while the city is in Revolt (the reinforcing loop). */
  readonly revoltPenalty: number;
}

export const STABILITY: StabilityConfig = {
  start: 70,
  base: 65,
  capturedStart: 35,
  calmAt: 60,
  revoltBelow: 30,
  unrestOutputMilli: 750,
  revoltOutputMilli: 400,
  stepPerSecond: 1,
  perArtist: 3,
  perWorshipper: 1,
  conquestPenalty: 30,
  conquestTicks: 3600,
  starvationPenalty: 20,
  starvationFoodBelow: 10,
  starvationIncomeBelow: 40,
  starvationGraceSeconds: 60,
  perEnemySoldier: 2,
  enemyPressureCap: 20,
  enemyRadiusTiles: 12,
  warNearPenalty: 5,
  warNearTiles: 24,
  revoltPenalty: 10,
};

export interface RevoltConfig {
  /** Ticks between rebel waves while a city is in Revolt (the first comes at once). */
  readonly waveTicks: number;
  /** Rebels per wave, plus this many per age the city's owner has reached. */
  readonly rebelsPerWave: number;
  readonly rebelsPerAge: number;
  /** At most this many rebels from one city are alive at once. */
  readonly maxRebelsPerCity: number;
  /** Rebels appear within this many tiles of the city centre. */
  readonly spawnRadiusTiles: number;
  /** A revolt unresolved this long makes the city independent. */
  readonly loseAfterTicks: number;
}

export const REVOLT: RevoltConfig = {
  waveTicks: 600,
  rebelsPerWave: 3,
  rebelsPerAge: 1,
  maxRebelsPerCity: 12,
  spawnRadiusTiles: 9,
  loseAfterTicks: 3600,
};

export interface PoliceTier {
  /** Officers on duty during an event. */
  readonly officers: number;
  /** Stability bonus for the city. */
  readonly stability: number;
  /** Price and time of the upgrade into this tier (tier 1 comes with the building). */
  readonly upgradeCost: Readonly<Partial<Record<'food' | 'timber' | 'metal' | 'knowledge' | 'wealth' | 'culture', number>>>;
  readonly upgradeTicks: number;
}

export interface PoliceConfig {
  readonly tiers: readonly PoliceTier[];
  /** Officers fight, and events are noticed, within this radius of the city centre. */
  readonly radiusTiles: number;
  /** An event stays active this long after the last threat. */
  readonly eventGraceTicks: number;
  /** A dead officer returns after this long, one at a time. */
  readonly officerReturnTicks: number;
}

export const POLICE: PoliceConfig = {
  tiers: [
    { officers: 2, stability: 5, upgradeCost: {}, upgradeTicks: 0 },
    { officers: 4, stability: 10, upgradeCost: { timber: 120, wealth: 80 }, upgradeTicks: 600 },
    { officers: 6, stability: 15, upgradeCost: { metal: 120, wealth: 140 }, upgradeTicks: 900 },
  ],
  radiusTiles: 14,
  eventGraceTicks: 200,
  officerReturnTicks: 600,
};

export type StabilityState = 'calm' | 'unrest' | 'revolt';

export function stabilityState(value: number): StabilityState {
  if (value >= STABILITY.calmAt) return 'calm';
  return value >= STABILITY.revoltBelow ? 'unrest' : 'revolt';
}
