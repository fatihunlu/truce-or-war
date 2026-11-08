/**
 * Unit kinds, validated by schemas.ts. Stats and the counter table are our
 * own initial values, tuned through testing.
 */
import type { Cost } from './economy.js';
import type { UnitClass } from './research.js';

export type UnitRole = 'citizen' | 'scout' | 'military' | 'police';

/** What a unit counts as when it is attacked (counter bonuses target these). */
export type TargetClass = UnitClass | 'civilian' | 'building';
export const TARGET_CLASSES = ['infantry', 'ranged', 'cavalry', 'civilian', 'building'] as const;

export interface EntityKind {
  /** Stable ID. */
  readonly id: string;
  /** Translation key for the display name. */
  readonly nameKey: string;
  readonly role: UnitRole;
  /** Military class (stat modifiers and counters); civilians have none. */
  readonly unitClass?: UnitClass;
  /** Movement speed in tiles per second, as an integer per mille (1000 = 1 tile/s). */
  readonly speedMilli: number;
  /** Sight radius in tiles. */
  readonly sightTiles: number;
  readonly cost: Cost;
  /** Training time in ticks. */
  readonly trainTicks: number;
  /** Population used. */
  readonly pop: number;
  /** Each existing unit of this kind raises the price by this much (per mille of base). */
  readonly terraceMilli: number;
  readonly hp: number;
  /** Damage per hit (0 = cannot attack). */
  readonly attack: number;
  /** Ticks between hits. */
  readonly attackTicks: number;
  /** Reach, centre to target edge, in per mille tiles. */
  readonly rangeMilli: number;
  /** Damage multiplier per target class, per mille (missing = 1000). */
  readonly bonus: Partial<Record<TargetClass, number>>;
  /** Age id from which the unit can be trained. */
  readonly age: string;
  /** Instead of its own hp and attack, uses this share (per mille) of the owner's best infantry for its age. */
  readonly matchInfantryMilli?: number;
}

