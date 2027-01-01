/**
 * Riders of every nation in the first four ages (decisions 0085, 0086): Light
 * Cavalry, Heavy Cavalry and the Scout. They wear their nation's helmets,
 * clothes and shields (infantry-recipes.ts, foot-recipes.ts) in the metal of
 * the age, and their levels add to man and horse alike.
 * - Light Cavalry: a lance with a pennon, light clothes, an open horse.
 * - Heavy Cavalry: armour and a cape from the first, its horse under a cloth in
 *   the side's colour; sword and shield, then a heavy lance.
 * - Scout: a cap and a short cape, a guidon, bedroll and bags on a bare horse.
 */
import { both, cape, chest, chestBand, forelock, gilding, guards, soldierLevels, type Gear, type Maker } from './army-gear.js';
import type { Part } from './asset-recipes.js';
import { clothes } from './foot-recipes.js';
import { BLADE, BLACK, BRONZE, CREAM, GOLD, HAND, LEATHER, STEEL, TEAM, WHITE, WOOD, box, pair, taper, turned } from './hero-recipes.js';
import { BAY, bridle, saddle, saddleCloth, type Coat } from './horse-recipes.js';
import { EDGE, LOOKS, MAIL, METAL, bracer, shield, type ShieldShape } from './infantry-recipes.js';

export const GREY: Coat = { body: '#b9b6b0', mane: '#6d6a68', socks: '#77736f' };
const WHITE_HORSE: Coat = { body: '#e6dfd0', mane: '#c9bca2', socks: '#cfc5b2' };
const CHESTNUT: Coat = { body: '#a5562c', mane: '#c98a4a', socks: WHITE, blaze: true };
const BLACK_HORSE: Coat = { body: '#383236', mane: '#1a181b', socks: '#232024', blaze: true };
export const DUN: Coat = { body: '#b98f56', mane: '#3a2a1c', socks: '#4a3524' };
const BROWN: Coat = { body: '#5e4230', mane: '#241a14', socks: WHITE };

/** The nation's horses: the light rider's, the heavy rider's, the scout's. */
export const STABLE: Readonly<Record<string, readonly [Coat, Coat, Coat]>> = {
  england: [BAY, GREY, CHESTNUT], turkiye: [GREY, WHITE_HORSE, BAY], france: [WHITE_HORSE, BLACK_HORSE, DUN], germany: [BROWN, BLACK_HORSE, BAY],
  mongolia: [DUN, BROWN, DUN], china: [CHESTNUT, BROWN, GREY], japan: [BROWN, BLACK_HORSE, CHESTNUT], russia: [BAY, BROWN, WHITE_HORSE],
};

/** A lance with a swallow-tailed pennon in the side's colour; the heavy one is thick, with a guard for the hand. */
function lance(age: number, badge: string, heavy = false): Part[] {
  const [x, y, z] = HAND;
  const h = (heavy ? 1.62 : 1.45) + age * 0.05;
  const top = y - 0.35 + h;
  const head = age < 2 ? BRONZE : BLADE;
  const w = heavy ? 0.1 : 0.07;
  return [
    taper(w, w, 0.036, 0.036, h, age >= 3 ? '#8a6238' : WOOD, x, y - 0.35, z), box(0.05, 0.06, 0.05, EDGE[age]!, x, top - 0.03, z),
    taper(0.035, 0.03, 0.095, 0.03, 0.07, head, x, top + 0.02, z), taper(0.095, 0.03, 0, 0.03, 0.19, head, x, top + 0.09, z),
    box(0.02, 0.17, 0.26, WHITE, x, top - 0.24, z - 0.15, TEAM), ...[0, 1].map((i) => taper(0.02, 0.085, 0.02, 0.01, 0.17, WHITE, x, top - 0.2 + i * 0.085, z - 0.28, { rx: -90, ...TEAM })), box(0.024, 0.045, 0.27, badge, x, top - 0.178, z - 0.15),
    ...(heavy ? [turned([[0.045, 0], [0.15, 0.1], [0.14, 0.13], [0.05, 0.15]], STEEL, [x, y + 0.04, z], { sides: 8 })] : []),
  ];
}

