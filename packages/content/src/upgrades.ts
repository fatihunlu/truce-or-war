/**
 * Upgrades bought with resources and time. Our own values.
 *
 * Soldiers (decision 0050): each trainable military unit kind has one level
 * per age from the age it is first trained in. Level n needs the side to have
 * reached the unit's age plus n - 1, takes a while at a building that trains
 * the unit, and raises every unit of that kind, existing ones included. This
 * replaces the free bonus each age used to give.
 *
 * Buildings (decision 0051): a building kind may offer upgrade paths. A
 * building picks one path with its first level and keeps to it; one level
 * per age (level n needs age n - 1). Paths are data, so new kinds of tower
 * only add entries here.
 */
import { BUILDING_KINDS, type Cost } from './economy.js';
import { AGES } from './research.js';
import { UNIT_KINDS, type TargetClass } from './units.js';

/** What one level of a unit kind adds (to the kind's base values). */
export interface UnitUpgradeLevel {
  readonly hp: number;
  readonly attack: number;
  /** Taken off every hit the unit receives (a hit always does at least 1). */
  readonly armor: number;
  readonly cost: Cost;
  readonly ticks: number;
  /** Fishing boats: added to the catch, per mille (decision 0069). */
  readonly catchMilli?: number;
  /** Siege engines that shoot: added to the reach, in tenths of a tile (decision 0072). */
  readonly rangeTenths?: number;
}

const ageIndex = (id: string): number => AGES.findIndex((a) => a.id === id);
const roundTo = (v: number, step: number): number => Math.max(step, Math.round(v / step) * step);

/**
 * Levels for one unit kind, from its base values: about 15% more hit points
 * and 12% more attack each, one armor, at a price of a few units' worth plus
 * Wealth, and longer for later levels.
 */
function unitLevels(kind: (typeof UNIT_KINDS)[number]): UnitUpgradeLevel[] {
  const count = AGES.length - ageIndex(kind.age);
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const cost: Record<string, number> = {};
    for (const [r, v] of Object.entries(kind.cost)) cost[r] = roundTo((v ?? 0) * (3 + 2 * n), 10);
    cost['wealth'] = (cost['wealth'] ?? 0) + 40 * n;
    // Ships without weapons get no attack; a fishing boat's level brings in more fish instead (decision 0069).
    const attack = kind.attack > 0 ? Math.max(1, Math.round(kind.attack * 0.12)) : 0;
    // Engines that shoot reach further with each level, to answer the towers' reach (decision 0072).
    const reach = kind.unitClass === 'siege' && kind.minRangeMilli !== undefined ? { rangeTenths: 5 } : {};
    return { hp: roundTo(kind.hp * 0.15, 5), attack, armor: 1, cost, ticks: 500 + 200 * n, ...(kind.fishPerMin ? { catchMilli: 120 } : {}), ...reach };
  });
}

/** Levels per unit kind id, for every military kind a building trains and every ship. A hero has none: it grows with the age (hero.ts). */
export const UNIT_UPGRADES: Readonly<Record<string, readonly UnitUpgradeLevel[]>> = Object.fromEntries(
  UNIT_KINDS.filter((k) => (k.role === 'military' && k.id !== 'rebel' && !k.hero) || k.naval === true).map((k) => [k.id, unitLevels(k)]),
);

/** What one level of a building path adds to the building's attack and hit points. */
export interface BuildingUpgradeLevel {
  readonly cost: Cost;
  readonly ticks: number;
  /** Added to damage per hit. */
  readonly damage: number;
  /** Added to reach, in tiles. */
  readonly rangeTiles: number;
  /** Added to the ticks between hits (negative = faster). */
  readonly attackTicks: number;
  /** Added to hit points. */
  readonly hp: number;
  /** Hits also strike enemy units within this radius of the target (tenths of a tile; the largest level counts). */
  readonly splashTenths: number;
  /** ... for this share of the damage, per mille (the largest level counts). */
  readonly splashMilli: number;
  /** Replaces the building's damage multiplier against these classes (the last level that sets one counts). */
  readonly bonus?: Partial<Record<TargetClass, number>>;
  /** Harbor (decision 0069): towers raised on its corners (each shoots), room for more fishing boats, and Wealth per minute added to its trade. */
  readonly towers?: number;
  readonly boats?: number;
  readonly trade?: number;
  /** Siege Workshop (decision 0072): taken off training time here, per mille (levels add up). */
  readonly trainMilli?: number;
  /** ... taken off the price of what is trained here, per mille (levels add up). */
  readonly priceMilli?: number;
  /** ... for the whole side: idle engines on own land mend this share of their full hit points a second, per mille. */
  readonly repairMilli?: number;
  /** ... for the whole side: engines deal this much more against buildings, per mille. */
  readonly siegeDamageMilli?: number;
  /** Temple (decision 0084): its worshippers bring this much more Faith, per mille (levels add up). */
  readonly faithMilli?: number;
}

