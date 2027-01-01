import type { EntityKind } from './units.js';

/**
 * Nations. Names are data and may change. Nations differ by how many soldiers
 * one production yields, per unit and age (1, 2 or 3), and by their powers and
 * special unit (decision 0083).
 * Each nation also carries its flag as a few drawing layers, so the menu
 * and the renderer draw the same flag from the same data.
 */

/**
 * One layer of a flag, on a 90 x 60 canvas (3:2). Layers are drawn in order.
 * Stripes split the whole flag into equal bands; rects, discs and stars use
 * canvas units. A crescent is a disc followed by a smaller disc in the field colour.
 */
export type FlagLayer =
  | { readonly kind: 'field'; readonly color: string }
  | { readonly kind: 'hstripes'; readonly colors: readonly string[] }
  | { readonly kind: 'vstripes'; readonly colors: readonly string[] }
  | { readonly kind: 'rect'; readonly color: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  | { readonly kind: 'disc'; readonly color: string; readonly cx: number; readonly cy: number; readonly r: number }
  /** Five-pointed star; `turn` rotates it in turns (0 = one point up). */
  | { readonly kind: 'star'; readonly color: string; readonly cx: number; readonly cy: number; readonly r: number; readonly turn: number };

/**
 * What a nation is good at (decision 0083), each a share per mille:
 * - trade: Markets and Harbors bring in more, and the limit on Wealth rises by as much;
 * - shipCost: ships cost less;
 * - assimilation: a city it takes settles in sooner, and is restless for less long;
 * - cavalryTime: riders take less time to train;
 * - loot: razing an enemy building pays this share of its price;
 * - attrition: its units lose less on foreign land;
 * - culture: artists at its Culture Centers make more Culture;
 * - heroAura: its hero's aura reaches further;
 * - works: city works cost less, and each level is open an age earlier;
 * - buildingHp: its buildings have more hit points;
 * - population: its population limit is higher, the highest limit too;
 * - research: research costs less;
 * - warCalm: war and enemy soldiers near its cities cost them less calm;
 * - fishing: its fishing boats bring in more;
 * - borders: its borders reach further from every city and fort;
 * - winter: enemy units on its land lose more to attrition.
 */
export const NATION_POWER_KINDS = [
  'trade', 'shipCost', 'assimilation', 'cavalryTime', 'loot', 'attrition',
  'culture', 'heroAura', 'works', 'buildingHp', 'population', 'research', 'warCalm', 'fishing', 'borders', 'winter',
] as const;
export type NationPowerKind = (typeof NATION_POWER_KINDS)[number];

export interface NationPower {
  readonly kind: NationPowerKind;
  readonly milli: number;
}

/** A unit only this nation fields (decision 0083): from its age on it stands in for a common kind, at the same price. */
export interface SpecialUnit {
  /** Its own id, for its name (`unit.<id>`), picture and model. */
  readonly id: string;
  readonly nameKey: string;
  /** The unit kind whose place it takes. */
  readonly replaces: string;
  readonly age: string;
  /** The name it takes in the Age of Discovery (decision 0086): texts `form.<last>.name` and `.desc`. */
  readonly last: string;
  /** Where it differs from that kind. */
  readonly stats: Partial<Pick<EntityKind, 'hp' | 'attack' | 'attackTicks' | 'rangeMilli' | 'speedMilli' | 'sightTiles' | 'bonus' | 'closeBonusMilli'>>;
}

export const FLAG_WIDTH = 90;
export const FLAG_HEIGHT = 60;

export interface NationKind {
  readonly id: string;
  readonly nameKey: string;
  /** Soldiers per production, per unit id, one entry per age (missing = 1). */
  readonly batch: Readonly<Record<string, readonly number[]>>;
  /** How long an AI of this nation waits before it offers trade, per mille of the difficulty's time: below 1000 its merchants are eager, above it they take their time (decision 0074). */
  readonly tradePaceMilli: number;
  /** The great power first, then the lesser. Missing while a nation's powers are not made yet. */
  readonly powers?: readonly NationPower[];
  readonly special?: SpecialUnit;
  /** Its faith for the whole match (decision 0084): the look and the names of its temple and clergy. */
  readonly religion: ReligionId;
  readonly flag: readonly FlagLayer[];
}

/**
 * Religions (decision 0084). The rules are the same for all; each has its own
 * places of worship, growing with the temple's level, and its own names.
 * Index order is stable: the renderer keys the temple's looks by id.
 */
export const RELIGIONS = ['western', 'orthodox', 'islam', 'tibetan', 'buddhism', 'shinto'] as const;
export type ReligionId = (typeof RELIGIONS)[number];

/**
 * Order is the nation index used in state, and the menu order. Changing it
 * changes the content fingerprint, so older saves and replays are refused.
 */
export const NATIONS: readonly NationKind[] = [
  {
    id: 'england', nameKey: 'nation.england.name', tradePaceMilli: 800, religion: 'western',
    // Merchants: a Market in every city pays, with or without a coast.
    powers: [{ kind: 'trade', milli: 200 }, { kind: 'shipCost', milli: 200 }],
    special: {
      id: 'longbowman', nameKey: 'unit.longbowman.name', replaces: 'archer', age: 'medieval', last: 'ranger',
      stats: { rangeMilli: 7000, sightTiles: 9 },
    },
    // Foot and missile troops: infantry and ranged come in larger batches.
    batch: {
      spearman: [1, 2, 2, 2, 2],
      archer: [1, 1, 2, 3, 3],
      light_cavalry: [1, 1, 1, 2, 2],
      swordsman: [1, 2, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2, 2],
      musketeer: [1, 1, 1, 3, 3],
    },
    flag: [
      { kind: 'field', color: '#ffffff' },
      { kind: 'rect', color: '#ce1124', x: 39, y: 0, w: 12, h: 60 },
      { kind: 'rect', color: '#ce1124', x: 0, y: 24, w: 90, h: 12 },
    ],
  },
  {
    id: 'turkiye', nameKey: 'nation.turkiye.name', tradePaceMilli: 750, religion: 'islam',
    // Conquest and order.
    powers: [{ kind: 'assimilation', milli: 600 }, { kind: 'cavalryTime', milli: 300 }],
    special: {
      id: 'janissary', nameKey: 'unit.janissary.name', replaces: 'musketeer', age: 'gunpowder', last: 'serdengecti',
      stats: { hp: 165, attack: 20, closeBonusMilli: 600 },
    },
    // Horse peoples: cavalry and archers come in larger batches early.
    batch: {
      spearman: [1, 1, 2, 2, 2],
      archer: [1, 2, 2, 2, 2],
      light_cavalry: [1, 2, 2, 3, 3],
      swordsman: [1, 1, 1, 2, 2],
      heavy_cavalry: [1, 1, 2, 2, 2],
      musketeer: [1, 1, 1, 2, 2],
    },
    flag: [
      { kind: 'field', color: '#e30a17' },
      { kind: 'disc', color: '#ffffff', cx: 33, cy: 30, r: 15 },
      { kind: 'disc', color: '#e30a17', cx: 36.75, cy: 30, r: 12 },
      { kind: 'star', color: '#ffffff', cx: 53, cy: 30, r: 7.5, turn: -0.25 },
    ],
  },
  {
    id: 'france', nameKey: 'nation.france.name', tradePaceMilli: 1000, religion: 'western',
    // Splendour and chivalry.
    powers: [{ kind: 'culture', milli: 400 }, { kind: 'heroAura', milli: 429 }],
    special: {
      id: 'gendarme', nameKey: 'unit.gendarme.name', replaces: 'heavy_cavalry', age: 'medieval', last: 'horse_guard',
      stats: { hp: 320, attack: 18, bonus: { infantry: 1300, ranged: 1500, civilian: 1500, building: 500, siege: 1800 } },
    },
    // Knights: heavy cavalry and swordsmen come in larger batches.
    batch: {
      spearman: [1, 1, 2, 2, 2],
      archer: [1, 1, 1, 2, 2],
      light_cavalry: [1, 1, 2, 2, 2],
      swordsman: [1, 2, 2, 2, 2],
      heavy_cavalry: [1, 2, 2, 3, 3],
      musketeer: [1, 1, 1, 2, 2],
    },
    flag: [{ kind: 'vstripes', colors: ['#0055a4', '#ffffff', '#ef4135'] }],
  },
  {
    id: 'germany', nameKey: 'nation.germany.name', tradePaceMilli: 1150, religion: 'western',
    // Builders and burghers.
    powers: [{ kind: 'works', milli: 300 }, { kind: 'buildingHp', milli: 250 }],
    special: {
      id: 'landsknecht', nameKey: 'unit.landsknecht.name', replaces: 'swordsman', age: 'gunpowder', last: 'potsdam_giant',
      stats: { hp: 190, attack: 15, bonus: { infantry: 1400, cavalry: 1500, building: 1600, siege: 1500 } },
    },
    // Heavy foot: spearmen and swordsmen come in the largest batches.
    batch: {
      spearman: [1, 2, 2, 3, 3],
      archer: [1, 1, 1, 2, 2],
      light_cavalry: [1, 1, 1, 2, 2],
      swordsman: [1, 2, 2, 3, 3],
      heavy_cavalry: [1, 1, 2, 2, 2],
      musketeer: [1, 1, 1, 2, 2],
    },
    flag: [{ kind: 'hstripes', colors: ['#000000', '#dd0000', '#ffce00'] }],
  },
  {
    id: 'mongolia', nameKey: 'nation.mongolia.name', tradePaceMilli: 700, religion: 'tibetan',
    // Raiders. The horse archer wins by distance: spears no longer stop it, heavy cavalry and guns do.
    powers: [{ kind: 'loot', milli: 600 }, { kind: 'attrition', milli: 500 }],
    special: {
      id: 'horse_archer', nameKey: 'unit.horse_archer.name', replaces: 'light_cavalry', age: 'classical', last: 'dzungar_rider',
      stats: { hp: 145, attack: 10, attackTicks: 24, rangeMilli: 4500, bonus: { infantry: 1300, ranged: 1500, civilian: 1500, building: 800, siege: 1500 } },
    },
    // Steppe riders: light cavalry comes in the largest batches of all (the only 3 in the Medieval Age), archers early.
    batch: {
      spearman: [1, 1, 1, 2, 2],
      archer: [1, 2, 2, 2, 2],
      light_cavalry: [1, 2, 3, 3, 3],
      swordsman: [1, 1, 1, 2, 2],
      heavy_cavalry: [1, 1, 2, 2, 2],
      musketeer: [1, 1, 1, 2, 2],
    },
    // Red-blue-red with a simplified gold emblem in the hoist stripe: flame, sun, crescent, bars, disc and pillars.
    flag: [
      { kind: 'vstripes', colors: ['#c4272f', '#015197', '#c4272f'] },
      { kind: 'star', color: '#f9cf02', cx: 15, cy: 8, r: 3.5, turn: 0 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 19.5, r: 5 },
      { kind: 'disc', color: '#c4272f', cx: 15, cy: 17.6, r: 4.6 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 15, r: 3.2 },
      { kind: 'rect', color: '#f9cf02', x: 9, y: 27, w: 12, h: 2.2 },
      { kind: 'disc', color: '#f9cf02', cx: 15, cy: 37, r: 4.6 },
      { kind: 'rect', color: '#f9cf02', x: 9, y: 44.8, w: 12, h: 2.2 },
      { kind: 'rect', color: '#f9cf02', x: 5, y: 27, w: 2.2, h: 23 },
      { kind: 'rect', color: '#f9cf02', x: 22.8, y: 27, w: 2.2, h: 23 },
    ],
  },
  {
    id: 'china', nameKey: 'nation.china.name', tradePaceMilli: 900, religion: 'buddhism',
    // Many hands and learned officials. The repeating crossbow trades reach for a hail of bolts.
    powers: [{ kind: 'population', milli: 150 }, { kind: 'research', milli: 200 }],
    special: {
      id: 'repeating_crossbow', nameKey: 'unit.repeating_crossbow.name', replaces: 'archer', age: 'classical', last: 'banner_archer',
      stats: { hp: 85, attack: 5, attackTicks: 15 },
    },
    // Massed ranks: spearmen and archers come in larger batches, musketeers in the largest late.
    batch: {
      spearman: [1, 2, 2, 2, 2],
      archer: [1, 2, 2, 2, 2],
      light_cavalry: [1, 1, 1, 2, 2],
      swordsman: [1, 1, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2, 2],
      musketeer: [1, 1, 2, 3, 3],
    },
    // One large star and four small ones, each small star pointing at the large one.
    flag: [
      { kind: 'field', color: '#ee1c25' },
      { kind: 'star', color: '#ffff00', cx: 15, cy: 15, r: 9, turn: 0 },
      { kind: 'star', color: '#ffff00', cx: 30, cy: 6, r: 3, turn: -0.336 },
      { kind: 'star', color: '#ffff00', cx: 36, cy: 12, r: 3, turn: -0.273 },
      { kind: 'star', color: '#ffff00', cx: 36, cy: 21, r: 3, turn: -0.206 },
      { kind: 'star', color: '#ffff00', cx: 30, cy: 27, r: 3, turn: -0.143 },
    ],
  },
  {
    id: 'japan', nameKey: 'nation.japan.name', tradePaceMilli: 1400, religion: 'shinto',
    // Discipline at home and the sea around it.
    powers: [{ kind: 'warCalm', milli: 600 }, { kind: 'fishing', milli: 300 }],
    special: {
      id: 'warrior_monk', nameKey: 'unit.warrior_monk.name', replaces: 'swordsman', age: 'medieval', last: 'hatamoto',
      stats: { hp: 175, attack: 14, attackTicks: 18, speedMilli: 2200, sightTiles: 8 },
    },
    // Archers and swordsmen come in larger batches.
    batch: {
      spearman: [1, 1, 2, 2, 2],
      archer: [1, 2, 2, 3, 3],
      light_cavalry: [1, 1, 1, 2, 2],
      swordsman: [1, 2, 2, 2, 2],
      heavy_cavalry: [1, 1, 1, 2, 2],
      musketeer: [1, 1, 2, 2, 2],
    },
    flag: [
      { kind: 'field', color: '#ffffff' },
      { kind: 'disc', color: '#bc002d', cx: 45, cy: 30, r: 18 },
    ],
  },
  {
    id: 'russia', nameKey: 'nation.russia.name', tradePaceMilli: 1250, religion: 'orthodox',
    // Vast land and its winter.
    powers: [{ kind: 'borders', milli: 250 }, { kind: 'winter', milli: 1000 }],
    special: {
      id: 'strelets', nameKey: 'unit.strelets.name', replaces: 'musketeer', age: 'gunpowder', last: 'preobrazhensky',
      stats: { hp: 155, attack: 18, rangeMilli: 7500, closeBonusMilli: 300 },
    },
    // Streltsy and Cossacks: musketeers come in the largest batches, light cavalry late.
    batch: {
      spearman: [1, 1, 2, 2, 2],
      archer: [1, 1, 1, 2, 2],
      light_cavalry: [1, 1, 2, 3, 3],
      swordsman: [1, 1, 1, 2, 2],
      heavy_cavalry: [1, 1, 2, 2, 2],
      musketeer: [1, 2, 2, 3, 3],
    },
    flag: [{ kind: 'hstripes', colors: ['#ffffff', '#0039a6', '#d52b1e'] }],
  },
];

/**
 * Cost and time trade-off of a batch, per mille of one unit's price and
 * time, by batch size (index 0 = 1 soldier). Larger batches are cheaper and
 * faster per soldier but cost more up front and take longer to arrive.
 */
export const BATCH = {
  costMilli: [1000, 1900, 2700],
  timeMilli: [1000, 1500, 1900],
} as const;

export function nationIndex(id: string): number {
  return NATIONS.findIndex((n) => n.id === id);
}

/** Corner points of a five-pointed star as [x, y] pairs, for SVG and canvas alike. */
export function starPoints(cx: number, cy: number, r: number, turn: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (turn + i / 10) * Math.PI * 2 - Math.PI / 2;
    const d = i % 2 === 0 ? r : r * 0.382;
    pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
  }
  return pts;
}
