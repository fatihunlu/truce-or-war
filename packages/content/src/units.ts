/**
 * Unit kinds, validated by schemas.ts. Stats and the counter table are our
 * own initial values, tuned through testing.
 */
import type { Cost } from './economy.js';
import type { UnitClass } from './research.js';

/** Fishing boats and transports are ships without weapons (decision 0069). Clergy heal and steady soldiers, missionaries gather intelligence and win soldiers over; neither carries a weapon (decision 0084). */
export type UnitRole = 'citizen' | 'scout' | 'military' | 'police' | 'fisher' | 'transport' | 'clergy' | 'missionary';

/** What a unit counts as when it is attacked (counter bonuses target these). Every ship counts as 'naval', every engine as 'siege'. */
export type TargetClass = UnitClass | 'civilian' | 'building';
export const TARGET_CLASSES = ['infantry', 'ranged', 'cavalry', 'civilian', 'building', 'naval', 'siege'] as const;

export interface EntityKind {
  /** Stable ID. */
  readonly id: string;
  /** Translation key for the display name. */
  readonly nameKey: string;
  /** The name it goes by in its side's age, when that is not its own (unit-forms.ts): texts `form.<form>.name` and `.desc`. */
  readonly form?: string;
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
  /** A ship: moves on water only, trained at a Harbor (decision 0069). */
  readonly naval?: boolean;
  /** Fishing boat: Food per minute while it fishes at a shoal. */
  readonly fishPerMin?: number;
  /** Transport: population it carries. */
  readonly carry?: number;
  /** Hits also strike enemy units within this radius of the target (tenths of a tile), for this share of the damage (per mille). */
  readonly splashTenths?: number;
  readonly splashMilli?: number;
  /** Siege (decision 0072): strikes buildings only, never units. */
  readonly buildingsOnly?: boolean;
  /** Siege: on its own it picks troops before buildings (the Field Gun; decision 0086). */
  readonly troopsFirst?: boolean;
  /** Siege: cannot strike anything closer than this, centre to target edge, in per mille tiles. */
  readonly minRangeMilli?: number;
  /** Siege: the shot flies this many ticks and lands where the target stood when it was loosed. */
  readonly flightTicks?: number;
  /** Siege: must stand set up this many ticks before it shoots, and takes `packTicks` to pack up before it moves. */
  readonly deployTicks?: number;
  readonly packTicks?: number;
  /** Hits harder at anything within COMBAT.closeMilli, by this much, per mille (decision 0083). */
  readonly closeBonusMilli?: number;
  /** A hero (decision 0076): few at once, grows with its side's age, steadies the soldiers around it. Settings in hero.ts. */
  readonly hero?: boolean;
}