export interface BuildingUpgradePath {
  readonly id: string;
  readonly nameKey: string;
  readonly descKey: string;
  readonly levels: readonly BuildingUpgradeLevel[];
}

const ARCHERY: BuildingUpgradePath = {
  id: 'archery',
  nameKey: 'upgrade.path.archery.name',
  descKey: 'upgrade.path.archery.desc',
  levels: [
    { cost: { timber: 120, wealth: 60 }, ticks: 600, damage: 3, rangeTiles: 1, attackTicks: -3, hp: 150, splashTenths: 0, splashMilli: 0 },
    { cost: { timber: 180, metal: 60, wealth: 90 }, ticks: 800, damage: 3, rangeTiles: 1, attackTicks: -3, hp: 200, splashTenths: 0, splashMilli: 0 },
    { cost: { timber: 240, metal: 100, wealth: 140 }, ticks: 1000, damage: 4, rangeTiles: 0, attackTicks: -3, hp: 250, splashTenths: 0, splashMilli: 0 },
    { cost: { timber: 300, metal: 150, wealth: 200 }, ticks: 1200, damage: 5, rangeTiles: 1, attackTicks: -3, hp: 300, splashTenths: 0, splashMilli: 0 },
    { cost: { timber: 360, metal: 220, wealth: 280 }, ticks: 1400, damage: 5, rangeTiles: 0, attackTicks: -2, hp: 350, splashTenths: 0, splashMilli: 0 },
  ],
};

const BOMBARD: BuildingUpgradePath = {
  id: 'bombard',
  nameKey: 'upgrade.path.bombard.name',
  descKey: 'upgrade.path.bombard.desc',
  levels: [
    // Gun towers are the answer to siege engines (decision 0072).
    { cost: { timber: 80, metal: 120, wealth: 60 }, ticks: 600, damage: 10, rangeTiles: 0, attackTicks: 18, hp: 150, splashTenths: 12, splashMilli: 500, bonus: { building: 800, siege: 1600 } },
    { cost: { timber: 100, metal: 180, wealth: 90 }, ticks: 800, damage: 6, rangeTiles: 0, attackTicks: 0, hp: 200, splashTenths: 15, splashMilli: 550 },
    { cost: { timber: 140, metal: 240, wealth: 140 }, ticks: 1000, damage: 8, rangeTiles: 0, attackTicks: 0, hp: 250, splashTenths: 18, splashMilli: 600, bonus: { building: 1200 } },
    { cost: { timber: 180, metal: 300, wealth: 200 }, ticks: 1200, damage: 10, rangeTiles: 1, attackTicks: 0, hp: 300, splashTenths: 20, splashMilli: 650 },
    { cost: { timber: 220, metal: 380, wealth: 280 }, ticks: 1400, damage: 10, rangeTiles: 0, attackTicks: -4, hp: 350, splashTenths: 22, splashMilli: 650 },
  ],
};

/**
 * The Harbor's one path (decision 0069): each level adds towers on its
 * corners, room for more fishing boats and more trade. The fourth level
 * mounts cannon in the towers.
 */
