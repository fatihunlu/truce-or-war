/**
 * The infantry of every nation (decision 0085): Spearman, Archer, Swordsman
 * and Musketeer as 'unit:<kind>_<nation>@<level>:<part>', and the Rebel.
 *
 * What a soldier shows, from the outside in:
 * - its kind by silhouette: tall spear and broad shield, bow and quiver, crest
 *   and cape and sword, wide hat and long gun;
 * - its side by the tunic, the shield's face and the crest, always the side's colour;
 * - its nation by the shapes of helmet, shield and weapon, and the trim;
 * - its bought level by the metal: cloth, bronze, iron, steel, gilded steel.
 *
 * Figures are built in layers ('<part>', '<part>+', '<part>++': limb, nation's
 * dress, level's gear), so whatever two soldiers share is kept once in the file.
 */
import { AGES, NATIONS, UNIT_KINDS, UNIT_UPGRADES } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import {
  BLACK, BLADE, BRONZE, CREAM, DARK_FUR, FUR, GOLD, HAND, IRON, LEATHER, RED, S, STEEL, TEAM, WHITE, WOOD,
  beard, blade, bowl, box, broadsword, cuirass, feather, greatHelm, hilt, katana, lamellar, neckGuard, nose, pair, plume, points, sabre, shoulder, spired, taper, turned, wings,
} from './hero-recipes.js';
import { base, bow, musket, quiver } from './soldier-recipes.js';
import {
  ARMS, BARE, BEARDED, BODY, FACE, band, browBand, brimmed, collar, coneHat, crossed, fallingCap, furBrim, hood, locks, mop, moustache, softCap, topknot, tunic, wound,
} from './worker-recipes.js';

type Dress = readonly Part[];
type Side = -1 | 1;

