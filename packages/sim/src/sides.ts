/**
 * Per-side gameplay state: resource stocks, limits and settings.
 *
 * Fields are declared in one table, like entity columns, so hashing and
 * snapshots cover new fields automatically. The table order is the hash
 * order: append only. Each field holds `width` values per side.
 */
import { ECONOMY, RESEARCH, RESOURCES, UNIT_KINDS, RESOURCE_COUNT, TECHS, type Cost } from '@truce-or-war/content';

/** Resource stocks are kept in milli units so per-tick income can be fractional. */
export const MILLI = 1000;
/** Entries per side in the relation table: players, the rebels and city-states (decision 0093). Territory marks sides in 16 bits too. */
export const RELATION_WIDTH = 16;
/** Missionaries a side can have away at once (decision 0084). */
export const MISSION_SLOTS = 8;

export const SIDE_FIELDS = {
  /** Stock per resource, milli units. */
  stock: { array: Int32Array, width: RESOURCE_COUNT },
  /** Commerce limit per resource, whole units per minute (research raises it). */
  commerce: { array: Int32Array, width: RESOURCE_COUNT },
  popCap: { array: Uint16Array, width: 1 },
  cityLimit: { array: Uint8Array, width: 1 },
  farmsPerCity: { array: Uint8Array, width: 1 },
  /** Smart citizens setting: idle citizens find work on their own (1 = on). */
  smartCitizens: { array: Uint8Array, width: 1 },
  /** Extra territory radius in tiles for all of a side's border sources (research). */
  borderBonus: { array: Uint8Array, width: 1 },
  /** Income remainder per resource (milli-units x ticks-per-minute), so no fraction is lost. */
  carry: { array: Int32Array, width: RESOURCE_COUNT },
  /** Soldier upgrades (decision 0050), per unit kind: levels done, ticks left on the one in progress, and the building working it out. */
  unitLevel: { array: Uint8Array, width: UNIT_KINDS.length },
  unitUpTimer: { array: Uint16Array, width: UNIT_KINDS.length },
  unitUpAt: { array: Int32Array, width: UNIT_KINDS.length },
  /** Seconds in a row the side has been starving (short of Food and of Food income). */
  hungrySeconds: { array: Uint16Array, width: 1 },
  /** Current age index. */
  age: { array: Uint8Array, width: 1 },
  /** 1 per completed tech, by tech index. */
  techs: { array: Uint8Array, width: TECHS.length },
  /** Techs in progress, one per slot (tech index + 1; 0 = free slot). Each runs at its own Library (decision 0044). */
  research: { array: Uint8Array, width: RESEARCH.slots },
  /** Ticks of progress per slot. */
  researchProgress: { array: Uint16Array, width: RESEARCH.slots },
  /** Handle of the Library doing each slot's research. */
  researchAt: { array: Int32Array, width: RESEARCH.slots },
  /** 1 while advancing to the next age. */
  advancing: { array: Uint8Array, width: 1 },
  /** Ticks of progress on the age advance. */
  ageProgress: { array: Uint16Array, width: 1 },
  /** Gathering rate bonus per resource, per mille (research). */
  gatherBonus: { array: Int16Array, width: RESOURCE_COUNT },
  /** Building hit point bonus, per mille (research). */
  buildingHp: { array: Int16Array, width: 1 },
  /** City stability bonus from research. */
  stabilityBonus: { array: Int16Array, width: 1 },
  /** Nation index (content NATIONS). */
  nation: { array: Uint8Array, width: 1 },
  /** Relation to each other side (RELATION_*), symmetric. */
  relation: { array: Uint8Array, width: RELATION_WIDTH },
  /** Relation score toward each other side, -100..100, symmetric. */
  relationScore: { array: Int16Array, width: RELATION_WIDTH },
  /** 1 while a trade pact holds with that side, symmetric. */
  tradePact: { array: Uint8Array, width: RELATION_WIDTH },
  /** Ticks before this side may make that side another offer. */
  dipCooldown: { array: Uint16Array, width: RELATION_WIDTH },
  /** Ticks before the pair may change state again (war, peace, alliance), symmetric. */
  stateCooldown: { array: Uint16Array, width: RELATION_WIDTH },
  /** Offer this side has waiting for that side (content PROPOSALS index + 1; 0 = none) and ticks until it lapses. */
  proposal: { array: Uint8Array, width: RELATION_WIDTH },
  proposalTimer: { array: Uint16Array, width: RELATION_WIDTH },
  /** The last answer that side gave this side's offer: reason index + 1, the offer (PROPOSALS index), and a counter that changes with each answer. */
  answerReason: { array: Uint8Array, width: RELATION_WIDTH },
  answerKind: { array: Uint8Array, width: RELATION_WIDTH },
  answerSeq: { array: Uint16Array, width: RELATION_WIDTH },
  /** Income per mille: the side's difficulty advantage (1000 = none). */
  incomeMilli: { array: Uint16Array, width: 1 },
  /** Resources gathered over the match per resource, milli units (score). */
  earned: { array: Int32Array, width: RESOURCE_COUNT },
  /** Price of enemy units and buildings this side destroyed, whole units (score). */
  killValue: { array: Int32Array, width: 1 },
  /** Victory reason index (content VICTORY_REASONS) once this side has won; 0 before. */
  victory: { array: Uint8Array, width: 1 },
  /** Sea trade (decision 0069): levels done, ticks left on the one in progress, and the Harbor working it out. */
  seaTrade: { array: Uint8Array, width: 1 },
  seaTradeTimer: { array: Uint16Array, width: 1 },
  seaTradeAt: { array: Int32Array, width: 1 },
  /** Resources carried off from razed buildings over the match, whole units (decision 0083). */
  loot: { array: Int32Array, width: 1 },
  /** Missionaries away gathering intelligence (decision 0084), one per slot: the target side + 1 (0 = free), the tick they come back, and their chance to, per mille. */
  mission: { array: Uint8Array, width: MISSION_SLOTS },
  missionBack: { array: Int32Array, width: MISSION_SLOTS },
  missionOdds: { array: Uint16Array, width: MISSION_SLOTS },
  /** The last report on each other side: the tick it came back + 1 (0 = none), its soldiers, their strength (the sum of their prices) and its age. */
  intelAt: { array: Int32Array, width: RELATION_WIDTH },
  intelSoldiers: { array: Uint16Array, width: RELATION_WIDTH },
  intelStrength: { array: Int32Array, width: RELATION_WIDTH },
  intelAge: { array: Uint8Array, width: RELATION_WIDTH },
  /** News for the side's HUD, each with a counter that changes with every event: the last side whose missionary it caught (+1), the last side that caught its own (+1), and soldiers it won over and lost to missionaries. */
  caughtFrom: { array: Uint8Array, width: 1 },
  caughtSeq: { array: Uint16Array, width: 1 },
  lostTo: { array: Uint8Array, width: 1 },
  lostSeq: { array: Uint16Array, width: 1 },
  wonOver: { array: Uint16Array, width: 1 },
  wonAway: { array: Uint16Array, width: 1 },
  /** The last expedition that ended (decision 0086): a counter, its goal, trip, whether it was lost (1), and the tile of its Guild (y * width + x). */
  partySeq: { array: Uint16Array, width: 1 },
  partyGoal: { array: Uint8Array, width: 1 },
  partyTrip: { array: Uint8Array, width: 1 },
  partyLost: { array: Uint8Array, width: 1 },
  partyTile: { array: Int32Array, width: 1 },
  /** City-states (decision 0093), on their own rows: which one (content CITY_STATES index + 1; 0 = no city-state), its city's handle, the side that held it a second ago, and ticks of calm since its last guard and its last building. */
  cityState: { array: Uint8Array, width: 1 },
  stateCity: { array: Int32Array, width: 1 },
  stateHolder: { array: Uint8Array, width: 1 },
  guardTimer: { array: Uint16Array, width: 1 },
  rebuildTimer: { array: Uint16Array, width: 1 },
  /** Ticks since soldiers of each side at war with the city-state were last near it. */
  calm: { array: Uint16Array, width: RELATION_WIDTH },
  /** Ticks until the side may send that city-state another gift, on the giver's row. */
  giftWait: { array: Uint16Array, width: RELATION_WIDTH },
  /** Powers of city-states on the rows of the players: progress toward the next hired soldier, how many came, and the hit points its buildings gain, per mille. */
  hireTimer: { array: Uint16Array, width: 1 },
  hired: { array: Uint16Array, width: 1 },
  stateWalls: { array: Int16Array, width: 1 },
} as const;

