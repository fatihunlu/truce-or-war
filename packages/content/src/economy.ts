/**
 * Economy content: resources, buildings and economy settings.
 * All numbers are our own initial values, tuned through testing.
 * Rates are per minute of game time (1,200 ticks); costs are whole units.
 */

/** Resource ids in a fixed order (their index is used in arrays). Append only. */
export const RESOURCES = ['food', 'timber', 'metal', 'knowledge', 'wealth', 'culture', 'faith'] as const;
export type ResourceId = (typeof RESOURCES)[number];
export const RESOURCE_COUNT = RESOURCES.length;

export function resourceIndex(id: ResourceId): number {
  return RESOURCES.indexOf(id);
}

export function resourceNameKey(id: ResourceId): string {
  return `resource.${id}.name`;
}

/** A price in whole resource units. Missing resources cost nothing. */
export type Cost = Partial<Record<ResourceId, number>>;

export type BuildingCategory = 'city' | 'economy' | 'civic' | 'military';

/** Where a building may stand beyond the common rules. */
export type PlacementRule =
  /** At least `forestTiles` forest tiles within `radius` of the footprint edge. */
  | { readonly kind: 'forestNearby'; readonly radius: number; readonly forestTiles: number }
  /** The footprint must cover a mine site. */
  | { readonly kind: 'mineSite' }
  /** On the shore: land, next to open water of at least HARBOR.minSeaTiles (decision 0069). */
  | { readonly kind: 'coast' };

export interface WorkerSlots {
  readonly max: number;
  readonly resource: ResourceId;
  /** Output per worker per minute. */
  readonly ratePerMin: number;
}

export interface BuildingKind {
  readonly id: string;
  readonly nameKey: string;
  readonly category: BuildingCategory;
  /** Square footprint edge in tiles. */
  readonly size: number;
  readonly cost: Cost;
  /** Construction effort: ticks for a single builder. */
  readonly buildTicks: number;
  readonly hp: number;
  /** Sight radius in tiles, from the footprint centre. */
  readonly sightTiles: number;
  /** Each existing building of this kind raises the price by this much (per mille of base). */
  readonly terraceMilli: number;
  /** Belongs to a city: must stand on own land (or within an own city's border reach on allied land); counts toward the nearest city (decision 0052). */
  readonly needsEconomicRadius: boolean;
  /** At most this many per city (0 = no per-city limit). */
  readonly perCity: number;
  readonly placement?: PlacementRule;
  readonly workers?: WorkerSlots;
  /** Workers go inside: hidden and out of harm's way while they work here. */
  readonly workersInside?: boolean;
  readonly passiveIncome?: { readonly resource: ResourceId; readonly perMin: number };
  /** Tiles of territory this building claims around itself. */
  readonly territoryRadius?: number;
  /** Unit ids this building can train. */
  readonly trains?: readonly string[];
  /** Shoots at enemies in range on its own (towers, forts, city centres). */
  readonly attack?: BuildingAttack;
  /** Age id from which the building can be placed (missing = the first age; decision 0072). */
  readonly age?: string;
  /** Stands only in the side's own capital, and falls with it (decision 0076). */
  readonly capitalOnly?: boolean;
  /** One at a time per side, in any of its cities; it falls when that city is taken (decision 0092). */
  readonly onePerSide?: boolean;
  /** Built only in matches played with this victory type (content VICTORY_TYPES; decision 0092). */
  readonly victory?: 'culture';
}

export interface BuildingAttack {
  readonly damage: number;
  readonly attackTicks: number;
  /** Reach from the footprint edge, in tiles. */
  readonly rangeTiles: number;
  /** Damage multiplier per target class, per mille (missing = 1000). */
  readonly bonus: Partial<Record<'infantry' | 'ranged' | 'cavalry' | 'civilian' | 'building' | 'naval' | 'siege', number>>;
}

