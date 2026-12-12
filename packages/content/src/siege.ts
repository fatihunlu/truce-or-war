/**
 * Siege (decision 0072): settings shared by the engines. Each engine's own
 * values (reach, minimum reach, flight, set-up) are on its unit kind; the
 * Siege Workshop's levels are in BUILDING_UPGRADES.siege_workshop. All
 * numbers are our own initial values, tuned through testing.
 */
export interface SiegeConfig {
  /** A shot that lands strikes the unit it was aimed at in full only if it stands within this many tenths of a tile of where it lands. */
  readonly hitTenths: number;
  /** Field repair (Engineers' Hall) mends idle engines this often, in ticks. */
  readonly repairEveryTicks: number;
}

export const SIEGE: SiegeConfig = {
  hitTenths: 6,
  repairEveryTicks: 20,
};