/** Relation states. */
export const RELATION_NEUTRAL = 0;
export const RELATION_WAR = 1;
export const RELATION_ALLIANCE = 2;

/** True when sides `a` and `b` are at war (never for a side with itself). */
export function atWar(sides: Sides, a: number, b: number): boolean {
  return a !== b && sides.relation[a * RELATION_WIDTH + b] === RELATION_WAR;
}

export function setRelation(sides: Sides, a: number, b: number, state: number): void {
  sides.relation[a * RELATION_WIDTH + b] = state;
  sides.relation[b * RELATION_WIDTH + a] = state;
}

export type SideFieldName = keyof typeof SIDE_FIELDS;
export type Sides = { [K in SideFieldName]: InstanceType<(typeof SIDE_FIELDS)[K]['array']> };
export const SIDE_FIELD_NAMES = Object.keys(SIDE_FIELDS) as SideFieldName[];

/** Nation value of a side that has none: a city-state fields the common soldiers and has no nation's powers. */
export const NO_NATION = 255;

export function createSides(players: number): Sides {
  const s = {} as Record<SideFieldName, Int32Array | Int16Array | Uint16Array | Uint8Array>;
  for (const name of SIDE_FIELD_NAMES) s[name] = new SIDE_FIELDS[name].array(players * SIDE_FIELDS[name].width);
  const sides = s as Sides;
  for (let p = 0; p < players; p++) {
    RESOURCES.forEach((r, i) => {
      sides.stock[p * RESOURCE_COUNT + i] = ECONOMY.startingStock[r] * MILLI;
      sides.commerce[p * RESOURCE_COUNT + i] = ECONOMY.commerceLimitPerMin[r];
    });
    sides.popCap[p] = ECONOMY.startingPopCap;
    sides.cityLimit[p] = ECONOMY.startingCityLimit;
    sides.farmsPerCity[p] = ECONOMY.farmsPerCity;
    sides.smartCitizens[p] = 1;
    sides.incomeMilli[p] = 1000;
  }
  return sides;
}