const HARBOR_WORKS: BuildingUpgradePath = {
  id: 'harbor_works',
  nameKey: 'upgrade.path.harbor_works.name',
  descKey: 'upgrade.path.harbor_works.desc',
  levels: [
    { cost: { timber: 150, wealth: 60 }, ticks: 700, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 300, splashTenths: 0, splashMilli: 0, towers: 2, boats: 2, trade: 3 },
    { cost: { timber: 200, metal: 60, wealth: 100 }, ticks: 900, damage: 2, rangeTiles: 1, attackTicks: 0, hp: 400, splashTenths: 0, splashMilli: 0, towers: 1, boats: 2, trade: 4 },
    { cost: { timber: 240, metal: 120, wealth: 160 }, ticks: 1100, damage: 3, rangeTiles: 0, attackTicks: -2, hp: 500, splashTenths: 0, splashMilli: 0, towers: 1, boats: 2, trade: 5 },
    { cost: { timber: 280, metal: 200, wealth: 240 }, ticks: 1300, damage: 4, rangeTiles: 1, attackTicks: 0, hp: 600, splashTenths: 12, splashMilli: 400, boats: 2, trade: 6, bonus: { naval: 1600 } },
    { cost: { timber: 340, metal: 280, wealth: 340 }, ticks: 1500, damage: 4, rangeTiles: 0, attackTicks: -2, hp: 700, splashTenths: 12, splashMilli: 400, boats: 1, trade: 1 },
  ],
};

/**
 * The Siege Workshop's one path (decision 0072): one level per age from the
 * Classical. Every level speeds up the work; the Engineers' Hall mends idle
 * engines on own land, and the Arsenal and the Royal Arsenal make engines cheaper here and
 * heavier against buildings everywhere.
 */
const SIEGE_WORKS: BuildingUpgradePath = {
  id: 'siege_works',
  nameKey: 'upgrade.path.siege_works.name',
  descKey: 'upgrade.path.siege_works.desc',
  levels: [
    { cost: { timber: 160, wealth: 60 }, ticks: 700, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 200, splashTenths: 0, splashMilli: 0, trainMilli: 150 },
    { cost: { timber: 220, metal: 80, wealth: 100, knowledge: 40 }, ticks: 900, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 300, splashTenths: 0, splashMilli: 0, trainMilli: 100, repairMilli: 10 },
    { cost: { timber: 260, metal: 160, wealth: 160, knowledge: 100 }, ticks: 1100, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 400, splashTenths: 0, splashMilli: 0, trainMilli: 100, priceMilli: 100, siegeDamageMilli: 100 },
    { cost: { timber: 320, metal: 240, wealth: 240, knowledge: 160 }, ticks: 1300, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 500, splashTenths: 0, splashMilli: 0, trainMilli: 50, priceMilli: 50, siegeDamageMilli: 50 },
  ],
};

/**
 * The temple's one path (decision 0084): four levels, one per age from the Ancient,
 * paid in Wealth and Faith. Each makes the building grander, its worshippers
 * bring more Faith, and (with the clergy) its priests grow stronger.
 */
const TEMPLE_WORKS: BuildingUpgradePath = {
  id: 'temple_works',
  nameKey: 'upgrade.path.temple_works.name',
  descKey: 'upgrade.path.temple_works.desc',
  levels: [
    { cost: { wealth: 60, faith: 40 }, ticks: 600, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 200, splashTenths: 0, splashMilli: 0, faithMilli: 150 },
    { cost: { wealth: 120, faith: 100 }, ticks: 800, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 300, splashTenths: 0, splashMilli: 0, faithMilli: 150 },
    { cost: { wealth: 200, faith: 180 }, ticks: 1000, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 400, splashTenths: 0, splashMilli: 0, faithMilli: 150 },
    { cost: { wealth: 300, faith: 280 }, ticks: 1200, damage: 0, rangeTiles: 0, attackTicks: 0, hp: 500, splashTenths: 0, splashMilli: 0, faithMilli: 150 },
  ],
};

/** Upgrade paths per building kind id. A building takes one path only. */
export const BUILDING_UPGRADES: Readonly<Record<string, readonly BuildingUpgradePath[]>> = {
  tower: [ARCHERY, BOMBARD],
  harbor: [HARBOR_WORKS],
  siege_workshop: [SIEGE_WORKS],
  temple: [TEMPLE_WORKS],
};

/** The age index a level needs: a unit's own age plus the level less one (`baseAge` 0 for buildings). */
export function upgradeAge(baseAge: number, level: number): number {
  return baseAge + level - 1;
}

/** The age a building kind opens in, as an index (0 when it has none): the base age of its levels (decision 0072). */
export function buildingAge(kind: number): number {
  const id = BUILDING_KINDS[kind]?.age;
  return id === undefined ? 0 : Math.max(0, ageIndex(id));
}