const LEFT_HAND = [-HAND[0], HAND[1], HAND[2]] as const;
const STRAW = '#cdb27a';
const FELT = '#7c6a52';
const DARK_BRONZE = '#8a6a34';
export const MAIL = '#7d848c';
/** What each level's metalwork is made of, and its edging. */
export const METAL = [LEATHER, BRONZE, MAIL, STEEL, STEEL] as const;
export const EDGE = [WOOD, DARK_BRONZE, BRONZE, '#8b939b', GOLD] as const;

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
const crest = (h: number, holder: string, tall = 0.15): Part[] => [...over(h, -52, 92, 0.05, 0.035, holder), ...over(h, -50, 96, 0.085, tall, WHITE, TEAM)];
/** A tuft of dyed horsehair falling from the top of a pointed helmet, in the side's colour. */
const tuft = (y: number, holder: string): Part[] => [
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

type ShieldShape = 'round' | 'oval' | 'kite' | 'heater' | 'tall';
export interface Nation {
  readonly skin: 'fair' | 'tan';
  readonly bearded?: boolean;
  /** Trim of the tunic, the badge on the shield, and the cloth of sleeves and legs. */
  readonly trim: string;
  readonly sleeves: string;
  readonly legs: string;
  /** Laced plates rather than a breastplate. */
  readonly laced: boolean;
  /** By level. The first level of China and Japan shows their own hair. */
  readonly helms: readonly [Dress, Dress, Dress, Dress, Dress];
  readonly hats: readonly [Dress, Dress, Dress, Dress, Dress];
  /** The Swordsman's crest over the helmet of a level. */
  readonly crest: (tier: number) => Part[];
  readonly shields: readonly [ShieldShape, ShieldShape, ShieldShape, ShieldShape, ShieldShape];
  /** What a spear grows beside its point from the third level on. */
  readonly spearhead: 'wings' | 'hook' | 'axe' | 'cross' | 'leaf';
  readonly sword: (tier: number) => Part[];
  readonly bow: readonly [reach: number, spread: number, color: string];
  /** The Musketeer's hat, plain and then finer. */
  readonly gunHat: readonly [Dress, Dress];
  readonly ownHair?: boolean;
}

const AUBURN = '#8f4622';
const FLAXEN = '#d0a050';
const BROWN = '#6b4526';
const straight = (tier: number): Part[] => (tier < 2 ? [...hilt(0.18, EDGE[tier]), ...blade([HAND[0], 0.19, HAND[2]], 0.5, 1, 0, 0.09)] : broadsword(0.5 + tier * 0.06));
/** A slim straight sword with a tassel at the pommel. */
const slim = (tier: number): Part[] => [...hilt(0.13, EDGE[tier]), box(0.03, 0.13, 0.03, RED, HAND[0], -0.16, HAND[2] + 0.02), ...blade([HAND[0], 0.19, HAND[2]], 0.52 + tier * 0.05, 1, 0, 0.06)];
const bareHead = (color: string): Part[] => [mop(color), ...browBand(WHITE, TEAM), locks(color)];

export const LOOKS: Readonly<Record<string, Nation>> = {
  england: {
    skin: 'fair', trim: CREAM, sleeves: '#d8cdb4', legs: '#5d6b3c', laced: false,
    helms: [
      [...bowl(LEATHER, FUR, 0.22), locks(AUBURN), ...moustache(AUBURN)],
      [...bowl(BRONZE, DARK_BRONZE, 0.26), ...over(0.26, -76, 84, 0.05, 0.05, GOLD), locks(AUBURN), ...moustache(AUBURN)],
      [...bowl(MAIL, BRONZE, 0.32), nose(BRONZE), ...ribs(BRONZE, 0.32), ...neckGuard(MAIL)],
      bascinet(IRON),
      [...greatHelm(), turned([[0.35, 0], [0.35, 0.07]], GOLD, [0, 0.8, 0]), ...points([0, 60, 120, 180, 240, 300], 0.1, 0, 0.12, 0.86)],
    ],
    hats: [bareHead(AUBURN), [...fallingCap('#5d6b3c'), band()], [...hood('#5d6b3c'), band(0.36, 0.69, 0.05)], [...bowl(STEEL, IRON, 0.24), locks(AUBURN)], [...bowl(STEEL, GOLD, 0.24), locks(AUBURN), feather(0.26, 0.76, -0.04, 0.34, CREAM, -14, -28)]],
    crest: (t) => (t === 4 ? plumeOf(0.9, GOLD) : crest([0, 0.29, 0.34, 0.4][t]!, EDGE[t]!)),
    shields: ['round', 'round', 'kite', 'heater', 'heater'], spearhead: 'hook', sword: straight, bow: [0.78, 46, '#b98444'],
    gunHat: [[...brimmed('#3a3430', 0.5, 0.22), band(0.31, 0.74, 0.06), locks(AUBURN)], [...brimmed('#3a3430', 0.52, 0.24), turned([[0.31, 0], [0.3, 0.05]], GOLD, [0, 0.74, -0.01]), locks(AUBURN), ...sidePlume(CREAM)]],
  },
  turkiye: {
    skin: 'fair', trim: '#e0b040', sleeves: '#d8cdb4', legs: '#3a4a78', laced: true,
    helms: [
      [turned([[0.33, 0], [0.31, 0.16], [0.22, 0.3], [0.08, 0.36]], CREAM, [0, 0.68, -0.01]), turned([[0.35, 0], [0.35, 0.06]], LEATHER, [0, 0.67, -0.01]), ...moustache(DARK_FUR)],
      [...spired(BRONZE, LEATHER, 0.42), ...moustache(DARK_FUR), locks(DARK_FUR)],
      [...spired(MAIL, BRONZE, 0.48), ...neckGuard(MAIL), ...moustache(DARK_FUR)],
      [...spired(STEEL, GOLD, 0.54), turned([[0.34, 0], [0.4, 0.05], [0.4, 0.11], [0.33, 0.16]], CREAM, [0, 0.66, -0.01], { sides: 12 }), ...neckGuard(MAIL), ...moustache(DARK_FUR)],
      [...spired(STEEL, GOLD, 0.64), turned([[0.34, 0], [0.42, 0.05], [0.42, 0.13], [0.33, 0.19]], CREAM, [0, 0.66, -0.01], { sides: 12 }), box(0.08, 0.12, 0.05, GOLD, 0, 0.7, 0.4), ...neckGuard(STEEL), nose(GOLD), ...moustache(BLACK)],
    ],
    hats: [bareHead(DARK_FUR), [...wound(CREAM, '#a03a2c', 0.36), ...moustache(DARK_FUR)], [turned([[0.33, 0], [0.31, 0.18], [0.24, 0.32], [0.1, 0.4]], '#a03a2c', [0, 0.69, -0.01]), band(), ...moustache(DARK_FUR)], [...spired(STEEL, BRONZE, 0.36), ...moustache(DARK_FUR), locks(DARK_FUR)], [...spired(STEEL, GOLD, 0.4), ...moustache(DARK_FUR), locks(DARK_FUR), feather(0, 0.78, 0.32, 0.32, CREAM)]],
    crest: (t) => tuft(0.98 + t * 0.05, GOLD),
    shields: ['round', 'round', 'round', 'round', 'round'], spearhead: 'leaf', sword: (t) => (t < 2 ? straight(t) : sabre()), bow: [0.6, 54, '#8a4a2c'],
    gunHat: [[...wound(CREAM, '#a03a2c', 0.42), ...moustache(BLACK)], [...wound(CREAM, '#a03a2c', 0.44), feather(0, 0.8, 0.38, 0.3, GOLD), ...moustache(BLACK)]],
  },
  france: {
    skin: 'fair', trim: '#e7bf3f', sleeves: CREAM, legs: '#3a4a78', laced: false,
    helms: [
      [...bowl(LEATHER, BRONZE, 0.2), locks(FLAXEN), ...moustache(FLAXEN)],
      [...bowl(BRONZE, GOLD, 0.26), ...pair((x) => [box(0.05, 0.16, 0.12, BRONZE, x * 0.31, 0.5, 0.06)]), ...over(0.26, -46, 88, 0.07, 0.11, CREAM), locks(FLAXEN)],
      [...bowl(MAIL, BRONZE, 0.28), ...wings(CREAM, 0.28, 26), ...neckGuard(MAIL), ...moustache(FLAXEN)],
      [...bascinet(GOLD), box(0.05, 0.1, 0.04, GOLD, 0, 0.76, 0.3)],
      [...bowl(STEEL, GOLD, 0.3), ...neckGuard(STEEL), ...points([-40, 0, 40, 140, 180, 220], 0.05, 0.12, 0.15, 0.72), box(0.44, 0.1, 0.05, STEEL, 0, 0.42, 0.22)],
    ],
    hats: [bareHead(FLAXEN), [...hood('#a5813f'), band(0.36, 0.69, 0.05)], [turned([[0.32, 0], [0.46, 0.07], [0.44, 0.13], [0.15, 0.17]], '#3a4a78', [0.04, 0.69, -0.03], { sides: 12, rz: -11 }), band(), locks(FLAXEN)], [...bowl(STEEL, BRONZE, 0.26), locks(BROWN)], [...bowl(STEEL, GOLD, 0.26), locks(BROWN), ...plume(CREAM, 0.9)]],
    crest: (t) => (t >= 3 ? plumeOf(t === 3 ? 1.02 : 0.95, GOLD) : crest(0.3, GOLD)),
    shields: ['oval', 'oval', 'round', 'heater', 'heater'], spearhead: 'wings', sword: straight, bow: [0.72, 46, '#8a5a34'],
    gunHat: [[...brimmed('#34406e', 0.5, 0.2), band(0.31, 0.74, 0.06), locks(BROWN), ...moustache(BROWN)], [...brimmed('#34406e', 0.52, 0.22), turned([[0.31, 0], [0.3, 0.05]], GOLD, [0, 0.74, -0.01]), locks(BROWN), ...moustache(BROWN), ...sidePlume(CREAM), ...sidePlume('#e7bf3f', -1)]],
  },
  germany: {
    skin: 'fair', bearded: true, trim: '#2f2f35', sleeves: '#9a958c', legs: '#4a4f5c', laced: false,
    helms: [
      [furBrim(FUR, 0.17), softCap(FELT, 0.22)],
      [...bowl(BRONZE, DARK_BRONZE, 0.26), ...horns(), locks('#a8632f')],
      [...bowl(MAIL, GOLD, 0.3), ...ribs(GOLD), ...pair((x) => [box(0.05, 0.2, 0.14, MAIL, x * 0.32, 0.47, 0.06)]), ...neckGuard(MAIL)],
      [turned([[0.33, 0], [0.34, 0.06], [0.34, 0.4], [0.3, 0.44]], STEEL, [0, 0.42, 0]), box(0.5, 0.045, 0.05, BLACK, 0, 0.62, 0.31), box(0.06, 0.4, 0.04, IRON, 0, 0.44, 0.33), box(0.46, 0.05, 0.04, IRON, 0, 0.7, 0.32)],
      [...greatHelm(), ...wings(GOLD, 0.4, 14)],
    ],
    hats: [bareHead('#a8632f'), [furBrim(FUR, 0.14), softCap('#5d6b3c', 0.2)], [...hood('#8f3a2c'), band(0.36, 0.69, 0.05)], [...bowl(STEEL, IRON, 0.24), ...ribs(IRON, 0.24)], [...brimmed(STEEL, 0.42, 0.24, STEEL), turned([[0.31, 0], [0.3, 0.05]], GOLD, [0, 0.73, -0.01]), feather(0.26, 0.76, -0.04, 0.32, CREAM, -14, -28)]],
    crest: (t) => (t >= 3 ? plumeOf(0.9, GOLD) : crest(0.32, BLACK)),
    shields: ['round', 'round', 'kite', 'heater', 'heater'], spearhead: 'axe', sword: straight, bow: [0.7, 46, '#9a6a3c'],
    gunHat: [
      // A tall-combed iron hat with its brim drawn to points before and behind.
      [turned([[0.33, 0], [0.31, 0.12], [0.2, 0.22], [0.05, 0.26]], IRON, [0, 0.7, -0.01]), ...morionBrim(IRON), ...over(0.3, -80, 80, 0.05, 0.12, IRON), band(0.34, 0.72, 0.05)],
      [turned([[0.33, 0], [0.31, 0.12], [0.2, 0.22], [0.05, 0.26]], STEEL, [0, 0.7, -0.01]), ...morionBrim(GOLD), ...over(0.3, -80, 80, 0.05, 0.12, GOLD), band(0.34, 0.72, 0.05), ...sidePlume(CREAM)],
    ],
  },
  mongolia: {
    skin: 'tan', trim: '#d98a2b', sleeves: '#7c6a52', legs: LEATHER, laced: true,
    helms: [
      [furBrim(FUR, 0.17), softCap(FELT, 0.22), ...pair((x) => [taper(0.06, 0.16, 0.08, 0.24, 0.26, FUR, x * 0.34, 0.44, -0.02)]), ...moustache(BLACK)],
      [...spired(BRONZE, LEATHER, 0.36), furBrim(FUR, 0.12), ...moustache(BLACK)],
      [...spired(MAIL, BRONZE, 0.42), furBrim(DARK_FUR, 0.11), ...neckGuard(LEATHER, 0.06), ...moustache(BLACK)],
      [...spired(STEEL, BRONZE, 0.46), ...neckGuard(MAIL, 0.08), topTassel(1.06, BLACK), ...moustache(BLACK)],
      [...spired(STEEL, GOLD, 0.48), furBrim(CREAM, 0.1), ...neckGuard(GOLD, 0.08), topTassel(1.08, CREAM), ...moustache(BLACK)],
    ],
    hats: [bareHead(BLACK), [furBrim(DARK_FUR, 0.13), softCap('#a03a2c', 0.22), ...moustache(BLACK)], [furBrim(FUR, 0.15), turned([[0.33, 0], [0.22, 0.15], [0.03, 0.32]], '#2f5f86', [0, 0.78, -0.01]), ...moustache(BLACK)], [...spired(STEEL, BRONZE, 0.36), furBrim(FUR, 0.1), ...moustache(BLACK)], [...spired(STEEL, GOLD, 0.4), furBrim(CREAM, 0.11), topTassel(1, RED), ...moustache(BLACK)]],
    crest: (t) => tuft(0.96 + t * 0.04, GOLD),
    shields: ['round', 'round', 'round', 'round', 'round'], spearhead: 'hook', sword: (t) => (t < 2 ? straight(t) : sabre()), bow: [0.58, 56, '#8a4a2c'],
    gunHat: [[furBrim('#9a5a2f', 0.18), turned([[0.34, 0], [0.22, 0.14], [0.04, 0.24]], '#2f5f86', [0, 0.82, -0.01]), ...moustache(BLACK)], [furBrim(CREAM, 0.18), turned([[0.34, 0], [0.22, 0.14], [0.04, 0.24]], RED, [0, 0.82, -0.01]), turned([[0.05, 0], [0.02, 0.08]], GOLD, [0, 1.04, -0.01], { sides: 6 }), ...moustache(BLACK)]],
  },
  china: {
    skin: 'tan', ownHair: true, trim: '#b3302b', sleeves: '#4a4f5c', legs: '#3f4350', laced: true,
    helms: [
      [...topknot(RED), ...browBand('#7c2f2a')],
      [...bowl(BRONZE, DARK_BRONZE, 0.28), ...neckGuard(LEATHER), topTassel(0.93, RED)],
      [...spired(MAIL, BRONZE, 0.32), ...neckGuard(MAIL, 0.08), topTassel(0.97, RED)],
      [...spired(STEEL, GOLD, 0.36), ...neckGuard(RED, 0.14), box(0.16, 0.14, 0.04, GOLD, 0, 0.73, 0.32), topTassel(1, RED)],
      [...spired(GOLD, STEEL, 0.38), ...neckGuard(RED, 0.14), ...wings(GOLD, 0.26, 44), box(0.14, 0.14, 0.04, STEEL, 0, 0.73, 0.32), topTassel(1.02, RED)],
    ],
    hats: [[...topknot('#c79a3a'), ...browBand(WHITE, TEAM)], [box(0.6, 0.11, 0.54, '#3f4350', 0, 0.68, -0.01), taper(0.48, 0.44, 0.34, 0.34, 0.14, '#3f4350', 0, 0.78, -0.03), band(0.385, 0.69, 0.04)], [...coneHat(STRAW, 0.44, 0.24, FELT)], [...coneHat(IRON, 0.42, 0.24, BRONZE), topTassel(0.92, RED)], [...coneHat(STEEL, 0.42, 0.24, GOLD), topTassel(0.92, RED)]],
    crest: (t) => pair((x) => [box(0.03, 0.05, 0.03, GOLD, x * 0.12, 0.92 + t * 0.01, -0.06), feather(x * 0.12, 0.95 + t * 0.01, -0.06, 0.42, WHITE, -x * 20, -24)].map((p, i) => (i === 1 ? { ...p, ...TEAM } : p))),
    shields: ['tall', 'tall', 'tall', 'tall', 'tall'], spearhead: 'hook', sword: slim, bow: [0.62, 52, '#7a3a26'],
    gunHat: [[...coneHat(IRON, 0.46, 0.26, BLACK), topTassel(0.94, RED), beard(BLACK, 0.1)], [...coneHat(STEEL, 0.46, 0.28, GOLD), topTassel(0.96, RED), ...neckGuard(RED, 0.1), beard(BLACK, 0.1)]],
  },
  japan: {
    skin: 'tan', ownHair: true, trim: CREAM, sleeves: '#33406b', legs: '#33406b', laced: true,
    helms: [
      [...topknot(CREAM), ...browBand(CREAM)],
      [...bowl(IRON, BRONZE, 0.27), peak(BRONZE), ...neckGuard(LEATHER, 0.04)],
      [...bowl('#33333a', BRONZE, 0.28), ...ribs(BRONZE), peak('#33333a'), ...laced('#33333a', CREAM)],
      [...warHat('#33333a', STEEL), ...laced(STEEL, '#33406b')],
      [...bowl('#33333a', GOLD, 0.29), ...ribs(GOLD), peak(GOLD), ...laced('#33333a', GOLD), ...pair((x) => [taper(0.09, 0.03, 0.02, 0.02, 0.36, GOLD, x * 0.06, 0.76, 0.33, { rz: -x * 38 })])],
    ],
    hats: [[...topknot(CREAM), ...browBand(WHITE, TEAM)], [taper(0.46, 0.42, 0.28, 0.32, 0.2, BLACK, 0, 0.76, -0.02), taper(0.28, 0.32, 0.1, 0.2, 0.14, BLACK, 0, 0.94, -0.08, { rx: -35 }), band(0.36, 0.7, 0.06)], [...coneHat(STRAW, 0.48, 0.22, FELT)], warHat('#33333a', IRON), [...warHat('#33333a', GOLD), ...laced('#33333a', CREAM)]],
    crest: (t) => [...pair((x) => [taper(0.08, 0.03, 0.02, 0.02, 0.3, GOLD, x * 0.05, 0.76 + t * 0.01, 0.33, { rz: -x * 30 })]), ...crest(0.31, BLACK, 0.1)],
    shields: ['tall', 'tall', 'tall', 'tall', 'tall'], spearhead: 'cross', sword: () => katana(), bow: [0.9, 44, '#7a2f26'],
    gunHat: [warHat('#33333a', '#7c2f2a'), [...warHat('#8f2f2a', GOLD), ...laced('#33333a', GOLD)]],
  },
  russia: {
    skin: 'fair', trim: '#b23a2c', sleeves: '#d8cdb4', legs: '#6e4e33', laced: true,
    helms: [
      [furBrim(DARK_FUR, 0.15), softCap('#8c8a86', 0.24), beard('#a86a34', 0.16)],
      [...spired(BRONZE, DARK_BRONZE, 0.42), nose(DARK_BRONZE), locks('#a86a34'), beard('#a86a34', 0.18)],
      [...spired(MAIL, BRONZE, 0.52), ...neckGuard(MAIL), beard('#a86a34', 0.2)],
      [...spired(STEEL, IRON, 0.58), nose(GOLD), ...neckGuard(STEEL), beard('#8a5a2c', 0.2)],
      [...spired(GOLD, STEEL, 0.62), nose(STEEL), ...neckGuard(STEEL), taper(0.02, 0.2, 0.02, 0.02, 0.1, RED, 0, 1.2, -0.11, { rx: -10 }), beard('#5a3a22', 0.22)],
    ],
    hats: [[mop('#b98a4a'), ...browBand(WHITE, TEAM), locks('#b98a4a'), beard('#b98a4a', 0.14)], [turned([[0.34, 0], [0.31, 0.12], [0.18, 0.28], [0.06, 0.36]], '#8c8a86', [0, 0.69, -0.01]), band(), beard('#a86a34', 0.14)], [furBrim(DARK_FUR, 0.14), softCap('#a03a2c', 0.24), beard('#a86a34', 0.16)], [...spired(STEEL, IRON, 0.4), locks('#a86a34'), beard('#a86a34', 0.16)], [...spired(STEEL, GOLD, 0.44), furBrim(DARK_FUR, 0.1), beard('#8a5a2c', 0.18)]],
    crest: (t) => tuft(0.98 + t * 0.05, GOLD),
    shields: ['round', 'kite', 'kite', 'kite', 'kite'], spearhead: 'leaf', sword: straight, bow: [0.64, 50, '#7a4a2c'],
    gunHat: [[furBrim(DARK_FUR, 0.16), softCap('#7c2f2a', 0.26), beard('#5a3a22', 0.18)], [furBrim(DARK_FUR, 0.16), softCap('#7c2f2a', 0.28), feather(0, 0.8, 0.33, 0.26, GOLD), beard('#5a3a22', 0.18)]],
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
function morionBrim(color: string): Part[] {
  return [turned([[0.41, 0], [0.33, 0.05]], color, [0, 0.68, -0.01], { sides: 12 }), taper(0.42, 0.2, 0.06, 0.12, 0.2, color, 0, 0.69, 0.3, { rx: 74 }), taper(0.42, 0.2, 0.06, 0.12, 0.2, color, 0, 0.69, -0.32, { rx: -74 })];
}

/* ------------------------------------------------------------ arms and armour */

/** A shield on the left arm: the side's colour on its face, the nation's badge, a rim of the level's metal. */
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
    ...(tier >= 4 ? [turned([[0.07, 0], [0.03, 0.04]], GOLD, [x, y0 + 0.105, z + 0.045], { rx: 90, sides: 8 })] : []),
  ];
}
/** A box given by its middle rather than its foot, turned about that middle. */
function centred(p: Part): Part {
  if (!('box' in p)) return p;
  const a = ((p.rz ?? 0) * Math.PI) / 180;
  const h = p.box[1] / 2;
  return { ...p, p: [(p.p?.[0] ?? 0) + Math.sin(a) * h, (p.p?.[1] ?? 0) - Math.cos(a) * h, p.p?.[2] ?? 0] };
}

/** The Spearman's spear: longer and better headed with each level, and shaped by the nation from the third on. */
function pike(tier: number, shape: Nation['spearhead']): Part[] {
  const [x, , z] = HAND;
  const metal = [ '#a39a8a', BRONZE, '#aab2ba', BLADE, BLADE][tier]!;
  const top = 0.86 + tier * 0.07;
  const edge = EDGE[tier]!;
  const extra: Record<Nation['spearhead'], Part[]> = {
    wings: pair((s) => [taper(0.05, 0.025, 0.01, 0.02, 0.16, metal, x + s * 0.03, top + 0.05, z, { rz: -s * 48 })]),
    hook: [taper(0.06, 0.025, 0.01, 0.02, 0.2, metal, x - 0.02, top + 0.06, z, { rz: 104 }), box(0.07, 0.04, 0.022, metal, x + 0.05, top + 0.06, z)],
    axe: [taper(0.1, 0.025, 0.24, 0.015, 0.15, metal, x - 0.02, top + 0.03, z, { rz: 90 }), taper(0.05, 0.025, 0.01, 0.02, 0.12, metal, x + 0.02, top + 0.03, z, { rz: -90 })],
    cross: pair((s) => [taper(0.04, 0.02, 0, 0.02, 0.17, metal, x + s * 0.02, top + 0.09, z, { rz: -s * 78 })]),
    leaf: [taper(0.05, 0.03, 0.17, 0.02, 0.1, metal, x, top + 0.05, z)],
  };
  const w = 0.1 + tier * 0.012;
  return [
    box(0.042, top + 0.36, 0.042, WOOD, x, -0.32, z),
    taper(0.13, 0.13, 0.05, 0.05, 0.1, WHITE, x, top - 0.12, z, TEAM),
    box(0.06, 0.07, 0.06, edge, x, top - 0.01, z),
    ...(tier >= 2 ? extra[shape] : []),
    taper(0.04, 0.03, w, 0.03, 0.08, metal, x, top + 0.05, z),
    taper(w, 0.03, 0, 0.03, 0.18 + tier * 0.02, metal, x, top + 0.13, z),
    ...(tier >= 3 ? [taper(0.02, 0.02, 0.05, 0.05, 0.08, edge, x, -0.39, z)] : []),
  ];
}

/** Armour over the tunic, by level: `heavy` for the Swordsman, who wears his a level sooner on the shoulders. */
export function armour(n: Nation, tier: number, heavy: boolean): Part[] {
  const cape = heavy && tier >= 2 ? halfCape(EDGE[tier]!, n.trim) : [];
  if (tier === 0) return [strap(LEATHER), collar(n.skin === 'fair' ? FUR : FELT)];
  if (tier === 1) return [taper(0.46, 0.38, 0.48, 0.37, 0.17, LEATHER, 0, 0.25, -0.03), ...[0.18, -0.24].map((z) => turned([[0.13, 0], [0.11, 0.025]], BRONZE, [0, 0.335, z > 0 ? z - 0.02 : z + 0.025], { rx: z > 0 ? 90 : -90 })), mantle(LEATHER), ...cape];
  const plates = n.laced ? lamellar(METAL[tier]!, tier === 4 ? GOLD : n.trim) : tier === 2 ? [taper(0.5, 0.4, 0.48, 0.37, 0.22, MAIL, 0, 0.225, -0.03), box(0.47, 0.05, 0.39, LEATHER, 0, 0.2, -0.03)] : cuirass(STEEL, EDGE[tier]!);
  return [...plates, ...(tier === 2 ? [mantle(MAIL)] : []), ...tabard(n.trim), ...cape];
}
export function shoulders(n: Nation, tier: number, heavy: boolean): ((s: Side) => Part[]) {
  const from = heavy ? 1 : 3;
  if (tier < from) return (s) => (tier === 0 ? bracer(s, LEATHER) : []);
  return (s) => [...shoulder(s, METAL[tier]!, tier === 4 ? GOLD : n.trim), ...bracer(s, METAL[tier]!)];
}

/** The Archer goes light: a jerkin, then studs, then scales, with a quiver that fills. */
function jerkin(n: Nation, tier: number): Part[] {
  const cloth = tier < 2 ? [] : tier === 4 ? lamellar(LEATHER, GOLD) : [taper(0.47, 0.38, 0.47, 0.37, 0.19, tier === 2 ? LEATHER : '#54483c', 0, 0.23, -0.03), ...(tier === 3 ? [0.27, 0.34].flatMap((y) => [-0.14, 0, 0.14].map((x) => box(0.035, 0.035, 0.02, STEEL, x, y, 0.158))) : [])];
  return [...cloth, ...(tier >= 2 ? tabard(n.trim) : [strap(LEATHER)]), ...quiver(0.06, n.trim), ...(tier >= 3 ? [box(0.175, 0.05, 0.145, EDGE[tier]!, -0.16, 0.44, -0.3, { rz: 40 })] : [])];
}

/** A long coat's crossbelt with its row of powder flasks, and a falling collar. The second level puts a breastplate under it. */
function gunner(n: Nation, tier: number): Part[] {
  return [
    ...(tier > 0 ? cuirass(STEEL, GOLD).slice(0, 2) : crossed(n.trim)),
    box(0.075, 0.38, 0.425, tier > 0 ? '#8a5a34' : LEATHER, 0, 0.17, -0.03, { rz: -40 }),
    ...[0, 1, 2, 3].map((i) => turned([[0.026, 0], [0.026, 0.08], [0.012, 0.1]], tier > 0 ? GOLD : WOOD, [-0.13 + i * 0.075, 0.33 - i * 0.052, 0.2], { sides: 6 })),
    taper(0.5, 0.42, 0.34, 0.28, 0.07, n.laced ? n.trim : CREAM, 0, 0.385, -0.03),
    box(0.13, 0.12, 0.07, LEATHER, 0.22, 0.13, 0.12),
  ];
}
export const bayonet = (h: number): Part[] => [taper(0.035, 0.03, 0, 0.02, 0.28, BLADE, HAND[0], HAND[1] + h - 0.02, HAND[2] + 0.05), box(0.05, 0.04, 0.05, STEEL, HAND[0], HAND[1] + h - 0.03, HAND[2] + 0.05)];

/* ------------------------------------------------------------------- figures */

export interface Figure {
  readonly skin: 'fair' | 'tan';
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

type Kind = 'spearman' | 'archer' | 'swordsman' | 'musketeer';
/** A soldier's look: `level` is the one bought; the metal follows the age that level needs. */
const MAKE: Readonly<Record<Kind, (n: Nation, level: number) => Figure>> = {
  spearman: (n, level) => ({
    ...n, ownHair: n.ownHair === true && level === 0,
    sleeves: level === 0 ? BARE[n.skin] : level === 1 ? n.sleeves : MAIL, legs: level >= 3 ? MAIL : n.legs,
    head: [n.helms[level]!], body: [tunic(n.trim, LEATHER, 0.16), armour(n, level, false)], arms: shoulders(n, level, false),
    right: pike(level, n.spearhead), left: shield(n.shields[level]!, level, n.trim),
  }),
  swordsman(n, level) {
    const tier = level + 1;
    // Katanas are swung without a shield.
    return {
      ...n, ownHair: false, sleeves: tier === 1 ? n.sleeves : MAIL, legs: tier >= 3 ? MAIL : n.legs,
      head: [n.helms[tier]!, n.crest(tier)], body: [tunic(n.trim, LEATHER, 0.16), armour(n, tier, true)], arms: shoulders(n, tier, true),
      right: n.sword(tier), ...(n === LOOKS['japan'] ? {} : { left: shield(n.shields[tier] === 'tall' ? 'round' : n.shields[tier]!, tier, n.trim, 0.86) }),
    };
  },
  archer: (n, level) => ({
    ...n, ownHair: n.ownHair === true && level === 0, sleeves: level === 0 ? BARE[n.skin] : n.sleeves,
    head: [n.hats[level]!], body: [tunic(n.trim, LEATHER, 0.13), jerkin(n, level)], arms: (s) => bracer(s, level >= 3 ? EDGE[level]! : LEATHER),
    left: bow(n.bow[0] + level * 0.03, n.bow[1], 0.062 + level * 0.005, n.bow[2], level === 4 ? GOLD : level >= 2 ? BRONZE : CREAM),
  }),
  musketeer: (n, level) => ({
    ...n, ownHair: false, head: [n.gunHat[level]!], body: [tunic(level > 0 ? GOLD : n.trim, LEATHER, 0.2), gunner(n, level)],
    arms: (s) => [...coatSleeve(s, level > 0 ? GOLD : n.trim), ...(level > 0 ? shoulder(s, STEEL) : [])],
    right: level > 0 ? [...musket(1.18, '#7a4a2c'), ...bayonet(1.18)] : musket(1.1),
  }),
};

const ageOf = (id: string): number => AGES.findIndex((a) => a.id === id);
/** The highest level of a kind a nation can show: past it, its special unit has taken the kind's place. */
export function topLevel(kind: string, nation: string): number {
  const all = UNIT_UPGRADES[kind]?.length ?? 0;
  const special = NATIONS.find((n) => n.id === nation)?.special;
  if (special?.replaces !== kind) return all;
  return Math.max(0, Math.min(all, ageOf(special.age) - ageOf(UNIT_KINDS.find((k) => k.id === kind)!.age)));
}

/** A townsman in arms: a torn hood, patched clothes, a spiked cudgel and a torch. */
const REBEL: Figure = {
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
};

export const INFANTRY: readonly Recipe[] = [
  ...NATIONS.flatMap(({ id }) => (Object.keys(MAKE) as Kind[]).flatMap((kind) => Array.from({ length: topLevel(kind, id) + 1 }, (_, level) => figure(`${kind}_${id}@${level}`, MAKE[kind](LOOKS[id]!, level))).flat())),
  ...figure('rebel', REBEL),
];