/** The scout's guidon: a long two-tailed flag. */
export function guidon(badge: string): Part[] {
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

/** The scout's bedroll and bags behind the saddle. */
export const baggage = (roll: string, bag: string, strap: string): Part[] => [
  turned([[0.085, 0], [0.085, 0.5]], roll, [0.25, 0.95, -0.44], { rz: 90, sides: 8 }), ...pair((x) => [box(0.03, 0.18, 0.18, LEATHER, x * 0.13, 0.86, -0.44), taper(0.1, 0.22, 0.08, 0.2, 0.2, bag, x * 0.27, 0.64, -0.42), box(0.11, 0.07, 0.235, strap, x * 0.27, 0.79, -0.42)]),
  box(0.05, 0.03, 0.06, CREAM, 0.33, 0.72, -0.42),
];

/** The makers by kind id, for the ages before the last. */
export const RIDERS: Readonly<Record<string, Maker>> = {
  light_cavalry(n, age, nation) {
    const [metal, edge] = [METAL[age]!, EDGE[age]!];
    return {
      figure: { ...clothes(n, age, true), head: [n.helms[age]!], right: lance(age, n.trim) },
      steed: { coat: STABLE[nation]![0], legs: n.legs, tack: [...saddleCloth(n.trim, 0.58 + age * 0.03), ...saddle(LEATHER, edge)], bridle: bridle(LEATHER, edge) },
      gear: soldierLevels('light_cavalry', age, [chest(n, age), both(guards(n, nation, age), { tack: chestBand(metal, edge) }), both(cape(n, age, true), { bridle: [...facePlate(metal, edge), ...forelock()] })]),
    };
  },
  heavy_cavalry(n, age, nation) {
    const edge = EDGE[age]!;
    const dress = clothes(n, age, true);
    const [plates, cloak] = [chest(n, age), cape(n, age, true).body!];
    // Katanas are swung without a shield, and the heavy lance takes its place later.
    const held: readonly [ShieldShape, number] | undefined = age === 2 && n !== LOOKS['japan'] ? [n.shields[2] === 'tall' ? 'round' : n.shields[2], 0.88] : undefined;
    const barding: Gear = { tack: chestPlate(STEEL, n.laced ? n.trim : edge), bridle: neckPlates(STEEL, n.laced ? n.trim : edge) };
    return {
      figure: {
        ...dress, sleeves: MAIL, legs: MAIL, head: [n.helms[age]!, n.crest(age)], body: [dress.body[0]!, [...plates.body!, ...cloak]], arms: (s) => [...plates.arms!(s), ...bracer(s, METAL[age]!)],
        right: age === 2 ? n.sword(3) : lance(age, n.trim, true), ...(held ? { left: shield(held[0], age, n.trim, held[1]) } : {}),
      },
      steed: { coat: STABLE[nation]![1], legs: MAIL, boots: age === 3 ? STEEL : MAIL, tack: [...caparison(n.trim), ...saddle(LEATHER, edge)], bridle: [...bridle(LEATHER, edge), ...crinet(n.trim), ...facePlate(MAIL, edge)] },
      gear: soldierLevels('heavy_cavalry', age, [barding, both(gilding(n, n.gild), { bridle: [...facePlate(STEEL, GOLD).map((p) => ({ ...p, p: [0, p.p![1] + 0.012, p.p![2] + 0.012] as const })), ...horsePlume()] })]),
    };
  },
  scout(n, age, nation) {
    const dress = clothes(n, age, true);
    return {
      figure: { ...dress, ownHair: n.ownHair === true && age === 0, head: [age === 3 ? n.gunHat : n.hats[age]!], body: [dress.body[0]!, [...dress.body[1]!, ...cape(n, age, true).body!, box(0.13, 0.12, 0.08, LEATHER, 0.2, 0.14, 0.12)]], right: guidon(n.trim) },
      steed: { coat: STABLE[nation]![2], legs: n.legs, bridle: bridle(LEATHER, EDGE[age]!), tack: [...saddleCloth(n.trim, 0.5, 0.22), ...saddle(LEATHER, EDGE[age]!), ...baggage('#9a8560', '#7a5634', BLACK)] },
      gear: [],
    };
  },
};
