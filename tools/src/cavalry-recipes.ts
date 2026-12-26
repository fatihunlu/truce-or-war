/**
 * Riders of every nation (decision 0085): Light Cavalry, Heavy Cavalry and the
 * Scout, 'unit:<kind>_<nation>@<level>:<part>'. They wear their nation's
 * helmets, tunics and shields (infantry-recipes.ts) in the metal of the level.
 * - Light Cavalry: a lance with a pennon, light armour, an open horse.
 * - Heavy Cavalry: crest, cape, shield and sword; its horse under a cloth in
 *   the side's colour from the first, then under armour, then under gilding.
 * - Scout: a cap and a short cape, a guidon, bedroll and bags on a bare horse.
 */
import { NATIONS } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { BLADE, BLACK, CREAM, GOLD, HAND, IRON, LEATHER, STEEL, TEAM, WHITE, WOOD, box, pair, taper, turned } from './hero-recipes.js';
import { BAY, bridle, horse, saddle, saddleCloth, type Coat, type Steed } from './horse-recipes.js';
import { EDGE, LOOKS, MAIL, METAL, armour, bracer, figure, halfCape, shield, shoulders, strap, topLevel, type Figure, type Nation } from './infantry-recipes.js';
import { BARE, tunic } from './worker-recipes.js';

export const GREY: Coat = { body: '#b9b6b0', mane: '#6d6a68', socks: '#77736f' };
const WHITE_HORSE: Coat = { body: '#e6dfd0', mane: '#c9bca2', socks: '#cfc5b2' };
const CHESTNUT: Coat = { body: '#a5562c', mane: '#c98a4a', socks: WHITE, blaze: true };
const BLACK_HORSE: Coat = { body: '#383236', mane: '#1a181b', socks: '#232024', blaze: true };
export const DUN: Coat = { body: '#b98f56', mane: '#3a2a1c', socks: '#4a3524' };
const BROWN: Coat = { body: '#5e4230', mane: '#241a14', socks: WHITE };

/** The nation's horses: the light rider's, the heavy rider's, the scout's. */
const STABLE: Readonly<Record<string, readonly [Coat, Coat, Coat]>> = {
  england: [BAY, GREY, CHESTNUT], turkiye: [GREY, WHITE_HORSE, BAY], france: [WHITE_HORSE, BLACK_HORSE, DUN], germany: [BROWN, BLACK_HORSE, BAY],
  mongolia: [DUN, BROWN, DUN], china: [CHESTNUT, BROWN, GREY], japan: [BROWN, BLACK_HORSE, CHESTNUT], russia: [BAY, BROWN, WHITE_HORSE],
};

/** A lance with the head of its metal and a swallow-tailed pennon in the side's colour. */
function lance(tier: number, badge: string): Part[] {
  const [x, y, z] = HAND;
  const h = 1.45 + tier * 0.06;
  const top = y - 0.35 + h;
  return [
    taper(0.07, 0.07, 0.035, 0.035, h, tier >= 3 ? '#8a6238' : WOOD, x, y - 0.35, z),
    box(0.05, 0.06, 0.05, EDGE[tier]!, x, top - 0.03, z),
    taper(0.035, 0.03, 0.095, 0.03, 0.07, tier < 2 ? METAL[1] : BLADE, x, top + 0.02, z), taper(0.095, 0.03, 0, 0.03, 0.19, tier < 2 ? METAL[1] : BLADE, x, top + 0.09, z),
    box(0.02, 0.17, 0.26, WHITE, x, top - 0.24, z - 0.15, TEAM),
    ...[0, 1].map((i) => taper(0.02, 0.085, 0.02, 0.01, 0.17, WHITE, x, top - 0.2 + i * 0.085, z - 0.28, { rx: -90, ...TEAM })),
    box(0.024, 0.045, 0.27, badge, x, top - 0.178, z - 0.15),
    ...(tier >= 3 ? [turned([[0.03, 0], [0.12, 0.07], [0.04, 0.13]], METAL[tier]!, [x, y + 0.05, z], { sides: 8 })] : []),
  ];
}

