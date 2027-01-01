/**
 * City-states (decision 0093): real cities of history, each a side of its
 * own that no one plays. They are neutral, never attack anyone, grow with the
 * clock, and can be befriended with gifts or stormed. All values are our own.
 */

import { NATIONS, type FlagLayer, type ReligionId } from './nations.js';

/**
 * What a city-state gives whoever holds it, one power each. A friend has a
 * share of it (CITY_STATE.friendShareMilli).
 * - mercenaries: soldiers join its holder, one after every `amount` ticks;
 * - income: `amount` of a resource per minute, and as much on its commerce limit;
 * - arsenal: ships and siege engines cost `amount` per mille less;
 * - quarantine: soldiers on their side's own land, out of battle, heal `amount` per mille of their full strength each second;
 * - freePort: every commerce limit rises by `amount`;
 * - walls: buildings have `amount` per mille more hit points.
 */
export type CityStatePower =
  | { readonly kind: 'mercenaries' | 'arsenal' | 'quarantine' | 'freePort' | 'walls'; readonly amount: number }
  | { readonly kind: 'income'; readonly resource: 'wealth' | 'knowledge' | 'metal'; readonly amount: number };

export interface CityStateKind {
  readonly id: string;
  readonly nameKey: string;
  /** A line of its history. */
  readonly descKey: string;
  /** What its power does, with {{amount}}. */
  readonly powerKey: string;
  readonly power: CityStatePower;
  /** Its colour on the map, sRGB hex: unlike those of the sides, and of the other city-states. */
  readonly color: number;
  /** The faith its temple is built for; none for the cities of the ancient world, which build no temple. */
  readonly religion?: ReligionId;
  /** The flag over it while it is free: our own, in its colours. */
  readonly flag: readonly FlagLayer[];
}

const city = (id: string, color: number, power: CityStatePower, flag: readonly FlagLayer[], religion?: ReligionId): CityStateKind => ({
  id, nameKey: `cityState.${id}.name`, descKey: `cityState.${id}.desc`, powerKey: `cityState.${id}.power`, power, color, flag, ...(religion ? { religion } : {}),
});
const field = (color: string): FlagLayer => ({ kind: 'field', color });
const disc = (color: string, cx: number, cy: number, r: number): FlagLayer => ({ kind: 'disc', color, cx, cy, r });
const bar = (color: string, x: number, y: number, w: number, h: number): FlagLayer => ({ kind: 'rect', color, x, y, w, h });

/** Order is the index used in state. Append only. */
export const CITY_STATES: readonly CityStateKind[] = [
  city('carthage', 0xb8336a, { kind: 'mercenaries', amount: 1500 }, [field('#8a2550'), disc('#f2ebdb', 45, 19, 8), bar('#f2ebdb', 31, 29, 28, 4), bar('#f2ebdb', 43, 32, 4, 18)]),
  city('palmyra', 0xd9a066, { kind: 'income', resource: 'wealth', amount: 90 }, [{ kind: 'hstripes', colors: ['#d9a066', '#f4e6c8', '#d9a066'] }, disc('#a8492f', 45, 30, 8)]),
  city('venice', 0x8c1c2b, { kind: 'arsenal', amount: 300 }, [field('#8c1c2b'), bar('#e0b040', 0, 0, 90, 6), bar('#e0b040', 0, 54, 90, 6), bar('#e0b040', 0, 0, 6, 60), bar('#e0b040', 84, 0, 6, 60), { kind: 'star', color: '#e0b040', cx: 45, cy: 31, r: 15, turn: 0 }], 'western'),
  city('ragusa', 0xf2f0e6, { kind: 'quarantine', amount: 10 }, [field('#f7f4ea'), bar('#2f5fa3', 0, 24, 90, 4), bar('#b3302b', 0, 32, 90, 4)], 'western'),
  city('samarkand', 0x1fa39a, { kind: 'income', resource: 'knowledge', amount: 60 }, [field('#1f8a84'), ...([[45, 20], [33, 39], [57, 39]] as const).flatMap(([x, y]) => [disc('#f2ebdb', x, y, 9), disc('#1f8a84', x, y, 5)])], 'islam'),
  city('malacca', 0x3f8f4f, { kind: 'freePort', amount: 80 }, [field('#3f8f4f'), bar('#f2c230', 0, 0, 30, 60), disc('#3f8f4f', 15, 30, 8)], 'islam'),
  city('kilwa', 0xe07b39, { kind: 'income', resource: 'metal', amount: 70 }, [field('#e07b39'), bar('#f7f2e6', 0, 22, 90, 16), disc('#3d7fb5', 45, 30, 5)], 'islam'),
  city('kano', 0x6b4a2b, { kind: 'walls', amount: 300 }, [{ kind: 'vstripes', colors: ['#6b4a2b', '#27356e', '#6b4a2b'] }, disc('#ecc491', 45, 30, 9)], 'islam'),
];

/**
 * Who a side is to the renderer: a nation (its index in NATIONS) or, after them, a city-state (its index in
 * CITY_STATES). Soldiers, temple and flag follow it; the city itself looks the same whoever holds it.
 */