/** Order is the kind index used in state and snapshots. Append only. */
export const BUILDING_KINDS: readonly BuildingKind[] = [
  {
    id: 'city_center', nameKey: 'building.city_center.name', category: 'city', size: 5,
    cost: { timber: 250, food: 100, wealth: 50 }, buildTicks: 1200, hp: 2500, sightTiles: 16, terraceMilli: 250,
    needsEconomicRadius: false, perCity: 0, territoryRadius: 16, trains: ['citizen', 'scout'],
    attack: { damage: 6, attackTicks: 30, rangeTiles: 6, bonus: { building: 0, siege: 400 } },
  },
  {
    id: 'farm', nameKey: 'building.farm.name', category: 'economy', size: 2,
    cost: { timber: 40 }, buildTicks: 300, hp: 400, sightTiles: 4, terraceMilli: 60,
    needsEconomicRadius: true, perCity: 0, workers: { max: 1, resource: 'food', ratePerMin: 72 },
  },
  {
    id: 'woodcutter_camp', nameKey: 'building.woodcutter_camp.name', category: 'economy', size: 2,
    cost: { timber: 50 }, buildTicks: 300, hp: 500, sightTiles: 4, terraceMilli: 60,
    needsEconomicRadius: true, perCity: 0, placement: { kind: 'forestNearby', radius: 4, forestTiles: 8 },
    workers: { max: 5, resource: 'timber', ratePerMin: 30 },
  },
  {
    id: 'mine', nameKey: 'building.mine.name', category: 'economy', size: 2,
    cost: { timber: 60, food: 20 }, buildTicks: 400, hp: 600, sightTiles: 4, terraceMilli: 60,
    needsEconomicRadius: true, perCity: 0, placement: { kind: 'mineSite' },
    workers: { max: 5, resource: 'metal', ratePerMin: 24 },
  },
  {
    id: 'university', nameKey: 'building.university.name', category: 'civic', size: 3,
    cost: { timber: 120, wealth: 60 }, buildTicks: 800, hp: 900, sightTiles: 5, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1, workers: { max: 5, resource: 'knowledge', ratePerMin: 18 }, workersInside: true,
  },
  {
    id: 'market', nameKey: 'building.market.name', category: 'civic', size: 3,
    cost: { timber: 100, food: 50 }, buildTicks: 700, hp: 800, sightTiles: 5, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1, passiveIncome: { resource: 'wealth', perMin: 60 },
  },
  {
    id: 'fort', nameKey: 'building.fort.name', category: 'military', size: 3,
    cost: { timber: 150, metal: 100 }, buildTicks: 1000, hp: 2500, sightTiles: 10, terraceMilli: 200,
    needsEconomicRadius: false, perCity: 0, territoryRadius: 8,
    attack: { damage: 14, attackTicks: 30, rangeTiles: 8, bonus: { building: 0, siege: 800 } },
    // A frontier base: everything the Barracks and the Stable train.
    trains: ['spearman', 'archer', 'swordsman', 'musketeer', 'light_cavalry', 'heavy_cavalry'],
  },
  {
    id: 'library', nameKey: 'building.library.name', category: 'civic', size: 3,
    cost: { timber: 120, food: 40 }, buildTicks: 700, hp: 900, sightTiles: 5, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1,
  },
  {
    id: 'barracks', nameKey: 'building.barracks.name', category: 'military', size: 3,
    cost: { timber: 120 }, buildTicks: 700, hp: 1200, sightTiles: 6, terraceMilli: 120,
    needsEconomicRadius: true, perCity: 0, trains: ['spearman', 'archer', 'swordsman', 'musketeer'],
  },
  {
    id: 'stable', nameKey: 'building.stable.name', category: 'military', size: 3,
    cost: { timber: 140, food: 60 }, buildTicks: 800, hp: 1200, sightTiles: 6, terraceMilli: 120,
    needsEconomicRadius: true, perCity: 0, trains: ['light_cavalry', 'heavy_cavalry'],
  },
  {
    id: 'tower', nameKey: 'building.tower.name', category: 'military', size: 2,
    cost: { timber: 100, metal: 40 }, buildTicks: 600, hp: 1000, sightTiles: 9, terraceMilli: 150,
    needsEconomicRadius: false, perCity: 0,
    attack: { damage: 10, attackTicks: 30, rangeTiles: 7, bonus: { building: 0, siege: 500 } },
  },
  {
    id: 'culture_center', nameKey: 'building.culture_center.name', category: 'civic', size: 3,
    cost: { timber: 100, wealth: 40 }, buildTicks: 700, hp: 800, sightTiles: 5, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1, workers: { max: 5, resource: 'culture', ratePerMin: 18 }, workersInside: true,
  },
  {
    id: 'police_station', nameKey: 'building.police_station.name', category: 'civic', size: 2,
    cost: { timber: 90, wealth: 30 }, buildTicks: 500, hp: 900, sightTiles: 6, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1,
  },
  // Decision 0069: sea trade brings Wealth; ships are built here. Its towers come with its levels (content HARBOR).
  {
    id: 'harbor', nameKey: 'building.harbor.name', category: 'economy', size: 3,
    cost: { timber: 160, wealth: 40 }, buildTicks: 900, hp: 1600, sightTiles: 10, terraceMilli: 150,
    needsEconomicRadius: true, perCity: 1, placement: { kind: 'coast' }, passiveIncome: { resource: 'wealth', perMin: 15 },
    trains: ['fishing_boat', 'transport_ship', 'archer_ship', 'bombard_ship'],
    attack: { damage: 7, attackTicks: 30, rangeTiles: 7, bonus: { building: 0, naval: 1200, siege: 500 } },
  },
  // Decision 0072: siege engines are built here, from the Classical age. Its levels (BUILDING_UPGRADES.siege_workshop) speed up the work.
  {
    id: 'siege_workshop', nameKey: 'building.siege_workshop.name', category: 'military', size: 3,
    cost: { timber: 180, metal: 80, wealth: 40 }, buildTicks: 900, hp: 1500, sightTiles: 6, terraceMilli: 150,
    needsEconomicRadius: true, perCity: 1, age: 'classical',
    trains: ['ram', 'catapult', 'trebuchet', 'siege_cannon', 'field_gun'],
  },
  // The Hall of Heroes (decision 0076): the capital's only, one per side.
  {
    id: 'hero_hall', nameKey: 'building.hero_hall.name', category: 'military', size: 3,
    cost: { timber: 160, food: 60, wealth: 40 }, buildTicks: 900, hp: 1500, sightTiles: 6, terraceMilli: 0,
    needsEconomicRadius: true, perCity: 1, capitalOnly: true, trains: ['hero'],
  },
  // The temple (decision 0084): one per city; its worshippers bring Faith. It wears its side's religion
  // (a church, a mosque, a monastery, a shrine) and grows grander with each level (BUILDING_UPGRADES.temple).
  {
    id: 'temple', nameKey: 'building.temple.name', category: 'civic', size: 3,
    cost: { timber: 120, wealth: 30 }, buildTicks: 700, hp: 1000, sightTiles: 5, terraceMilli: 100,
    needsEconomicRadius: true, perCity: 1, workers: { max: 4, resource: 'faith', ratePerMin: 15 }, workersInside: true, trains: ['clergy', 'missionary'],
  },
  // The Explorers' Guild (decision 0086): one per city, from the Age of Discovery. It sends expeditions (expeditions.ts).
  {
    id: 'explorers_guild', nameKey: 'building.explorers_guild.name', category: 'civic', size: 3,
    cost: { timber: 220, metal: 80, wealth: 120 }, buildTicks: 900, hp: 1200, sightTiles: 7, terraceMilli: 300,
    needsEconomicRadius: true, perCity: 1, age: 'discovery',
  },
  // The Great Work (decision 0092): wins a match by Culture when it has stood long enough (VICTORY.greatWorkHoldTicks).
  // Which of its nation's three it is, is chosen when it is placed (great-works.ts).
  {
    id: 'great_work', nameKey: 'building.great_work.name', category: 'civic', size: 5,
    cost: { timber: 400, metal: 300, wealth: 400, culture: 1500, faith: 300 }, buildTicks: 10800, hp: 7500, sightTiles: 10, terraceMilli: 0,
    needsEconomicRadius: true, perCity: 1, onePerSide: true, victory: 'culture', age: 'discovery',
  },
];

