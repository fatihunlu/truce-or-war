/**
 * What the infantry of every nation is made of (decisions 0085, 0086): helmets,
 * hats, shields, armour and weapons by nation, and the figure that wears them.
 * army-recipes.ts dresses the kinds in them, an age at a time.
 *
 * What a soldier shows, from the outside in:
 * - its kind by silhouette: tall spear and broad shield, bow and quiver, crest
 *   and sword, wide hat and long gun;
 * - its side by the tunic, the shield's face and the crest, always the side's colour;
 * - its nation by the shapes of helmet, shield and weapon, and the trim;
 * - its age by the clothes and the metal: hides, bronze, iron, steel;
 * - its bought levels by what is added to all that (army-gear.ts).
 *
 * Figures are built in layers ('<part>', '<part>+', '<part>++': the limb and
 * the dress over it), so whatever two soldiers share is kept once in the file.
 */
import type { Part, Recipe } from './asset-recipes.js';
import {
  BLACK, BLADE, BRONZE, CREAM, DARK_FUR, FUR, GOLD, HAND, IRON, LEATHER, RED, S, STEEL, TEAM, WHITE, WOOD,
  beard, blade, bowl, box, broadsword, feather, hilt, katana, neckGuard, nose, pair, plume, points, sabre, spired, taper, turned, wings,
} from './hero-recipes.js';
import { base } from './soldier-recipes.js';
import {
  ARMS, BARE, BEARDED, BODY, FACE, band, browBand, brimmed, collar, coneHat, fallingCap, furBrim, hood, locks, mop, moustache, softCap, topknot, tunic, wound, type Skin,
} from './worker-recipes.js';

type Dress = readonly Part[];
type Side = -1 | 1;

const LEFT_HAND = [-HAND[0], HAND[1], HAND[2]] as const;
const STRAW = '#cdb27a';
const FELT = '#7c6a52';
const DARK_BRONZE = '#8a6a34';
export const MAIL = '#7d848c';
/** What the metalwork of the first four ages is made of, and its edging: hides, bronze, mail, steel. */
export const METAL = [LEATHER, BRONZE, MAIL, STEEL] as const;
export const EDGE = [WOOD, DARK_BRONZE, BRONZE, '#8b939b'] as const;

/* ------------------------------------------------------------------- pieces */

/**
 * Something laid over a helmet of height `h` along its curve, `from` to `to` degrees (0 is the crown, 90 the
 * nape), or `across` from ear to ear: a rib, a comb, a brush of hair.
 */