/** The scout's guidon: a long two-tailed flag. */
function guidon(badge: string): Part[] {
  const [x, y, z] = HAND;
  return [
    box(0.038, 1.45, 0.038, WOOD, x, y - 0.35, z), turned([[0.02, 0], [0.05, 0.05], [0, 0.12]], GOLD, [x, y + 1.1, z], { sides: 6 }),
    box(0.022, 0.3, 0.34, WHITE, x, y + 0.76, z - 0.19, TEAM), ...[0, 1].map((i) => taper(0.022, 0.15, 0.022, 0.02, 0.22, WHITE, x, y + 0.835 + i * 0.15, z - 0.36, { rx: -90, ...TEAM })),
    turned([[0.08, 0], [0.08, 0.032]], badge, [x + 0.016, y + 0.91, z - 0.19], { rz: 90, sides: 10 }),
  ];
}

/** The heavy horse's covering in the side's colour, down to its knees, with a border and the nation's badge on each flank. */
export const caparison = (border: string): Part[] => [
  taper(0.72, 1.18, 0.53, 1.06, 0.5, WHITE, 0, 0.38, -0.02, TEAM),
  taper(0.74, 1.2, 0.72, 1.185, 0.055, border, 0, 0.365, -0.02),
  ...pair((x) => [turned([[0.1, 0], [0.09, 0.03]], border, [x * 0.312, 0.58, -0.36], { rz: -x * 79, sides: 8 })]),
];
/** A cloth over the crest of the neck, in the side's colour. */
export const crinet = (border: string): Part[] => [taper(0.33, 0.46, 0.21, 0.29, 0.4, WHITE, 0, 0.7, 0.33, { rx: 34, ...TEAM }), taper(0.345, 0.475, 0.335, 0.465, 0.04, border, 0, 0.69, 0.325, { rx: 34 })];
/** Rows of plates over the neck, and one over the face. */
export const neckPlates = (metal: string, edge: string): Part[] => [0, 1, 2].map((i) => taper(0.35 - i * 0.045, 0.47 - i * 0.06, 0.3 - i * 0.045, 0.4 - i * 0.06, 0.115, i === 1 ? edge : metal, 0, 0.74 + i * 0.095, 0.37 + i * 0.064, { rx: 34 }));
export const facePlate = (metal: string, edge: string): Part[] => [taper(0.2, 0.05, 0.13, 0.04, 0.35, metal, 0, 1.2, 0.68, { rx: 112 }), box(0.04, 0.33, 0.03, edge, 0, 1.222, 0.695, { rx: 112 })];
export const chestPlate = (metal: string, edge: string): Part[] => [taper(0.6, 0.12, 0.44, 0.16, 0.34, metal, 0, 0.46, 0.53, { rx: -6 }), taper(0.62, 0.13, 0.61, 0.13, 0.045, edge, 0, 0.45, 0.533, { rx: -6 }), turned([[0.07, 0], [0.03, 0.05]], edge, [0, 0.66, 0.6], { rx: 90, sides: 8 })];
export const horsePlume = (): Part[] => [turned([[0.045, 0], [0.03, 0.05]], GOLD, [0, 1.2, 0.62], { sides: 6 }), taper(0.07, 0.06, 0.13, 0.11, 0.2, WHITE, 0, 1.24, 0.61, { rx: -16, ...TEAM }), taper(0.12, 0.1, 0.04, 0.04, 0.1, WHITE, 0, 1.42, 0.56, { rx: -40, ...TEAM })];