/** Order is the kind index used in snapshots and rendering. Append only. */
export const UNIT_KINDS: readonly EntityKind[] = [
  {
    id: 'citizen', nameKey: 'unit.citizen.name', role: 'citizen', speedMilli: 1800, sightTiles: 7, cost: { food: 50 }, trainTicks: 240, pop: 1, terraceMilli: 20,
    hp: 50, attack: 2, attackTicks: 30, rangeMilli: 600, bonus: { building: 300, siege: 500 }, age: 'ancient',
  },
  {
    id: 'spearman', nameKey: 'unit.spearman.name', role: 'military', unitClass: 'infantry', speedMilli: 2000, sightTiles: 7, cost: { food: 50, timber: 25 }, trainTicks: 300, pop: 1, terraceMilli: 15,
    hp: 120, attack: 8, attackTicks: 20, rangeMilli: 600, bonus: { cavalry: 2200, building: 600 }, age: 'ancient',
  },
  {
    id: 'archer', nameKey: 'unit.archer.name', role: 'military', unitClass: 'ranged', speedMilli: 2000, sightTiles: 8, cost: { food: 40, timber: 40 }, trainTicks: 300, pop: 1, terraceMilli: 15,
    hp: 80, attack: 7, attackTicks: 24, rangeMilli: 6000, bonus: { infantry: 2000, building: 300, siege: 300 }, age: 'ancient',
  },
  {
    id: 'light_cavalry', nameKey: 'unit.light_cavalry.name', role: 'military', unitClass: 'cavalry', speedMilli: 3600, sightTiles: 9, cost: { food: 70, metal: 30 }, trainTicks: 360, pop: 1, terraceMilli: 15,
    hp: 150, attack: 9, attackTicks: 20, rangeMilli: 600, bonus: { ranged: 2000, civilian: 1500, building: 400, siege: 2000 }, age: 'classical',
  },
  {
    id: 'scout', nameKey: 'unit.scout.name', role: 'scout', speedMilli: 4000, sightTiles: 11, cost: { food: 60 }, trainTicks: 300, pop: 1, terraceMilli: 200,
    hp: 60, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'ancient',
  },
  {
    id: 'swordsman', nameKey: 'unit.swordsman.name', role: 'military', unitClass: 'infantry', speedMilli: 1900, sightTiles: 7, cost: { food: 60, metal: 30 }, trainTicks: 340, pop: 1, terraceMilli: 15,
    hp: 160, attack: 12, attackTicks: 20, rangeMilli: 600, bonus: { infantry: 1400, building: 1600, siege: 1500 }, age: 'classical',
  },
  {
    id: 'heavy_cavalry', nameKey: 'unit.heavy_cavalry.name', role: 'military', unitClass: 'cavalry', speedMilli: 3000, sightTiles: 8, cost: { food: 100, metal: 70, wealth: 20 }, trainTicks: 440, pop: 1, terraceMilli: 15,
    hp: 280, attack: 15, attackTicks: 24, rangeMilli: 700, bonus: { infantry: 1200, ranged: 1500, civilian: 1500, building: 500, siege: 1800 }, age: 'medieval',
  },
  {
    id: 'musketeer', nameKey: 'unit.musketeer.name', role: 'military', unitClass: 'ranged', speedMilli: 1900, sightTiles: 8, cost: { food: 60, metal: 50, wealth: 20 }, trainTicks: 380, pop: 1, terraceMilli: 15,
    hp: 130, attack: 18, attackTicks: 36, rangeMilli: 7000, bonus: { cavalry: 1500, building: 1200, siege: 600 }, age: 'gunpowder',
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
  // Ships (decision 0069): trained at a Harbor, on water only.
  {
    id: 'fishing_boat', nameKey: 'unit.fishing_boat.name', role: 'fisher', speedMilli: 2200, sightTiles: 7, cost: { timber: 60 }, trainTicks: 300, pop: 1, terraceMilli: 40,
    hp: 140, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'ancient', naval: true, fishPerMin: 54,
  },
  {
    id: 'transport_ship', nameKey: 'unit.transport_ship.name', role: 'transport', speedMilli: 2500, sightTiles: 8, cost: { timber: 120, wealth: 20 }, trainTicks: 360, pop: 0, terraceMilli: 60,
    hp: 420, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'ancient', naval: true, carry: 10,
  },
  {
    id: 'archer_ship', nameKey: 'unit.archer_ship.name', role: 'military', unitClass: 'naval', speedMilli: 2400, sightTiles: 9, cost: { timber: 110, wealth: 30 }, trainTicks: 420, pop: 1, terraceMilli: 25,
    hp: 300, attack: 9, attackTicks: 26, rangeMilli: 6500, bonus: { naval: 1400, infantry: 1300, cavalry: 1100, building: 400, siege: 300 }, age: 'ancient', naval: true,
  },
  {
    id: 'bombard_ship', nameKey: 'unit.bombard_ship.name', role: 'military', unitClass: 'naval', speedMilli: 1900, sightTiles: 10, cost: { timber: 150, metal: 60, wealth: 40 }, trainTicks: 520, pop: 1, terraceMilli: 25,
    hp: 380, attack: 22, attackTicks: 50, rangeMilli: 8500, bonus: { building: 1800, naval: 1300, infantry: 700, ranged: 700, cavalry: 700, siege: 1500 }, age: 'classical', naval: true,
    splashTenths: 12, splashMilli: 450,
  },
  // Siege engines (decision 0072): trained at the Siege Workshop, from the Classical age.
  {
    id: 'ram', nameKey: 'unit.ram.name', role: 'military', unitClass: 'siege', speedMilli: 1400, sightTiles: 6, cost: { timber: 140, metal: 40 }, trainTicks: 600, pop: 2, terraceMilli: 40,
    hp: 520, attack: 40, attackTicks: 50, rangeMilli: 700, bonus: { building: 3000 }, age: 'classical', buildingsOnly: true,
  },
  {
    id: 'catapult', nameKey: 'unit.catapult.name', role: 'military', unitClass: 'siege', speedMilli: 1300, sightTiles: 10, cost: { timber: 160, metal: 60, wealth: 20 }, trainTicks: 700, pop: 3, terraceMilli: 40,
    hp: 240, attack: 50, attackTicks: 100, rangeMilli: 9000, bonus: { building: 2500, siege: 1500 }, age: 'classical',
    minRangeMilli: 3000, flightTicks: 30, splashTenths: 12, splashMilli: 500,
  },
  {
    id: 'trebuchet', nameKey: 'unit.trebuchet.name', role: 'military', unitClass: 'siege', speedMilli: 1000, sightTiles: 12, cost: { timber: 240, metal: 120, wealth: 60 }, trainTicks: 900, pop: 4, terraceMilli: 40,
    hp: 320, attack: 150, attackTicks: 160, rangeMilli: 13000, bonus: { building: 2500 }, age: 'medieval', buildingsOnly: true,
    minRangeMilli: 4000, flightTicks: 50, deployTicks: 80, packTicks: 60,
  },
  {
    id: 'siege_cannon', nameKey: 'unit.siege_cannon.name', role: 'military', unitClass: 'siege', speedMilli: 1200, sightTiles: 10, cost: { timber: 140, metal: 180, wealth: 80 }, trainTicks: 800, pop: 4, terraceMilli: 40,
    hp: 400, attack: 80, attackTicks: 80, rangeMilli: 10000, bonus: { building: 2500, siege: 1500 }, age: 'gunpowder',
    minRangeMilli: 2000, flightTicks: 12, splashTenths: 14, splashMilli: 500,
  },
  // The hero (decision 0076): one per side, trained at the Hall of Heroes in the capital.
  {
    id: 'hero', nameKey: 'unit.hero.name', role: 'military', unitClass: 'infantry', speedMilli: 2200, sightTiles: 9, cost: { food: 150, metal: 60, wealth: 80 }, trainTicks: 700, pop: 2, terraceMilli: 0,
    hp: 420, attack: 18, attackTicks: 20, rangeMilli: 800, bonus: { infantry: 1200, cavalry: 1200, building: 700, siege: 1200 }, age: 'ancient', hero: true,
  },
  // Clergy (decision 0084): trained at the temple, heal and steady the soldiers around them. Settings in religions.ts.
  {
    id: 'clergy', nameKey: 'unit.clergy.name', role: 'clergy', speedMilli: 1900, sightTiles: 8, cost: { faith: 60, food: 20 }, trainTicks: 400, pop: 1, terraceMilli: 0,
    hp: 90, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'ancient',
  },
  // Missionaries (decision 0084): trained at the temple from the Medieval Age; their skills open with its levels. Settings in religions.ts.
  {
    id: 'missionary', nameKey: 'unit.missionary.name', role: 'missionary', speedMilli: 2100, sightTiles: 9, cost: { faith: 150, wealth: 50 }, trainTicks: 500, pop: 1, terraceMilli: 0,
    hp: 80, attack: 0, attackTicks: 20, rangeMilli: 600, bonus: {}, age: 'medieval',
  },
  // The Field Gun (decision 0086): a light gun that keeps up with the infantry and fires into massed troops. Little use on walls; riders are its bane.
  {
    id: 'field_gun', nameKey: 'unit.field_gun.name', role: 'military', unitClass: 'siege', speedMilli: 1800, sightTiles: 9, cost: { timber: 60, metal: 110, wealth: 60 }, trainTicks: 560, pop: 2, terraceMilli: 30,
    hp: 220, attack: 34, attackTicks: 70, rangeMilli: 8500, bonus: { infantry: 1500, ranged: 1600, cavalry: 600, building: 400, siege: 800, civilian: 800 }, age: 'discovery', troopsFirst: true,
    minRangeMilli: 2000, flightTicks: 8, splashTenths: 13, splashMilli: 550,
  },
];

/** True for ships (they move on water only). */
export function isNavalKind(kind: number): boolean {
  return UNIT_KINDS[kind]?.naval === true;
}

/** True for siege engines (decision 0072). */
export function isSiegeKind(kind: number): boolean {
  return UNIT_KINDS[kind]?.unitClass === 'siege';
}

export function unitKindIndex(id: string): number {
  return UNIT_KINDS.findIndex((k) => k.id === id);
}

export const TEAM_COUNT = 4;

/** Fog of war is recomputed every this many ticks (4 = 5 times per second). */
export const FOG_INTERVAL_TICKS = 4;

/** Combat settings. */
export interface CombatConfig {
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
  /** How near counts as close, centre to target edge, in per mille tiles (`closeBonusMilli`). */
  readonly closeMilli: number;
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
  acquireEveryTicks: 8,
  gridCellTiles: 8,
  maxWaypoints: 4,
  leashTiles: 4,
  attritionPerSecMilli: 8,
  closeMilli: 1500,
  captureRadiusTiles: 10,
  captureSuperiorityMilli: 1000,
  assimilateTicks: 1200,
  capturedHpMilli: 250,
};