export function over(h: number, from: number, to: number, w: number, tall: number, color: string, more: { across?: boolean; team?: true } = {}): Part[] {
  const { across = false, ...paint } = more;
  const n = Math.max(2, Math.round((to - from) / 28));
  const step = ((to - from) * Math.PI) / 180 / n;
  const at = (i: number): [number, number] => [Math.sin((from * Math.PI) / 180 + i * step) * 0.33, Math.cos((from * Math.PI) / 180 + i * step) * h];
  return Array.from({ length: n }, (_, i) => {
    const [a, b] = [at(i), at(i + 1)];
    const [mid, up] = [(a[0] + b[0]) / 2, 0.68 + (a[1] + b[1]) / 2];
    const lean = (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02;
    // The outer edge of a tall brush is longer than its root, so its pieces meet.
    const spread = len + tall * step;
    return across ? taper(len, w, spread, w, tall, color, mid, up, -0.01, { rz: -lean, ...paint }) : taper(w, len, w, spread, tall, color, 0, up, -0.01 - mid, { rx: -lean, ...paint });
  });
}
/** A brush of hair along the crown from brow to nape, in the side's colour, in a metal holder. */
export const crest = (h: number, holder: string, tall = 0.15): Part[] => [...over(h, -52, 92, 0.05, 0.035, holder), ...over(h, -50, 96, 0.085, tall, WHITE, TEAM)];
/** A tuft of dyed horsehair falling from the top of a pointed helmet, in the side's colour. */
export const tuft = (y: number, holder: string): Part[] => [
  turned([[0.05, 0], [0.05, 0.05]], holder, [0, y, -0.01], { sides: 6 }),
  turned([[0.17, 0], [0.13, 0.12], [0.03, 0.2]], WHITE, [0, y - 0.12, -0.01], { sides: 8, ...TEAM }),
];
/** A pointed open helm drawn low over the brow, with mail to the shoulders. */
export const bascinet = (rim: string): Part[] => [turned([[0.335, 0], [0.335, 0.12], [0.24, 0.27], [0.03, 0.4]], STEEL, [0, 0.66, -0.02]), turned([[0.35, 0], [0.35, 0.05]], rim, [0, 0.655, -0.02]), ...neckGuard(MAIL), box(0.42, 0.1, 0.05, MAIL, 0, 0.42, 0.22)];
const horns = (): Part[] => pair((x) => [taper(0.1, 0.1, 0.07, 0.07, 0.16, CREAM, x * 0.31, 0.78, -0.02, { rz: -x * 62 }), taper(0.07, 0.07, 0.01, 0.01, 0.2, CREAM, x * 0.44, 0.84, -0.02, { rz: -x * 8 })]);
/** Strips of metal over the bowl, meeting at the crown. */
const ribs = (color: string, h = 0.3): Part[] => [...over(h, -78, 78, 0.05, 0.022, color), ...over(h, -78, 78, 0.05, 0.022, color, { across: true })];
/** The peak of a Japanese helmet, and its neck guard of laced plates spreading over the shoulders. */
const peak = (color: string): Part => taper(0.42, 0.18, 0.32, 0.14, 0.035, color, 0, 0.67, 0.34, { rx: 12 });
export const laced = (plate: string, lace: string): Part[] => [0, 1, 2].flatMap((i) => [
  taper(0.72 + i * 0.07, 0.05, 0.66 + i * 0.07, 0.05, 0.085, i % 2 === 0 ? plate : lace, 0, 0.62 - i * 0.08, -0.3 - i * 0.035, { rx: 16 }),
  ...pair((x) => [box(0.05, 0.085, 0.32, i % 2 === 0 ? plate : lace, x * (0.34 + i * 0.035), 0.62 - i * 0.08, -0.13, { rz: x * 18 })]),
]);
/** A lacquered war hat, a wide low cone with a gold badge. */
const warHat = (color: string, rim: string): Part[] => [...coneHat(color, 0.5, 0.24, rim), turned([[0.07, 0], [0.07, 0.02]], GOLD, [0, 0.815, 0.27], { sides: 8, rx: 24 })];
export const topTassel = (y: number, color: string): Part => turned([[0.03, 0], [0.13, 0.05], [0.09, 0.13], [0.02, 0.19]], color, [0, y, -0.01], { sides: 8 });

/** Mail or scales over the tunic, a panel of the side's colour front and back. */
export const tabard = (hem: string): Part[] => [
  ...[0.18, -0.238].map((z) => box(0.24, 0.2, 0.02, WHITE, 0, 0.225, z, TEAM)),
  box(0.26, 0.03, 0.025, hem, 0, 0.215, 0.181),
];
export const strap = (color: string): Part => box(0.07, 0.36, 0.41, color, 0, 0.17, -0.03, { rz: 38 });
/** Shoulders wide in one piece, seen from above. */
export const mantle = (color: string): Part => taper(0.56, 0.44, 0.38, 0.3, 0.1, color, 0, 0.36, -0.03);
/** A short cape in the side's colour. */
export const halfCape = (clasp: string, hem: string): Part[] => [
  taper(0.6, 0.045, 0.42, 0.045, 0.3, WHITE, 0, 0.13, -0.33, { rx: 11, ...TEAM }),
  taper(0.61, 0.05, 0.59, 0.05, 0.035, hem, 0, 0.125, -0.332, { rx: 11 }),
  ...pair((x) => [turned([[0.05, 0], [0.04, 0.03]], clasp, [x * 0.17, 0.4, 0.12], { rx: 60, sides: 6 })]),
];
/** A sleeve in the side's colour with a cuff. */
export const coatSleeve = (side: Side, cuff: string): Part[] => [
  box(0.17, 0.19, 0.19, WHITE, side * 0.17, 0.27, -0.005, { rz: side * 45, ...TEAM }),
  box(0.18, 0.16, 0.2, WHITE, side * 0.25, 0.2, 0, { rz: side * 45, ...TEAM }),
  box(0.2, 0.05, 0.22, cuff, side * 0.31, 0.135, 0, { rz: side * 45 }),
];
export const bracer = (side: Side, color: string): Part[] => [box(0.15, 0.1, 0.17, color, side * 0.3, 0.14, 0.01, { rz: side * 45 })];

/* ------------------------------------------------------------------ nations */

export type ShieldShape = 'round' | 'oval' | 'kite' | 'heater' | 'tall';
export interface Nation {
  readonly skin: Skin;
  readonly bearded?: boolean;
  /** Trim of the tunic, the badge on the shield, and the cloth of sleeves and legs. */
  readonly trim: string;
  readonly sleeves: string;
  readonly legs: string;
  /** Laced plates rather than a breastplate, and square ones on the shoulders. */
  readonly laced: boolean;
  readonly square?: boolean;
  /** By age, the first four. In the first, China and Japan show their own hair. */
  readonly helms: readonly [Dress, Dress, Dress, Dress];
  readonly hats: readonly [Dress, Dress, Dress, Dress];
  /** What gilding adds to the helmet and the hat of the fourth age. */
  readonly gild: Dress;
  readonly gildHat: Dress;
  /** The Swordsman's crest over the helmet of an age. */
  readonly crest: (age: number) => Part[];
  readonly shields: readonly [ShieldShape, ShieldShape, ShieldShape];
  /** What stands beside the point of a halberd. */
  readonly spearhead: 'wings' | 'hook' | 'axe' | 'cross' | 'leaf';
  readonly sword: (tier: number) => Part[];
  readonly bow: readonly [reach: number, spread: number, color: string];
  /** The Musketeer's hat, and what his first level puts on it. */
  readonly gunHat: Dress;
  readonly gunPlume: Dress;
  readonly ownHair?: boolean;
}

const AUBURN = '#8f4622';
const FLAXEN = '#d0a050';
const BROWN = '#6b4526';
export const straight = (tier: number): Part[] => (tier < 2 ? [...hilt(0.18, EDGE[tier]), ...blade([HAND[0], 0.19, HAND[2]], 0.5, 1, 0, 0.09)] : broadsword(0.5 + tier * 0.06));
/** A slim straight sword with a tassel at the pommel. */
const slim = (tier: number): Part[] => [...hilt(0.13, EDGE[tier]), box(0.03, 0.13, 0.03, RED, HAND[0], -0.16, HAND[2] + 0.02), ...blade([HAND[0], 0.19, HAND[2]], 0.52 + tier * 0.05, 1, 0, 0.06)];
export const bareHead = (color: string): Part[] => [mop(color), ...browBand(WHITE, TEAM), locks(color)];

/** Gold round a helmet's rim, and round the crown of a wide hat. */
const RIM: Part = turned([[0.355, 0], [0.355, 0.07]], GOLD, [0, 0.668, -0.01]);
const HATBAND: Part = turned([[0.318, 0], [0.31, 0.06]], GOLD, [0, 0.74, -0.01]);

export const LOOKS: Readonly<Record<string, Nation>> = {
  england: {
    skin: 'fair', trim: CREAM, sleeves: '#d8cdb4', legs: '#5d6b3c', laced: false,
    helms: [
      [...bowl(LEATHER, FUR, 0.22), locks(AUBURN), ...moustache(AUBURN)],
      [...bowl(BRONZE, DARK_BRONZE, 0.26), ...over(0.26, -76, 84, 0.05, 0.05, GOLD), locks(AUBURN), ...moustache(AUBURN)],
      [...bowl(MAIL, BRONZE, 0.32), nose(BRONZE), ...ribs(BRONZE, 0.32), ...neckGuard(MAIL)],
      bascinet(IRON),
    ],
    gild: [turned([[0.362, 0], [0.36, 0.075]], GOLD, [0, 0.652, -0.02]), ...points([0, 60, 120, 180, 240, 300], 0.13, 0, 0.21, 0.755)],
    hats: [bareHead(AUBURN), [...fallingCap('#5d6b3c'), band()], [...hood('#5d6b3c'), band(0.36, 0.69, 0.05)], [...bowl(STEEL, IRON, 0.24), locks(AUBURN)]],
    gildHat: [RIM, feather(0.26, 0.76, -0.04, 0.34, CREAM, -14, -28)],
    crest: (t) => crest([0, 0.29, 0.34, 0.4][t]!, EDGE[t]!),
    shields: ['round', 'round', 'kite'], spearhead: 'hook', sword: straight, bow: [0.78, 46, '#b98444'],
    gunHat: [...brimmed('#3a3430', 0.5, 0.22), band(0.31, 0.74, 0.06), locks(AUBURN)],
    gunPlume: [HATBAND, ...sidePlume(CREAM)],
  },
  turkiye: {
    skin: 'fair', trim: '#e0b040', sleeves: '#d8cdb4', legs: '#3a4a78', laced: true,
    helms: [
      [turned([[0.33, 0], [0.31, 0.16], [0.22, 0.3], [0.08, 0.36]], CREAM, [0, 0.68, -0.01]), turned([[0.35, 0], [0.35, 0.06]], LEATHER, [0, 0.67, -0.01]), ...moustache(DARK_FUR)],
      [...spired(BRONZE, LEATHER, 0.42), ...moustache(DARK_FUR), locks(DARK_FUR)],
      [...spired(MAIL, BRONZE, 0.48), ...neckGuard(MAIL), ...moustache(DARK_FUR)],
      [...spired(STEEL, GOLD, 0.54), turned([[0.34, 0], [0.4, 0.05], [0.4, 0.11], [0.33, 0.16]], CREAM, [0, 0.66, -0.01], { sides: 12 }), ...neckGuard(MAIL), ...moustache(DARK_FUR)],
    ],
    gild: [box(0.11, 0.15, 0.05, GOLD, 0, 0.69, 0.39), nose(GOLD), turned([[0.35, 0], [0.4, 0.045]], GOLD, [0, 0.645, -0.01], { sides: 12 }), turned([[0.165, 0], [0.12, 0.07], [0.04, 0.14], [0.014, 0.27]], GOLD, [0, 0.985, -0.01]), feather(0, 0.82, 0.395, 0.36, CREAM, 0, -6)],
    hats: [bareHead(DARK_FUR), [...wound(CREAM, '#a03a2c', 0.36), ...moustache(DARK_FUR)], [turned([[0.33, 0], [0.31, 0.18], [0.24, 0.32], [0.1, 0.4]], '#a03a2c', [0, 0.69, -0.01]), band(), ...moustache(DARK_FUR)], [...spired(STEEL, BRONZE, 0.36), ...moustache(DARK_FUR), locks(DARK_FUR)]],
    gildHat: [RIM, box(0.08, 0.1, 0.04, GOLD, 0, 0.7, 0.345), feather(0, 0.78, 0.33, 0.32, CREAM)],
    crest: (t) => tuft(0.98 + t * 0.05, GOLD),
    shields: ['round', 'round', 'round'], spearhead: 'leaf', sword: (t) => (t < 2 ? straight(t) : sabre()), bow: [0.6, 54, '#8a4a2c'],
    gunHat: [...wound(CREAM, '#a03a2c', 0.42), ...moustache(BLACK)],
    gunPlume: [feather(0, 0.8, 0.38, 0.3, GOLD)],
  },
  france: {
    skin: 'fair', trim: '#e7bf3f', sleeves: CREAM, legs: '#3a4a78', laced: false,
    helms: [
      [...bowl(LEATHER, BRONZE, 0.2), locks(FLAXEN), ...moustache(FLAXEN)],
      [...bowl(BRONZE, GOLD, 0.26), ...pair((x) => [box(0.05, 0.16, 0.12, BRONZE, x * 0.31, 0.5, 0.06)]), ...over(0.26, -46, 88, 0.07, 0.11, CREAM), locks(FLAXEN)],
      [...bowl(MAIL, BRONZE, 0.28), ...wings(CREAM, 0.28, 26), ...neckGuard(MAIL), ...moustache(FLAXEN)],
      [...bascinet(GOLD), box(0.05, 0.1, 0.04, GOLD, 0, 0.76, 0.3)],
    ],
    gild: [turned([[0.362, 0], [0.36, 0.075]], GOLD, [0, 0.652, -0.02]), ...points([-40, 0, 40, 140, 180, 220], 0.06, 0.16, 0.22, 0.76)],
    hats: [bareHead(FLAXEN), [...hood('#a5813f'), band(0.36, 0.69, 0.05)], [turned([[0.32, 0], [0.46, 0.07], [0.44, 0.13], [0.15, 0.17]], '#3a4a78', [0.04, 0.69, -0.03], { sides: 12, rz: -11 }), band(), locks(FLAXEN)], [...bowl(STEEL, BRONZE, 0.26), locks(BROWN)]],
    gildHat: [RIM, ...over(0.26, -76, 84, 0.05, 0.035, GOLD), feather(0.26, 0.76, -0.04, 0.34, CREAM, -14, -28)],
    crest: (t) => (t >= 3 ? plumeOf(1.02, GOLD) : crest(0.3, GOLD)),
    shields: ['oval', 'oval', 'round'], spearhead: 'wings', sword: straight, bow: [0.72, 46, '#8a5a34'],
    gunHat: [...brimmed('#34406e', 0.5, 0.2), band(0.31, 0.74, 0.06), locks(BROWN), ...moustache(BROWN)],
    gunPlume: [HATBAND, ...sidePlume(CREAM), ...sidePlume('#e7bf3f', -1)],
  },
  germany: {
    skin: 'fair', bearded: true, trim: '#2f2f35', sleeves: '#9a958c', legs: '#4a4f5c', laced: false,
    helms: [
      [furBrim(FUR, 0.17), softCap(FELT, 0.22)],
      [...bowl(BRONZE, DARK_BRONZE, 0.26), ...horns(), locks('#a8632f')],
      [...bowl(MAIL, GOLD, 0.3), ...ribs(GOLD), ...pair((x) => [box(0.05, 0.2, 0.14, MAIL, x * 0.32, 0.47, 0.06)]), ...neckGuard(MAIL)],
      [turned([[0.33, 0], [0.34, 0.06], [0.34, 0.4], [0.3, 0.44]], STEEL, [0, 0.42, 0]), box(0.5, 0.045, 0.05, BLACK, 0, 0.62, 0.31), box(0.06, 0.4, 0.04, IRON, 0, 0.44, 0.33), box(0.46, 0.05, 0.04, IRON, 0, 0.7, 0.32)],
    ],
    gild: [turned([[0.35, 0], [0.35, 0.06]], GOLD, [0, 0.78, 0]), box(0.065, 0.42, 0.05, GOLD, 0, 0.44, 0.33), ...wings(GOLD, 0.4, 14)],
    hats: [bareHead('#a8632f'), [furBrim(FUR, 0.14), softCap('#5d6b3c', 0.2)], [...hood('#8f3a2c'), band(0.36, 0.69, 0.05)], [...bowl(STEEL, IRON, 0.24), ...ribs(IRON, 0.24)]],
    gildHat: [RIM, feather(0.26, 0.76, -0.04, 0.34, CREAM, -14, -28), feather(0.29, 0.76, -0.08, 0.27, '#e7bf3f', -26, -34)],
    crest: (t) => (t >= 3 ? plumeOf(0.9, GOLD) : crest(0.32, BLACK)),
    shields: ['round', 'round', 'kite'], spearhead: 'axe', sword: straight, bow: [0.7, 46, '#9a6a3c'],
    // A tall-combed iron hat with its brim drawn to points before and behind.
    gunHat: [turned([[0.33, 0], [0.31, 0.12], [0.2, 0.22], [0.05, 0.26]], IRON, [0, 0.7, -0.01]), ...morionBrim(IRON), ...over(0.3, -80, 80, 0.05, 0.12, IRON), band(0.34, 0.72, 0.05)],
    gunPlume: [...over(0.31, -80, 80, 0.06, 0.13, GOLD), ...sidePlume(CREAM)],
  },
  mongolia: {
    skin: 'tan', trim: '#d98a2b', sleeves: '#7c6a52', legs: LEATHER, laced: true, square: true,
    helms: [
      [furBrim(FUR, 0.17), softCap(FELT, 0.22), ...pair((x) => [taper(0.06, 0.16, 0.08, 0.24, 0.26, FUR, x * 0.34, 0.44, -0.02)]), ...moustache(BLACK)],
      [...spired(BRONZE, LEATHER, 0.36), furBrim(FUR, 0.12), ...moustache(BLACK)],
      [...spired(MAIL, BRONZE, 0.42), furBrim(DARK_FUR, 0.11), ...neckGuard(LEATHER, 0.06), ...moustache(BLACK)],
      [...spired(STEEL, BRONZE, 0.46), ...neckGuard(MAIL, 0.08), topTassel(1.06, BLACK), ...moustache(BLACK)],
    ],
    gild: [furBrim(CREAM, 0.12), turned([[0.31, 0], [0.29, 0.05]], GOLD, [0, 0.78, -0.01]), topTassel(1.1, CREAM), turned([[0.05, 0], [0.02, 0.1]], GOLD, [0, 1.27, -0.01], { sides: 6 })],
    hats: [bareHead(BLACK), [furBrim(DARK_FUR, 0.13), softCap('#a03a2c', 0.22), ...moustache(BLACK)], [furBrim(FUR, 0.15), turned([[0.33, 0], [0.22, 0.15], [0.03, 0.32]], '#2f5f86', [0, 0.78, -0.01]), ...moustache(BLACK)], [...spired(STEEL, BRONZE, 0.36), furBrim(FUR, 0.1), ...moustache(BLACK)]],
    gildHat: [turned([[0.3, 0], [0.28, 0.05]], GOLD, [0, 0.77, -0.01]), topTassel(1, RED)],
    crest: (t) => tuft(0.96 + t * 0.04, GOLD),
    shields: ['round', 'round', 'round'], spearhead: 'hook', sword: (t) => (t < 2 ? straight(t) : sabre()), bow: [0.58, 56, '#8a4a2c'],
    gunHat: [furBrim('#9a5a2f', 0.18), turned([[0.34, 0], [0.22, 0.14], [0.04, 0.24]], '#2f5f86', [0, 0.82, -0.01]), ...moustache(BLACK)],
    gunPlume: [turned([[0.345, 0], [0.31, 0.05]], GOLD, [0, 0.82, -0.01]), turned([[0.06, 0], [0.02, 0.1]], GOLD, [0, 1.03, -0.01], { sides: 6 }), feather(0.2, 0.86, 0.2, 0.34, CREAM, -14, -10)],
  },
  china: {
    skin: 'tan', ownHair: true, trim: '#b3302b', sleeves: '#4a4f5c', legs: '#3f4350', laced: true, square: true,
    helms: [
      [...topknot(RED), ...browBand('#7c2f2a')],
      [...bowl(BRONZE, DARK_BRONZE, 0.28), ...neckGuard(LEATHER), topTassel(0.93, RED)],
      [...spired(MAIL, BRONZE, 0.32), ...neckGuard(MAIL, 0.08), topTassel(0.97, RED)],
      [...spired(STEEL, GOLD, 0.36), ...neckGuard(RED, 0.14), box(0.16, 0.14, 0.04, GOLD, 0, 0.73, 0.32), topTassel(1, RED)],
    ],
    gild: [RIM, ...over(0.37, -70, 60, 0.05, 0.03, GOLD), ...wings(GOLD, 0.26, 44)],
    hats: [[...topknot('#c79a3a'), ...browBand(WHITE, TEAM)], [box(0.6, 0.11, 0.54, '#3f4350', 0, 0.68, -0.01), taper(0.48, 0.44, 0.34, 0.34, 0.14, '#3f4350', 0, 0.78, -0.03), band(0.385, 0.69, 0.04)], [...coneHat(STRAW, 0.44, 0.24, FELT)], [...coneHat(IRON, 0.42, 0.24, BRONZE), topTassel(0.92, RED)]],
    gildHat: [turned([[0.43, 0], [0.42, 0.04]], GOLD, [0, 0.668, 0], { sides: 12 })],
    crest: (t) => pair((x) => [box(0.03, 0.05, 0.03, GOLD, x * 0.12, 0.92 + t * 0.01, -0.06), feather(x * 0.12, 0.95 + t * 0.01, -0.06, 0.42, WHITE, -x * 20, -24)].map((p, i) => (i === 1 ? { ...p, ...TEAM } : p))),
    shields: ['tall', 'tall', 'tall'], spearhead: 'hook', sword: slim, bow: [0.62, 52, '#7a3a26'],
    gunHat: [...coneHat(IRON, 0.46, 0.26, BLACK), topTassel(0.94, RED), beard(BLACK, 0.1)],
    gunPlume: [turned([[0.475, 0], [0.465, 0.04]], GOLD, [0, 0.667, 0], { sides: 12 }), turned([[0.3, 0], [0.14, 0.09], [0.05, 0.15]], GOLD, [0, 0.83, 0], { sides: 12 }), ...neckGuard(RED, 0.1)],
  },
  japan: {
    skin: 'tan', ownHair: true, trim: CREAM, sleeves: '#33406b', legs: '#33406b', laced: true, square: true,
    helms: [
      [...topknot(CREAM), ...browBand(CREAM)],
      [...bowl(IRON, BRONZE, 0.27), peak(BRONZE), ...neckGuard(LEATHER, 0.04)],
      [...bowl('#33333a', BRONZE, 0.28), ...ribs(BRONZE), peak('#33333a'), ...laced('#33333a', CREAM)],
      [...warHat('#33333a', STEEL), ...laced(STEEL, '#33406b')],
    ],
    gild: [turned([[0.52, 0], [0.51, 0.04]], GOLD, [0, 0.668, 0], { sides: 12 }), ...pair((x) => [taper(0.1, 0.03, 0.02, 0.02, 0.4, GOLD, x * 0.06, 0.8, 0.3, { rz: -x * 38 })]), turned([[0.09, 0], [0.09, 0.03]], GOLD, [0, 0.8, 0.3], { rx: 90, sides: 10 })],
    hats: [[...topknot(CREAM), ...browBand(WHITE, TEAM)], [taper(0.46, 0.42, 0.28, 0.32, 0.2, BLACK, 0, 0.76, -0.02), taper(0.28, 0.32, 0.1, 0.2, 0.14, BLACK, 0, 0.94, -0.08, { rx: -35 }), band(0.36, 0.7, 0.06)], [...coneHat(STRAW, 0.48, 0.22, FELT)], warHat('#33333a', IRON)],
    gildHat: [turned([[0.52, 0], [0.51, 0.04]], GOLD, [0, 0.668, 0], { sides: 12 }), ...laced('#33333a', CREAM)],
    crest: (t) => [...pair((x) => [taper(0.08, 0.03, 0.02, 0.02, 0.3, GOLD, x * 0.05, 0.76 + t * 0.01, 0.33, { rz: -x * 30 })]), ...crest(0.31, BLACK, 0.1)],
    shields: ['tall', 'tall', 'tall'], spearhead: 'cross', sword: () => katana(), bow: [0.9, 44, '#7a2f26'],
    gunHat: warHat('#33333a', '#7c2f2a'),
    gunPlume: [turned([[0.52, 0], [0.51, 0.04]], GOLD, [0, 0.668, 0], { sides: 12 }), ...laced('#33333a', GOLD)],
  },
  russia: {
    skin: 'fair', trim: '#b23a2c', sleeves: '#d8cdb4', legs: '#6e4e33', laced: true,
    helms: [
      [furBrim(DARK_FUR, 0.15), softCap('#8c8a86', 0.24), beard('#a86a34', 0.16)],
      [...spired(BRONZE, DARK_BRONZE, 0.42), nose(DARK_BRONZE), locks('#a86a34'), beard('#a86a34', 0.18)],
      [...spired(MAIL, BRONZE, 0.52), ...neckGuard(MAIL), beard('#a86a34', 0.2)],
      [...spired(STEEL, IRON, 0.58), nose(GOLD), ...neckGuard(STEEL), beard('#8a5a2c', 0.2)],
    ],
    gild: [RIM, turned([[0.25, 0], [0.12, 0.13], [0.04, 0.22], [0.014, 0.34]], GOLD, [0, 0.925, -0.01]), taper(0.02, 0.2, 0.02, 0.02, 0.16, RED, 0, 1.18, -0.11, { rx: -10 })],
    hats: [[mop('#b98a4a'), ...browBand(WHITE, TEAM), locks('#b98a4a'), beard('#b98a4a', 0.14)], [turned([[0.34, 0], [0.31, 0.12], [0.18, 0.28], [0.06, 0.36]], '#8c8a86', [0, 0.69, -0.01]), band(), beard('#a86a34', 0.14)], [furBrim(DARK_FUR, 0.14), softCap('#a03a2c', 0.24), beard('#a86a34', 0.16)], [...spired(STEEL, IRON, 0.4), locks('#a86a34'), beard('#a86a34', 0.16)]],
    gildHat: [RIM, turned([[0.24, 0], [0.1, 0.12], [0.014, 0.25]], GOLD, [0, 0.86, -0.01]), furBrim(DARK_FUR, 0.1)],
    crest: (t) => tuft(0.98 + t * 0.05, GOLD),
    shields: ['round', 'kite', 'kite'], spearhead: 'leaf', sword: straight, bow: [0.64, 50, '#7a4a2c'],
    gunHat: [furBrim(DARK_FUR, 0.16), softCap('#7c2f2a', 0.26), beard('#5a3a22', 0.18)],
    gunPlume: [feather(0, 0.8, 0.33, 0.26, GOLD)],
  },
};

/** A plume in the side's colour arching back from a gilt socket. */
export function plumeOf(y: number, holder: string): Part[] {
  return [turned([[0.05, 0], [0.04, 0.07]], holder, [0, y - 0.03, -0.01], { sides: 6 }), ...plume(WHITE, y).map((p) => ({ ...p, ...TEAM }))];
}
/** An ostrich plume lying along one side of a hat. */
export function sidePlume(color: string, side: Side = 1): Part[] {
  return [taper(0.1, 0.14, 0.13, 0.12, 0.24, color, side * 0.27, 0.77, 0.08, { rx: -62, rz: -side * 12 }), taper(0.12, 0.12, 0.04, 0.05, 0.24, color, side * 0.31, 0.88, -0.14, { rx: -105, rz: -side * 10 })];
}
/** A brim with a peak in front and behind. */
export function morionBrim(color: string): Part[] {
  return [turned([[0.41, 0], [0.33, 0.05]], color, [0, 0.68, -0.01], { sides: 12 }), taper(0.42, 0.2, 0.06, 0.12, 0.2, color, 0, 0.69, 0.3, { rx: 74 }), taper(0.42, 0.2, 0.06, 0.12, 0.2, color, 0, 0.69, -0.32, { rx: -74 })];
}

/* ------------------------------------------------------------ arms and armour */

/** A shield on the left arm: the side's colour on its face, the nation's badge, a rim of the age's metal. */
export function shield(shape: ShieldShape, tier: number, badge: string, k = 1): Part[] {
  const rim = EDGE[tier]!;
  const boss = tier === 0 ? LEATHER : tier === 1 ? BRONZE : rim;
  const [x, y, z] = [LEFT_HAND[0] + 0.06, 0.26, 0.15];
  const r = (0.27 + tier * 0.012) * k;
  if (shape === 'round') {
    return [
      turned([[r, 0], [r, 0.04]], rim, [x, y, z], { rx: 90, sides: 12 }),
      turned([[r * 0.87, 0], [r * 0.78, 0.06]], WHITE, [x, y, z], { rx: 90, sides: 12, ...TEAM }),
      ...(tier >= 2 ? [0, 60, 120].map((rz) => box(0.035, r * 1.56, 0.012, badge, x, y, z + 0.056, { rz })).map((p) => centred(p)) : [turned([[r * 0.45, 0], [r * 0.45, 0.012]], badge, [x, y, z + 0.055], { rx: 90, sides: 12 })]),
      turned([[0.09, 0], [0.07, 0.05], [0.02, 0.09]], boss, [x, y, z + 0.06], { rx: 90, sides: 8 }),
    ];
  }
  if (shape === 'oval') {
    return [
      ...[[1, 0, rim], [0.86, 0.022, WHITE]].flatMap(([s, d, c]): Part[] => {
        const [w, h, color, more] = [0.4 * k * (s as number), 0.3 * (s as number), c as string, c === WHITE ? TEAM : {}];
        return [box(w, h, 0.03, color, x, y - h / 2, z + (d as number), more), ...[0, 180].map((rz) => taper(w, 0.03, w * 0.5, 0.03, 0.17 * (s as number), color, x, y + (rz === 0 ? h / 2 : -h / 2), z + (d as number), { rz, ...more }))];
      }),
      box(0.05, 0.5, 0.03, badge, x, y - 0.25, z + 0.035),
      box(0.13, 0.12, 0.06, boss, x, y - 0.06, z + 0.035),
    ];
  }
  if (shape === 'tall') {
    const [w, h] = [0.42 * k, (0.56 + tier * 0.02) * k];
    return [
      box(w, h, 0.04, rim, x, y - h / 2 - 0.02, z),
      box(w * 0.86, h * 0.88, 0.03, WHITE, x, y - h * 0.44 - 0.02, z + 0.02, TEAM),
      turned([[0.11, 0], [0.1, 0.02]], badge, [x, y, z + 0.045], { rx: 90, sides: 10 }),
      ...(tier >= 2 ? [0.34, -0.4].map((d) => box(w * 0.86, 0.035, 0.02, boss, x, y + h * d, z + 0.04)) : []),
      ...(tier >= 3 ? [turned([[0.05, 0], [0.02, 0.05]], boss, [x, y, z + 0.06], { rx: 90, sides: 8 })] : []),
    ];
  }
  // A kite hangs long, a heater short; both come to a point.
  const [w, top, drop] = shape === 'kite' ? [0.42 * k, 0.24, 0.38 * k] : [0.45 * k, 0.24, 0.26 * k];
  const y0 = shape === 'kite' ? 0.24 : 0.2;
  return [
    box(w, top, 0.04, rim, x, y0, z),
    taper(w, 0.04, 0.02, 0.04, drop, rim, x, y0, z, { rz: 180 }),
    ...(shape === 'kite' ? [taper(w, 0.04, w * 0.6, 0.04, 0.08, rim, x, y0 + top, z)] : []),
    box(w * 0.84, top - 0.035, 0.02, WHITE, x, y0 + 0.005, z + 0.025, TEAM),
    taper(w * 0.84, 0.02, 0.01, 0.02, drop - 0.05, WHITE, x, y0 + 0.005, z + 0.025, { rz: 180, ...TEAM }),
    box(0.07, top + drop * 0.5, 0.02, badge, x, y0 - drop * 0.5, z + 0.033),
    box(w * 0.8, 0.07, 0.02, badge, x, y0 + 0.07, z + 0.033),
  ];
}

/** What binds a shield from the second level on: a rim and a boss of the age's metal over the plain ones, spokes on the round. */
export function shieldIron(shape: ShieldShape, tier: number, badge: string, k: number, metal: string): Part[] {
  const [x, y, z] = [LEFT_HAND[0] + 0.06, 0.26, 0.15];
  const boss = (up = y, at = z + 0.05): Part[] => [turned([[0.105, 0], [0.085, 0.055], [0.025, 0.1]], metal, [x, up, at], { rx: 90, sides: 8 })];
  if (shape === 'round') {
    const r = (0.27 + tier * 0.012) * k;
    return [turned([[r + 0.018, 0], [r + 0.018, 0.045]], metal, [x, y, z], { rx: 90, sides: 12 }), ...[45, 135].map((rz) => centred(box(0.03, r * 1.5, 0.014, badge, x, y, z + 0.057, { rz }))), ...boss()];
  }
  if (shape === 'oval') {
    const [w, h] = [0.4 * k + 0.03, 0.3];
    return [box(w, h, 0.036, metal, x, y - h / 2, z), ...[0, 180].map((rz) => taper(w, 0.036, w * 0.5, 0.036, 0.185, metal, x, y + (rz === 0 ? h / 2 : -h / 2), z, { rz })), ...boss()];
  }
  if (shape === 'tall') {
    const [w, h] = [0.42 * k, (0.56 + tier * 0.02) * k];
    return [box(w + 0.035, h + 0.035, 0.046, metal, x, y - h / 2 - 0.037, z), ...[0.34, -0.4].map((d) => box(w * 0.88, 0.04, 0.022, metal, x, y + h * d, z + 0.042)), ...boss()];
  }
  const [w, top, drop] = shape === 'kite' ? [0.42 * k + 0.035, 0.24, 0.38 * k + 0.03] : [0.45 * k + 0.035, 0.24, 0.26 * k + 0.03];
  const y0 = shape === 'kite' ? 0.24 : 0.2;
  return [box(w, top + 0.012, 0.045, metal, x, y0, z), taper(w, 0.045, 0.02, 0.045, drop, metal, x, y0, z, { rz: 180 }), ...(shape === 'kite' ? [taper(w, 0.045, w * 0.6, 0.045, 0.095, metal, x, y0 + top, z)] : []), ...boss(y0 + 0.105, z + 0.04)];
}
/** A box given by its middle rather than its foot, turned about that middle. */
function centred(p: Part): Part {
  if (!('box' in p)) return p;
  const a = ((p.rz ?? 0) * Math.PI) / 180;
  const h = p.box[1] / 2;
  return { ...p, p: [(p.p?.[0] ?? 0) + Math.sin(a) * h, (p.p?.[1] ?? 0) - Math.cos(a) * h, p.p?.[2] ?? 0] };
}

/** The Spearman's spear in the first two ages, a tassel in the side's colour under its head. */
export function spear(age: number): Part[] {
  const [x, , z] = HAND;
  const metal = age === 0 ? '#a39a8a' : BRONZE;
  const top = 0.86 + age * 0.09;
  const w = 0.1 + age * 0.014;
  return [
    box(0.042, top + 0.36, 0.042, WOOD, x, -0.32, z),
    taper(0.13, 0.13, 0.05, 0.05, 0.1, WHITE, x, top - 0.12, z, TEAM),
    box(0.06, 0.07, 0.06, EDGE[age]!, x, top - 0.01, z),
    taper(0.04, 0.03, w, 0.03, 0.08, metal, x, top + 0.05, z),
    taper(w, 0.03, 0, 0.03, 0.18 + age * 0.03, metal, x, top + 0.13, z),
  ];
}
export const bayonet = (h: number): Part[] => [taper(0.035, 0.03, 0, 0.02, 0.28, BLADE, HAND[0], HAND[1] + h - 0.02, HAND[2] + 0.05), box(0.05, 0.04, 0.05, STEEL, HAND[0], HAND[1] + h - 0.03, HAND[2] + 0.05)];

/* ------------------------------------------------------------------- figures */

export interface Figure {
  readonly skin: Skin;
  readonly bearded?: boolean;
  readonly ownHair?: boolean;
  readonly sleeves: string;
  readonly legs: string;
  readonly head: readonly Dress[];
  readonly body: readonly Dress[];
  readonly arms?: (side: Side) => Dress;
  readonly right?: Dress;
  readonly left?: Dress;
}

export function figure(id: string, f: Figure, mounted = false): Recipe[] {
  const out: Recipe[] = [base(id, mounted ? 0.72 : 0.46)];
  const limb = (joint: string, glb: string, layers: readonly (Dress | undefined)[], more: { dye?: string; flat?: number } = {}): void => {
    out.push({ id: `unit:${id}:${joint}`, parts: [{ glb, pose: 'idle', s: S, joints: [joint], ...more }] });
    let mark = '';
    for (const parts of layers) if (parts?.length) out.push({ id: `unit:${id}:${joint}${(mark += '+')}`, parts });
  };
  limb('torso', BODY, f.body);
  limb('head', f.bearded ? BEARDED : FACE[f.skin], f.head, f.ownHair ? {} : { flat: 0.78 });
  limb('arm-left', ARMS[f.skin], [f.arms?.(1)], { dye: f.sleeves });
  limb('arm-right', ARMS[f.skin], [f.arms?.(-1)], { dye: f.sleeves });
  if (!mounted) {
    limb('leg-left', BODY, [], { dye: f.legs });
    limb('leg-right', BODY, [], { dye: f.legs });
  }
  if (f.right) out.push({ id: `unit:${id}:held-right`, parts: f.right });
  if (f.left) out.push({ id: `unit:${id}:held-left`, parts: f.left });
  return out;
}

/** A townsman in arms: a torn hood, patched clothes, a spiked cudgel and a torch. */
export const REBEL: readonly Recipe[] = figure('rebel', {
  skin: 'fair', sleeves: BARE.fair, legs: '#5a4a3a',
  head: [[...hood('#5f5140'), box(0.46, 0.13, 0.06, WHITE, 0, 0.44, 0.23, TEAM)]],
  body: [[
    ...tunic('#4a3c2e', '#4a3c2e', 0.13), strap('#4a3c2e'), collar('#5f5140'),
    box(0.12, 0.11, 0.02, '#a08a62', 0.12, 0.24, 0.162, { rz: 12 }), box(0.1, 0.1, 0.02, '#7a5a3a', -0.12, 0.33, 0.162, { rz: -9 }),
    ...[-0.2, -0.07, 0.08, 0.21].map((x, i) => taper(0.1, 0.03, 0.01, 0.03, 0.08 + (i % 2) * 0.04, '#6b5a42', x, 0.11, 0.2, { rz: 180 })),
  ]],
  right: [
    taper(0.05, 0.05, 0.16, 0.16, 0.72, '#8a6238', HAND[0], -0.04, HAND[2]), box(0.17, 0.05, 0.17, IRON, HAND[0], 0.42, HAND[2]),
    ...[0, 90, 180, 270].map((ry) => taper(0.045, 0.045, 0, 0, 0.12, '#c2c9d0', HAND[0] + Math.sin((ry * Math.PI) / 180) * 0.065, 0.57, HAND[2] + Math.cos((ry * Math.PI) / 180) * 0.065, { ry, rx: 90 })),
  ],
  left: [
    box(0.045, 0.62, 0.045, WOOD, LEFT_HAND[0], -0.06, LEFT_HAND[2]), turned([[0.05, 0], [0.085, 0.1]], '#3a2a1e', [LEFT_HAND[0], 0.52, LEFT_HAND[2]], { sides: 6 }),
    turned([[0.08, 0], [0.13, 0.09], [0.07, 0.22], [0, 0.36]], '#ff8a1f', [LEFT_HAND[0], 0.6, LEFT_HAND[2]], { sides: 6 }), turned([[0.05, 0], [0.07, 0.08], [0, 0.24]], '#ffe27a', [LEFT_HAND[0] - 0.02, 0.63, LEFT_HAND[2] + 0.08], { sides: 5 }),
  ],
});