/** Order is the kind index used in snapshots and rendering. Append only. */
export const UNIT_KINDS: readonly EntityKind[] = [
  {
    id: 'citizen', nameKey: 'unit.citizen.name', role: 'citizen', speedMilli: 1800, sightTiles: 7, cost: { food: 50 }, trainTicks: 240, pop: 1, terraceMilli: 20,
    hp: 50, attack: 2, attackTicks: 30, rangeMilli: 600, bonus: { building: 300 }, age: 'ancient',
  },
  {
    id: 'spearman', nameKey: 'unit.spearman.name', role: 'military', unitClass: 'infantry', speedMilli: 2000, sightTiles: 7, cost: { food: 50, timber: 25 }, trainTicks: 300, pop: 1, terraceMilli: 15,
    hp: 120, attack: 8, attackTicks: 20, rangeMilli: 600, bonus: { cavalry: 2200, building: 600 }, age: 'ancient',
  },
  {
    id: 'archer', nameKey: 'unit.archer.name', role: 'military', unitClass: 'ranged', speedMilli: 2000, sightTiles: 8, cost: { food: 40, timber: 40 }, trainTicks: 300, pop: 1, terraceMilli: 15,
    hp: 80, attack: 7, attackTicks: 24, rangeMilli: 6000, bonus: { infantry: 2000, building: 300 }, age: 'ancient',
  },
  {
    id: 'light_cavalry', nameKey: 'unit.light_cavalry.name', role: 'military', unitClass: 'cavalry', speedMilli: 3600, sightTiles: 9, cost: { food: 70, metal: 30 }, trainTicks: 360, pop: 1, terraceMilli: 15,
    hp: 150, attack: 9, attackTicks: 20, rangeMilli: 600, bonus: { ranged: 2000, civilian: 1500, building: 400 }, age: 'classical',
  },
  {
    id: 'scout', nameKey: 'unit.scout.name', role: 'scout', speedMilli: 4000, sightTiles: 11, cost: { food: 60 }, trainTicks: 300, pop: 1, terraceMilli: 200,
    hp: 60, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'ancient',
  },
  {
    id: 'swordsman', nameKey: 'unit.swordsman.name', role: 'military', unitClass: 'infantry', speedMilli: 1900, sightTiles: 7, cost: { food: 60, metal: 30 }, trainTicks: 340, pop: 1, terraceMilli: 15,
    hp: 160, attack: 12, attackTicks: 20, rangeMilli: 600, bonus: { infantry: 1400, building: 1600 }, age: 'classical',
  },
  {
    id: 'heavy_cavalry', nameKey: 'unit.heavy_cavalry.name', role: 'military', unitClass: 'cavalry', speedMilli: 3000, sightTiles: 8, cost: { food: 100, metal: 70, wealth: 20 }, trainTicks: 440, pop: 1, terraceMilli: 15,
    hp: 280, attack: 15, attackTicks: 24, rangeMilli: 700, bonus: { infantry: 1200, ranged: 1500, civilian: 1500, building: 500 }, age: 'medieval',
  },
  {
    id: 'musketeer', nameKey: 'unit.musketeer.name', role: 'military', unitClass: 'ranged', speedMilli: 1900, sightTiles: 8, cost: { food: 60, metal: 50, wealth: 20 }, trainTicks: 380, pop: 1, terraceMilli: 15,
    hp: 130, attack: 18, attackTicks: 36, rangeMilli: 7000, bonus: { cavalry: 1500, building: 1200 }, age: 'gunpowder',
  },
  // Never trained: spawned by a revolt.
  {
    id: 'rebel', nameKey: 'unit.rebel.name', role: 'military', unitClass: 'infantry', speedMilli: 2000, sightTiles: 8, cost: {}, trainTicks: 1, pop: 0, terraceMilli: 0,
    hp: 90, attack: 7, attackTicks: 20, rangeMilli: 600, bonus: { building: 700 }, age: 'ancient',
  },
  // Never trained: spawned by a Police Station during an event, and not controllable.
  {
    id: 'officer', nameKey: 'unit.officer.name', role: 'police', unitClass: 'infantry', speedMilli: 2200, sightTiles: 8, cost: {}, trainTicks: 1, pop: 0, terraceMilli: 0,
    hp: 60, attack: 4, attackTicks: 20, rangeMilli: 600, bonus: { building: 0 }, age: 'ancient', matchInfantryMilli: 500,
  },
];

export function unitKindIndex(id: string): number {
  return UNIT_KINDS.findIndex((k) => k.id === id);
}

export const TEAM_COUNT = 4;

/** Fog of war is recomputed every this many ticks (4 = 5 times per second). */
export const FOG_INTERVAL_TICKS = 4;

/** Combat settings. */
export interface CombatConfig {
  /** Each age a side has reached adds this to its units' hit points and attack, per mille. */
  readonly ageUpgradeMilli: number;
  /** Idle soldiers look for enemies this often (ticks), staggered by slot. */
  readonly acquireEveryTicks: number;
  /** Spatial grid cell edge in tiles, for target searches. */
  readonly gridCellTiles: number;
  /** Waypoints a unit can queue. */
  readonly maxWaypoints: number;
  /** Attack-moving or idle units leave a target that gets this far beyond their sight (tiles). */
  readonly leashTiles: number;
  /** Units on another side's (non-allied) territory lose this much of their full hit points per second, per mille. */
  readonly attritionPerSecMilli: number;
  /** Strength around a fallen city centre is counted within this radius of its centre (tiles). */
  readonly captureRadiusTiles: number;
  /** The capturer's strength must exceed the defender's times this, per mille. */
  readonly captureSuperiorityMilli: number;
  /** A captured city assimilates for this long: its buildings produce nothing. */
  readonly assimilateTicks: number;
  /** A captured city centre restarts with this share of its full hit points, per mille. */
  readonly capturedHpMilli: number;
}

export const COMBAT: CombatConfig = {
  ageUpgradeMilli: 80,
  acquireEveryTicks: 8,
  gridCellTiles: 8,
  maxWaypoints: 4,
  leashTiles: 4,
  attritionPerSecMilli: 8,
  captureRadiusTiles: 10,
  captureSuperiorityMilli: 1000,
  assimilateTicks: 1200,
  capturedHpMilli: 250,
};