export interface EconomyConfig {
  readonly startingStock: Readonly<Record<ResourceId, number>>;
  /** Commerce limit: the cap on each resource's gathering rate per side, per minute. */
  readonly commerceLimitPerMin: Readonly<Record<ResourceId, number>>;
  readonly startingPopCap: number;
  /** Absolute population cap per side (keeps a 4-side match near 500 units). */
  readonly maxPopCap: number;
  readonly startingCityLimit: number;
  /**
   * What every city beyond the side's own capital brings (decision 0081):
   * income per minute by itself, more of it with each age, and room under the
   * commerce limits for that and for what its people make.
   */
  readonly province: {
    readonly incomePerMin: Readonly<Record<ResourceId, number>>;
    /** Added to the income for each age after the first, per mille. */
    readonly perAgeMilli: number;
    readonly commercePerMin: Readonly<Record<ResourceId, number>>;
  };
  readonly farmsPerCity: number;
  /** City centres may not stand closer than this to another city centre (tiles, centre to centre). */
  readonly minCityDistance: number;
  /**
   * A new city may also stand on unclaimed land, its centre at most this many
   * tiles past the border reach of one of the side's finished cities (decision 0070).
   */
  readonly foundingReach: number;
  /** Founding a city clears the forest within this many tiles of its centre (decision 0070). */
  readonly cityClearing: number;
  /** Production queue length per building. */
  readonly queueLength: number;
  /** Idle citizens look for work after this many ticks (smart citizens). */
  readonly smartIdleTicks: number;
  /** How far an idle citizen looks for work, in tiles. */
  readonly smartSearchTiles: number;
  /** At most this many citizens add construction progress to one building. */
  readonly maxBuilders: number;
  /** Hit points restored per builder per tick when repairing. */
  readonly repairPerTick: number;
  /** Units each side starts with, by unit id, next to its capital. */
  readonly startingUnits: Readonly<Record<string, number>>;
}

export const ECONOMY: EconomyConfig = {
  startingStock: { food: 200, timber: 250, metal: 50, knowledge: 0, wealth: 100, culture: 0, faith: 0 },
  commerceLimitPerMin: { food: 400, timber: 350, metal: 250, knowledge: 200, wealth: 200, culture: 150, faith: 120 },
  startingPopCap: 40,
  // 160 for the temple's four worshippers (decision 0084), and 15 with the Age of Discovery (decision 0086).
  maxPopCap: 175,
  startingCityLimit: 2,
  province: {
    incomePerMin: { food: 30, timber: 30, metal: 15, knowledge: 10, wealth: 25, culture: 10, faith: 5 },
    perAgeMilli: 250,
    commercePerMin: { food: 80, timber: 70, metal: 50, knowledge: 40, wealth: 60, culture: 30, faith: 20 },
  },
  farmsPerCity: 6,
  minCityDistance: 12,
  foundingReach: 6,
  cityClearing: 5,
  queueLength: 5,
  smartIdleTicks: 60,
  smartSearchTiles: 14,
  maxBuilders: 6,
  repairPerTick: 2,
  startingUnits: { citizen: 6, scout: 1 },
};