export const cityStatePeople = (kind: number): number => NATIONS.length + kind;
/** The city-state a people is, or undefined for a nation or nobody. */
export const peopleCityState = (people: number): CityStateKind | undefined => CITY_STATES[people - NATIONS.length];
/** The id its people's models carry: 'england', 'venice'. */
export const peopleId = (people: number): string | undefined => (NATIONS[people] ?? peopleCityState(people))?.id;

export const CITY_STATE = {
  /** The choices on the menu: city-states per player. */
  perPlayer: [0, 1, 2],
  defaultPerPlayer: 1,
  /** The tick each age begins for a city-state: the minutes at which players enter them on average (6, 10.5, 16 and 23). */
  ageTicks: [0, 7200, 12600, 19200, 27600],
  /** Guards and towers by age, and the soldiers its guards are, in equal parts. */
  guards: [10, 16, 24, 32, 38],
  towers: [1, 2, 4, 4, 5],
  guardKinds: [['spearman', 'archer'], ['spearman', 'archer'], ['swordsman', 'archer', 'spearman'], ['swordsman', 'archer', 'spearman'], ['swordsman', 'archer', 'spearman']],
  /** What it builds besides, in this order, each from its age on. Those of the first age stand from the start. */
  buildings: [
    { id: 'market', age: 0 },
    { id: 'farm', age: 0 },
    { id: 'farm', age: 0 },
    { id: 'barracks', age: 1 },
    { id: 'library', age: 1 },
    { id: 'farm', age: 1 },
    { id: 'temple', age: 2 },
    { id: 'culture_center', age: 2 },
    { id: 'university', age: 3 },
    { id: 'stable', age: 3 },
  ],
  /** A lost guard is replaced after this many ticks of calm; a tower or another building is begun after so many, one at a time. */
  guardTicks: 300,
  rebuildTicks: 900,
  /** Hit points its buildings regain each second in calm, per mille. */
  repairMilli: 8,
  /** Its guards go out against enemies this close to its centre (tiles) and stand around it at other times. */
  defenceTiles: 18,
  postTiles: 8,
  /** A guard this far out turns back. */
  returnTiles: 22,
  /** Guards sent out: this many, and so many for each enemy; the rest stay with the city. */
  sallyBase: 4,
  sallyPerEnemy: 2,
  /** War with a side ends after this many ticks without one of its soldiers near the city. */
  calmTicks: 3600,
  /** Freed again by a revolt, it has this share of its guards at once, per mille. */
  freedGuardsMilli: 500,
  /** A gift: its price in Wealth by the city-state's age, how much it raises the giver's standing (0-100), and the wait before the next. */
  giftWealth: [80, 110, 140, 170, 200],
  giftStanding: 20,
  giftTicks: 200,
  /** Standing from which a side is a friend, and the ticks in which one point fades: three gifts make a friend, with time to spare between them. */
  friendAt: 50,
  fadeTicks: 400,
  /** Standing after an attack. */
  warStanding: -60,
  /** A friend's share of the city's power, per mille. */
  friendShareMilli: 334,
  /** The soldiers mercenaries come as, one after another, from the second age and before it. */
  hired: ['swordsman', 'archer', 'light_cavalry'],
  hiredFirstAge: ['spearman', 'archer'],
} as const;

/** Where city-states may stand (sim map/city-state-sites.ts). Distances in tiles; walking distances count woods and hills as slower. */
export const CITY_STATE_SITES = {
  /** Places are tried this far apart, this far from the edge of the map, and this far from a start and from each other. */
  step: 3,
  edgeTiles: 14,
  startTiles: 44,
  apartTiles: 36,
  /** Ground within `roomTiles`: at least so much of it land, and so much of that open before trees and hills are cleared, per mille. */
  roomTiles: 9,
  landMilli: 650,
  openMilli: 150,
  /** The middle that must be land, and the circle that is cleared of trees and hills. */
  solidTiles: 5,
  clearTiles: 8,
  /** No mine site this close to the centre. */
  mineTiles: 5,
  /** The first near each player: walks from `walkMin`, in steps, up to `walkMax`; each within the tolerance of the common one, every other player so much further away. */
  walkMin: 44,
  walkMax: 110,
  walkStep: 3,
  ownToleranceMilli: 120,
  othersFurtherMilli: 150,
  /** Between two neighbours: their two walks differ by no more than this; the pairs' walks lie within `pairToleranceMilli` of a common one, up to `pairWalkMax`. */
  betweenToleranceMilli: 100,
  pairToleranceMilli: 120,
  pairWalkMax: 170,
  /** Maps tried before the second city-states stand near each player instead, and before the rules above are loosened. */
  attempts: 16,
} as const;

/** What a friend gets of a power's amount. */
export function friendShare(amount: number): number {
  return Math.floor((amount * CITY_STATE.friendShareMilli) / 1000);
}

export function cityStateIndex(id: string): number {
  return CITY_STATES.findIndex((c) => c.id === id);
}