function lightTack(n: Nation, tier: number): Pick<Steed, 'tack' | 'bridle'> {
  const stud = EDGE[tier]!;
  return {
    tack: [...saddleCloth(n.trim, 0.6 + tier * 0.02), ...saddle(LEATHER, stud), ...(tier >= 3 ? chestPlate(tier === 4 ? STEEL : LEATHER, stud) : [])],
    bridle: [...bridle(LEATHER, stud), ...(tier >= 3 ? facePlate(METAL[tier]!, stud) : []), ...(tier === 4 ? horsePlume() : [])],
  };
}
function heavyTack(n: Nation, tier: number): Pick<Steed, 'tack' | 'bridle'> {
  const stud = EDGE[tier]!;
  const plates = tier >= 3;
  return {
    tack: [...caparison(tier === 4 ? GOLD : n.trim), ...saddle(LEATHER, stud), ...(plates ? chestPlate(STEEL, n.laced && tier < 4 ? n.trim : stud) : [])],
    bridle: [...bridle(LEATHER, stud), ...(plates ? neckPlates(STEEL, n.laced && tier < 4 ? n.trim : stud) : crinet(n.trim)), ...facePlate(plates ? STEEL : MAIL, stud), ...(tier === 4 ? horsePlume() : [])],
  };
}

interface Rider { readonly figure: Figure; readonly steed: Steed }
type Kind = 'light_cavalry' | 'heavy_cavalry' | 'scout';

const MAKE: Readonly<Record<Kind, (id: string, n: Nation, level: number) => Rider>> = {
  light_cavalry(id, n, level) {
    const tier = level + 1;
    return {
      figure: {
        ...n, ownHair: false, sleeves: tier < 3 ? n.sleeves : MAIL, head: [n.helms[tier]!], body: [tunic(n.trim, LEATHER, 0.13), armour(n, tier, false)],
        arms: shoulders(n, tier, false), right: lance(tier, n.trim),
      },
      steed: { coat: STABLE[id]![0], legs: n.legs, ...lightTack(n, tier) },
    };
  },
  heavy_cavalry(id, n, level) {
    const tier = level + 2;
    return {
      figure: {
        ...n, ownHair: false, sleeves: MAIL, head: [n.helms[tier]!, n.crest(tier)], body: [tunic(n.trim, LEATHER, 0.13), armour(n, tier, true)], arms: shoulders(n, tier, true),
        right: n.sword(tier + 1), ...(n === LOOKS['japan'] ? {} : { left: shield(n.shields[tier] === 'tall' ? 'round' : n.shields[tier]!, tier, n.trim, 0.86) }),
      },
      steed: { coat: STABLE[id]![1], legs: MAIL, boots: tier >= 3 ? STEEL : IRON, ...heavyTack(n, tier) },
    };
  },
  scout: (id, n) => ({
    figure: { ...n, ownHair: false, sleeves: n.sleeves ?? BARE[n.skin], head: [n.hats[1]], body: [tunic(n.trim, LEATHER, 0.13), [strap(LEATHER), ...halfCape(LEATHER, n.trim), box(0.13, 0.12, 0.08, LEATHER, 0.2, 0.14, 0.12)]], arms: (s) => bracer(s, LEATHER), right: guidon(n.trim) },
    steed: {
      coat: STABLE[id]![2], legs: n.legs, bridle: bridle(LEATHER, IRON),
      tack: [
        ...saddleCloth(n.trim, 0.5, 0.22), ...saddle(LEATHER, IRON),
        // Bedroll and bags behind the saddle.
        turned([[0.085, 0], [0.085, 0.5]], '#9a8560', [0.25, 0.95, -0.44], { rz: 90, sides: 8 }), ...pair((x) => [box(0.03, 0.18, 0.18, LEATHER, x * 0.13, 0.86, -0.44), taper(0.1, 0.22, 0.08, 0.2, 0.2, '#7a5634', x * 0.27, 0.64, -0.42), box(0.11, 0.07, 0.235, BLACK, x * 0.27, 0.79, -0.42)]),
        box(0.05, 0.03, 0.06, CREAM, 0.33, 0.72, -0.42),
      ],
    },
  }),
};

export const CAVALRY: readonly Recipe[] = NATIONS.flatMap(({ id }) => (Object.keys(MAKE) as Kind[]).flatMap((kind) => Array.from({ length: topLevel(kind, id) + 1 }, (_, level) => {
  const look = `${kind}_${id}@${level}`;
  const { figure: f, steed } = MAKE[kind](id, LOOKS[id]!, level);
  return [...figure(look, f, true), ...horse(look, steed)];
}).flat()));