/** Whole units of a resource (floor). */
export function stockOf(sides: Sides, player: number, resource: number): number {
  return Math.floor(sides.stock[player * RESOURCE_COUNT + resource]! / MILLI);
}

/**
 * Terraced price: each existing item of the same type adds `terraceMilli`
 * per mille of the base price. Result is whole units per resource.
 */
export function terracedCost(base: Cost, existing: number, terraceMilli: number): number[] {
  return RESOURCES.map((r) => {
    const b = base[r] ?? 0;
    return b + Math.floor((b * terraceMilli * existing) / 1000);
  });
}

export function canAfford(sides: Sides, player: number, price: readonly number[]): boolean {
  for (let i = 0; i < RESOURCE_COUNT; i++) if (sides.stock[player * RESOURCE_COUNT + i]! < price[i]! * MILLI) return false;
  return true;
}

/** Deducts a price; returns false (and changes nothing) when it cannot be afforded. */
export function pay(sides: Sides, player: number, price: readonly number[]): boolean {
  if (!canAfford(sides, player, price)) return false;
  for (let i = 0; i < RESOURCE_COUNT; i++) sides.stock[player * RESOURCE_COUNT + i] = sides.stock[player * RESOURCE_COUNT + i]! - price[i]! * MILLI;
  return true;
}

export function refund(sides: Sides, player: number, price: readonly number[]): void {
  for (let i = 0; i < RESOURCE_COUNT; i++) sides.stock[player * RESOURCE_COUNT + i] = sides.stock[player * RESOURCE_COUNT + i]! + price[i]! * MILLI;
}

/** Adds milli units of one resource, saturating at the int32 range. */
export function addStockMilli(sides: Sides, player: number, resource: number, milli: number): void {
  const i = player * RESOURCE_COUNT + resource;
  sides.stock[i] = Math.min(0x7fffffff, sides.stock[i]! + milli);
}
