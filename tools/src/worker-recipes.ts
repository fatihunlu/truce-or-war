/**
 * Citizens (decision 0078): one dress per nation and age,
 * 'worker:<nation>@<age>'. Each is a rig like the heroes: limbs of the kit's
 * characters cut at their joints ('...:<part>'), and code-built working
 * clothes over them ('...:<part>+'). Every dress has two heads, 'head' and
 * 'head2', so men and women work side by side.
 *
 * What tells them apart from above is the headgear: the nation in its shape,
 * the age in how it is made. The tunic, and a band on most hats, take the
 * side's colour. Nobody wears metal or carries a weapon, so a citizen never
 * looks like a soldier. Tools are per age and the same for every nation.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { FELT_BLACK, cockade, tricorn } from './discovery-dress.js';
import {
  BLACK, BRONZE, CREAM, DARK_FUR, FUR, GOLD, LEATHER, S, TEAM, WHITE, beard, bowl, box, feather, pair, skirts, taper, turned,
} from './hero-recipes.js';

type Dress = readonly Part[];

/* ------------------------------------------------------------------ colours */

const LINEN = '#e3d8bd';
const STRAW = '#dcb75a';
const REED = '#c9a766';
const FELT = '#8a6a48';
const GREY_WOOL = '#8d8a84';
const MOSS = '#5d7042';
const OCHRE = '#c08a3a';
const MADDER = '#a8412f';
const INDIGO = '#3a4a78';
const SLATE = '#4a4f5c';
const AUBURN = '#8f4622';
/** Skin of the kit's two complexions, for bare arms. */
export const BARE = { fair: '#e2a882', tan: '#da9c75', dark: '#8f5238' } as const;
export type Skin = keyof typeof BARE;

/* -------------------------------------------------------------------- heads */

const BROW = 0.67;
/** A band round the hat in the side's colour. */
export const band = (r = 0.35, y = BROW, h = 0.06): Part => turned([[r, 0], [r, h]], WHITE, [0, y, -0.01], TEAM);
/** A cloth tied round the brow, its knot and tails behind. */
export const browBand = (color: string, more: typeof TEAM | object = {}): Part[] => [
  turned([[0.325, 0], [0.325, 0.07]], color, [0, BROW, -0.01], more),
  ...pair((x) => [taper(0.05, 0.02, 0.08, 0.02, 0.18, color, x * 0.05, 0.5, -0.33, { rz: x * 16, ...more })]),
];
/** Hair over the crown, for heads that show it. */
export const mop = (color: string): Part => turned([[0.31, 0], [0.32, 0.07], [0.26, 0.16], [0.1, 0.22]], color, [0, 0.68, -0.015]);
/** Hair, or a cloth, falling close round the back and sides of the head; the face stays open. */
export const locks = (color: string, h = 0.26): Part => taper(0.5, 0.07, 0.58, 0.1, h, color, 0, 0.69 - h, -0.225);
const drape = (color: string, flare = 0): Part[] => [locks(color, 0.3), ...pair((x) => [taper(0.05, 0.22, 0.05, 0.32, 0.27, color, x * (0.3 + flare * 0.3), 0.42, -0.09)])];
/** A plait over each shoulder. */
const plaits = (color: string): Part[] => pair((x) => [taper(0.06, 0.06, 0.1, 0.1, 0.3, color, x * 0.27, 0.3, 0.06, { rz: x * 6 }), box(0.08, 0.035, 0.08, GOLD, x * 0.275, 0.33, 0.06)]);
/** A scarf over the hair, tied under the chin or behind, with a border. */
const scarf = (color: string, border: string, chin = true): Part[] => [
  ...bowl(color, border, 0.24), ...drape(color),
  ...(chin ? [box(0.3, 0.05, 0.05, color, 0, 0.42, 0.2), box(0.1, 0.08, 0.06, border, 0, 0.39, 0.22)] : []),
];
/** The starched edge of a bonnet. */
const frill = (): Part => turned([[0.36, 0], [0.43, 0.035], [0.33, 0.08]], CREAM, [0, 0.67, -0.01], { sides: 12 });
/** A soft cap: folded low on the head, or drawn up by `h`. */
export const softCap = (color: string, h = 0.2): Part => turned([[0.325, 0], [0.33, 0.09], [0.24, h * 0.75], [0.07, h]], color, [0, 0.69, -0.01]);
/** A felt cap ending in a point that falls to the back. */
export const fallingCap = (color: string): Part[] => [softCap(color, 0.24), taper(0.3, 0.26, 0.16, 0.14, 0.18, color, 0, 0.84, -0.04, { rx: -24 }), taper(0.16, 0.14, 0.05, 0.05, 0.16, color, 0, 0.99, -0.12, { rx: -72 })];
/** A hat with a brim of radius `r` and a crown `h` high. */
export const brimmed = (color: string, r: number, h: number, shade = color): Part[] => [
  turned([[r, 0], [r, 0.025], [0.3, 0.06]], color, [0, 0.69, -0.01], { sides: 12 }),
  turned([[0.29, 0], [0.26, h * 0.85], [0.17, h]], shade, [0, 0.72, -0.01]),
];
/** A cone of reed or bamboo, wide enough to shade the shoulders. */
export const coneHat = (color: string, r: number, h: number, shade: string): Part[] => [
  turned([[r, 0], [r * 0.96, 0.035]], shade, [0, 0.67, 0], { sides: 12 }),
  turned([[r * 0.97, 0], [r * 0.5, h * 0.55], [0.03, h]], color, [0, 0.7, 0], { sides: 12 }),
];
/** A fur brim round the head. */
export const furBrim = (color: string, h = 0.15): Part => turned([[0.34, 0], [0.41, h * 0.45], [0.36, h]], color, [0, 0.66, -0.01]);
/** A hood drawn close, its tail hanging behind. */
export const hood = (color: string): Part[] => [...bowl(color, color, 0.26), ...drape(color, 0.04), taper(0.4, 0.4, 0.13, 0.12, 0.2, color, 0, 0.82, -0.05, { rx: -22 }), taper(0.13, 0.12, 0.04, 0.04, 0.2, color, 0, 0.99, -0.13, { rx: -80 })];
/** A cloth wound round a cap. */
export const wound = (cloth: string, cap: string, r = 0.39): Part[] => [
  turned([[0.33, 0], [r, 0.05], [r, 0.12], [0.31, 0.18]], cloth, [0, 0.66, -0.01], { sides: 12 }),
  turned([[0.3, 0], [0.26, 0.12], [0.17, 0.17]], cap, [0, 0.8, -0.01]),
];
/** A topknot tied with a ribbon. */
export const topknot = (ribbon: string): Part[] => [turned([[0.11, 0], [0.11, 0.03]], ribbon, [0, 0.83, -0.06], { sides: 8 }), turned([[0.06, 0], [0.1, 0.06], [0.04, 0.14]], BLACK, [0, 0.85, -0.06], { sides: 8 })];
export const moustache = (color: string): Part[] => pair((x) => [box(0.13, 0.05, 0.05, color, x * 0.07, 0.49, 0.22, { rz: -x * 14 })]);

/** A mob cap: gathered linen puffed over the hair, its frill standing round the face, a ribbon in the side's colour. */
const mobCap = (hair: string): Part[] => [
  ...drape(hair).slice(0, 1), turned([[0.33, 0], [0.37, 0.05], [0.36, 0.16], [0.26, 0.25], [0.08, 0.29]], CREAM, [0, 0.7, -0.03], { sides: 12 }), turned([[0.35, 0], [0.45, 0.03], [0.35, 0.07]], CREAM, [0, 0.665, -0.01], { sides: 12 }), band(0.375, 0.72, 0.05),
  box(0.16, 0.08, 0.05, WHITE, 0, 0.72, 0.37, TEAM),
];
/** Hair dressed high, with flowers or combs in it. */
const dressed = (color: string): Part[] => [mop(color), locks(color), turned([[0.2, 0], [0.25, 0.07], [0.21, 0.16], [0.08, 0.2]], color, [0, 0.85, -0.05], { sides: 10 })];
/** The upright crescent of a northern headdress, facing the front. */
const halfMoon = (color: string, r: number, z: number): Part[] => {
  const row = Array.from({ length: 11 }, (_, i): readonly [number, number, number] => [Math.cos((i * Math.PI) / 10) * r, Math.sin((i * Math.PI) / 10) * r * 1.08, 0]);
  return [{ loft: [row], cap: true, color, p: [0, 0.66, z] }, { loft: [[...row].reverse()], cap: true, color, p: [0, 0.66, z - 0.012] }];
};
const flower = (color: string, x: number, y: number, z: number): Part[] => [turned([[0.03, 0], [0.075, 0.025], [0.055, 0.05]], color, [x, y, z], { sides: 6, rx: 40 }), turned([[0.03, 0], [0.02, 0.03]], GOLD, [x, y + 0.03, z + 0.025], { sides: 5, rx: 40 })];

/* ------------------------------------------------------------------- bodies */

/** The tunic in the side's colour, belted, its skirts `long` with a hem. */
export const tunic = (hem: string, belt: string, long = 0.13): Part[] => [
  taper(0.44, 0.36, 0.4, 0.32, 0.23, WHITE, 0, 0.215, -0.03, TEAM),
  box(0.455, 0.05, 0.375, belt, 0, 0.205, -0.03),
  { lathe: [[0.3, 0], [0.235, long]], sides: 8, color: WHITE, team: true, open: true, p: [0, 0.23 - long, -0.03] },
  skirts(hem, hem, long)[1]!,
];
/** An apron down the front. */
const apron = (color: string, bib = true): Part[] => [taper(0.32, 0.03, 0.25, 0.03, 0.17, color, 0, 0.07, 0.262, { rx: -25 }), ...(bib ? [box(0.26, 0.17, 0.025, color, 0, 0.24, 0.165)] : [])];
/** An open waistcoat: two fronts and a back over the tunic. */
const vest = (color: string, trim: string): Part[] => [...pair((x) => [box(0.13, 0.225, 0.385, color, x * 0.17, 0.215, -0.03), box(0.02, 0.225, 0.02, trim, x * 0.1, 0.215, 0.163)]), box(0.4, 0.225, 0.03, color, 0, 0.215, -0.215)];
/** A broad sash with its ends hanging at the side. */
export const sash = (color: string): Part[] => [box(0.47, 0.085, 0.39, color, 0, 0.19, -0.03), taper(0.12, 0.03, 0.08, 0.03, 0.15, color, 0.14, 0.06, 0.19)];
/** A collar of fur or wool on the shoulders. */
export const collar = (color: string): Part => taper(0.52, 0.42, 0.38, 0.3, 0.08, color, 0, 0.39, -0.03);
/** The short cape of a hood. */
const cape = (color: string): Part => ({ lathe: [[0.34, 0], [0.31, 0.07], [0.2, 0.16]], sides: 10, color, p: [0, 0.3, -0.02] });
/** One side of a coat crossed over the other. */
export const crossed = (trim: string): Part[] => pair((x) => [box(0.05, 0.25, 0.02, trim, x * 0.06, 0.23, 0.155 + (x > 0 ? 0.012 : 0), { rz: x * 32 })]);
/** A long working coat hanging open over a waistcoat, with buttons. */
const openCoat = (coat: string, waistcoat: string): Part[] => [...pair((x) => [box(0.15, 0.235, 0.395, coat, x * 0.17, 0.21, -0.03), taper(0.17, 0.05, 0.13, 0.05, 0.2, coat, x * 0.17, 0.04, 0.19, { rx: -16, rz: x * -4 }), ...[0.25, 0.32, 0.39].map((y) => box(0.025, 0.025, 0.02, GOLD, x * 0.115, y, 0.17))]), box(0.42, 0.235, 0.03, coat, 0, 0.21, -0.22), taper(0.52, 0.04, 0.4, 0.04, 0.2, coat, 0, 0.03, -0.27, { rx: 14 }), box(0.17, 0.22, 0.02, waistcoat, 0, 0.215, 0.155)];
/** An embroidered strip down the chest and round the hem. */
const stitched = (color: string): Part[] => [box(0.08, 0.2, 0.02, color, 0.03, 0.235, 0.16)];

/* -------------------------------------------------------------------- looks */

interface WorkerLook {
  readonly skin: Skin;
  /** A man's headgear, and whether the face under it is the bearded one. */
  readonly man: Dress;
  readonly bearded?: boolean;
  /** The kit's own hair shows instead of being pressed flat under a hat. */
  readonly ownHair?: boolean;
  readonly woman: Dress;
  readonly body: Dress;
  /** Cloth of the sleeves; bare arms without it. */
  readonly sleeves?: string;
  readonly legs: string;
}

/** Looks per nation id, one per age. */
export const WORKER_LOOKS: Readonly<Record<string, readonly WorkerLook[]>> = {
  // Wool and a brow band, a falling felt cap, hood and cape, flat cap and apron.
  england: [
    { skin: 'fair', man: [mop(AUBURN), ...browBand(LEATHER), locks(AUBURN), beard(AUBURN, 0.13)], woman: [mop(AUBURN), ...browBand(WHITE, TEAM), ...plaits(AUBURN)], body: [...tunic(MOSS, LEATHER), collar(FUR)], legs: LEATHER },
    { skin: 'fair', man: [...fallingCap(MOSS), band()], woman: scarf(LINEN, CREAM), body: [...tunic(LINEN, LEATHER, 0.15), ...stitched(LINEN)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: hood(MOSS), woman: [...scarf(CREAM, CREAM), band(0.35, 0.71, 0.04)], body: [...tunic(LEATHER, LEATHER, 0.15), cape(MOSS)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: [turned([[0.33, 0], [0.46, 0.06], [0.45, 0.11], [0.2, 0.17]], FELT, [0, 0.69, -0.02], { sides: 12, rz: 5 }), band()], woman: [...scarf(CREAM, CREAM, false), frill(), band(0.34, 0.75, 0.05)], body: [...tunic(LINEN, LEATHER, 0.15), ...apron(LINEN), collar(CREAM)], sleeves: LINEN, legs: SLATE },
    { skin: 'fair', man: [...tricorn('#6b4a30', '#8a6238', { r: 0.5 }), ...cockade(0.19, 0.78, 0.24, 40), locks(AUBURN)], woman: mobCap(AUBURN), body: [...tunic(LINEN, LEATHER, 0.17), ...openCoat('#7a5a3c', LINEN)], sleeves: '#7a5a3c', legs: CREAM },
  ],
  // Steppe cap of fur, tall felt cap, wound cloth, red cap with a cloth round it and a broad sash.
  turkiye: [
    { skin: 'fair', man: [furBrim(DARK_FUR), softCap(MADDER, 0.2), ...moustache(DARK_FUR)], woman: [mop(DARK_FUR), ...browBand(MADDER), ...plaits(DARK_FUR)], body: [...tunic(FUR, LEATHER), collar(DARK_FUR)], legs: LEATHER },
    { skin: 'fair', man: [turned([[0.33, 0], [0.31, 0.16], [0.24, 0.32], [0.1, 0.4]], CREAM, [0, 0.69, -0.01]), band(), ...moustache(DARK_FUR)], woman: scarf(OCHRE, CREAM), body: [...tunic(OCHRE, LEATHER, 0.15), ...crossed(OCHRE)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: [...wound(CREAM, MADDER), ...moustache(DARK_FUR)], woman: [...scarf(CREAM, MADDER), band(0.36, 0.73, 0.04)], body: [...tunic(CREAM, MADDER, 0.15), ...sash(MADDER)], sleeves: CREAM, legs: INDIGO },
    { skin: 'fair', man: [turned([[0.31, 0], [0.26, 0.26]], MADDER, [0, 0.7, -0.01]), turned([[0.33, 0], [0.37, 0.05], [0.33, 0.1]], OCHRE, [0, 0.67, -0.01], { sides: 12 }), taper(0.03, 0.03, 0.08, 0.06, 0.2, BLACK, 0.12, 0.78, -0.22), ...moustache(BLACK)], woman: [...scarf(MADDER, GOLD), ...plaits(DARK_FUR).slice(0, 1)], body: [...tunic(GOLD, MADDER, 0.11), ...vest(INDIGO, GOLD), ...sash(MADDER)], sleeves: CREAM, legs: SLATE },
    { skin: 'fair', man: [turned([[0.33, 0], [0.4, 0.05], [0.4, 0.13], [0.3, 0.2]], '#efe4c8', [0, 0.66, -0.01], { sides: 12 }), turned([[0.3, 0], [0.3, 0.12], [0.22, 0.22], [0.1, 0.25]], '#3f7a5a', [0, 0.8, -0.01]), band(0.41, 0.7, 0.04), ...moustache(BLACK)], woman: [locks(DARK_FUR), turned([[0.32, 0], [0.31, 0.1], [0.27, 0.24], [0.1, 0.27]], '#c9527a', [0, 0.69, -0.02]), turned([[0.335, 0], [0.33, 0.055]], GOLD, [0, 0.69, -0.02]), ...flower('#c9302c', 0.2, 0.86, 0.2), taper(0.56, 0.06, 0.62, 0.05, 0.4, CREAM, 0, 0.42, -0.31, { rx: 6 })], body: [...tunic('#e8c25a', MADDER, 0.2), ...vest('#e8c25a', MADDER), ...sash(MADDER), collar('#e8c25a')], sleeves: CREAM, legs: MADDER },
  ],
  // Long fair hair and a torc, pointed traveller's hood, straw hat over a coif, beret.
  france: [
    { skin: 'fair', man: [mop(OCHRE), locks(OCHRE), ...moustache(OCHRE), ...browBand(WHITE, TEAM)], woman: [mop(OCHRE), ...browBand(CREAM), ...plaits(OCHRE)], body: [...tunic(OCHRE, LEATHER), turned([[0.2, 0], [0.2, 0.045]], BRONZE, [0, 0.41, -0.02])], legs: MOSS },
    { skin: 'fair', man: [...bowl(OCHRE, OCHRE, 0.24), taper(0.36, 0.34, 0.04, 0.04, 0.3, OCHRE, 0, 0.86, -0.05, { rx: -18 }), ...drape(OCHRE, 0.04)], woman: scarf(CREAM, OCHRE), body: [...tunic(CREAM, LEATHER, 0.15), cape(OCHRE)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: [...drape(CREAM), ...brimmed(STRAW, 0.5, 0.2), band(0.3, 0.74, 0.05)], woman: [...scarf(CREAM, OCHRE, false), turned([[0.2, 0], [0.17, 0.1], [0.05, 0.14]], CREAM, [0, 0.82, -0.16])], body: [...tunic(CREAM, LEATHER, 0.15), ...apron(CREAM, false)], sleeves: INDIGO, legs: FELT },
    { skin: 'fair', man: [turned([[0.32, 0], [0.47, 0.07], [0.45, 0.13], [0.15, 0.17]], INDIGO, [0.04, 0.69, -0.03], { sides: 12, rz: -11 }), box(0.03, 0.07, 0.03, INDIGO, 0.07, 0.85, -0.03), ...moustache(LEATHER)], woman: [...scarf(CREAM, CREAM, false), frill(), turned([[0.33, 0], [0.32, 0.06]], INDIGO, [0, 0.745, -0.01])], body: [...tunic(CREAM, LEATHER, 0.14), ...vest(INDIGO, CREAM), ...apron(CREAM, false)], sleeves: CREAM, legs: SLATE },
    { skin: 'fair', man: [...brimmed('#4a4038', 0.46, 0.19), band(0.31, 0.74, 0.055), taper(0.12, 0.16, 0.3, 0.05, 0.1, '#4a4038', 0, 0.7, 0.4, { rx: -40 }), locks('#4a2f1e'), box(0.13, 0.12, 0.09, '#4a2f1e', 0, 0.38, -0.3)], woman: [...dressed('#a5713a'), ...[-0.2, -0.1, 0, 0.1, 0.2].map((x) => taper(0.1, 0.03, 0.125, 0.03, 0.33 - Math.abs(x) * 0.5, CREAM, x, 0.86, 0.12 - Math.abs(x) * 0.15, { rz: -x * 70, rx: -8 })), box(0.16, 0.09, 0.06, WHITE, 0, 0.86, 0.17, TEAM), box(0.44, 0.045, 0.05, CREAM, 0, 0.84, 0.13)], body: [...tunic('#e6d6b0', LEATHER, 0.18), ...openCoat('#5f7f96', '#e6d6b0'), ...apron(CREAM, false)], sleeves: '#5f7f96', legs: CREAM },
  ],
  // Knotted hair and a pelt, fur cap, red hood, green felt with a feather and a leather apron.
  germany: [
    { skin: 'fair', bearded: true, man: [mop('#b98a4a'), turned([[0.05, 0], [0.11, 0.06], [0.04, 0.13]], '#b98a4a', [-0.24, 0.8, 0.02], { sides: 8, rz: 35 }), locks('#b98a4a')], woman: [mop('#b98a4a'), ...browBand(WHITE, TEAM), ...plaits('#b98a4a')], body: [...tunic(DARK_FUR, LEATHER), collar(GREY_WOOL), taper(0.5, 0.05, 0.42, 0.05, 0.26, GREY_WOOL, 0, 0.15, -0.25, { rx: 8 })], legs: LEATHER },
    { skin: 'fair', bearded: true, man: [furBrim(FUR, 0.17), softCap(FELT, 0.2)], woman: scarf(GREY_WOOL, CREAM), body: [...tunic(GREY_WOOL, LEATHER, 0.14), collar(FUR)], sleeves: GREY_WOOL, legs: LEATHER },
    { skin: 'fair', man: hood(MADDER), woman: [...scarf(CREAM, MADDER, false), ...plaits('#b98a4a')], body: [...tunic(BLACK, LEATHER, 0.14), cape(MADDER)], sleeves: LINEN, legs: SLATE },
    { skin: 'fair', man: [...brimmed(MOSS, 0.42, 0.24), band(0.3, 0.74, 0.05), feather(0.27, 0.76, 0.02, 0.3, CREAM, -14, -24), ...moustache('#7a4a26')], woman: [...plaits('#b98a4a'), ...brimmed(STRAW, 0.46, 0.17), band(0.3, 0.74, 0.05)], body: [...tunic(CREAM, LEATHER, 0.13), ...apron(LEATHER), ...pair((x) => [box(0.04, 0.24, 0.38, LEATHER, x * 0.12, 0.215, -0.03)])], sleeves: CREAM, legs: FELT },
    { skin: 'fair', man: [turned([[0.5, 0], [0.5, 0.03], [0.32, 0.05]], FELT_BLACK, [0, 0.69, -0.01], { sides: 12 }), turned([[0.31, 0], [0.33, 0.13], [0.3, 0.15]], FELT_BLACK, [0, 0.71, -0.01]), band(0.325, 0.73, 0.06), locks('#7a4a26'), ...moustache('#7a4a26')], woman: [...plaits('#b98a4a'), locks('#b98a4a'), turned([[0.45, 0], [0.45, 0.025], [0.3, 0.05], [0.28, 0.13], [0, 0.15]], CREAM, [0, 0.69, -0.01], { sides: 12 }), ...[[0, 0.13], [0.2, 0.02], [-0.2, 0.02], [0.12, -0.18], [-0.12, -0.18], [0, -0.03]].map(([x, z], i) => turned([[0.05, 0], [0.105, 0.045], [0.09, 0.11], [0.03, 0.14]], '#c9302c', [x!, i === 5 ? 0.84 : 0.8, z!], { sides: 7 }))], body: [...tunic(CREAM, LEATHER, 0.17), ...vest('#a8322a', GOLD), ...apron('#3f5a4a', false)], sleeves: CREAM, legs: BLACK },
  ],
  // Fur cap with ear flaps, pointed felt, upturned blue brim, red crown on fox fur; a long coat and a bright sash.
  mongolia: [
    { skin: 'tan', man: [furBrim(FUR, 0.17), softCap(FELT, 0.2), ...pair((x) => [taper(0.06, 0.16, 0.08, 0.24, 0.28, FUR, x * 0.34, 0.42, -0.02)])], woman: [mop(BLACK), ...browBand(OCHRE), ...plaits(BLACK)], body: [...tunic(FUR, LEATHER, 0.17), collar(FUR)], sleeves: FELT, legs: LEATHER },
    { skin: 'tan', man: [furBrim(DARK_FUR, 0.13), turned([[0.32, 0], [0.22, 0.17], [0.03, 0.36]], CREAM, [0, 0.75, -0.01]), ...moustache(BLACK)], woman: [furBrim(CREAM, 0.12), softCap(MADDER, 0.2), ...plaits(BLACK)], body: [...tunic(DARK_FUR, OCHRE, 0.17), ...crossed(DARK_FUR)], sleeves: FELT, legs: LEATHER },
    { skin: 'tan', man: [turned([[0.33, 0], [0.42, 0.14], [0.4, 0.16], [0.31, 0.06]], INDIGO, [0, 0.68, -0.01]), turned([[0.32, 0], [0.2, 0.17], [0.03, 0.3]], '#4f7fb0', [0, 0.76, -0.01]), turned([[0.04, 0], [0.04, 0.06]], MADDER, [0, 1.04, -0.01], { sides: 6 }), ...moustache(BLACK)], woman: [...plaits(BLACK), band(0.335), turned([[0.33, 0], [0.31, 0.09], [0.15, 0.14], [0.12, 0.26], [0.17, 0.32]], MADDER, [0, 0.72, -0.02])], body: [...tunic(INDIGO, OCHRE, 0.18), ...crossed(INDIGO), ...sash(OCHRE)], sleeves: INDIGO, legs: LEATHER },
    { skin: 'tan', man: [furBrim('#b5652f', 0.2), turned([[0.35, 0], [0.24, 0.12], [0.05, 0.2]], MADDER, [0, 0.83, -0.01]), turned([[0.05, 0], [0.02, 0.07]], GOLD, [0, 1.01, -0.01], { sides: 6 }), ...moustache(BLACK)], woman: [furBrim(CREAM, 0.16), turned([[0.35, 0], [0.22, 0.12], [0.05, 0.18]], '#4f7fb0', [0, 0.8, -0.01]), ...plaits(BLACK)], body: [...tunic(GOLD, OCHRE, 0.19), ...crossed(GOLD), ...sash(OCHRE)], sleeves: MADDER, legs: SLATE },
    { skin: 'tan', man: [turned([[0.33, 0], [0.42, 0.05], [0.44, 0.17]], DARK_FUR, [0, 0.67, -0.01], { sides: 12 }), turned([[0.37, 0], [0.24, 0.16], [0.05, 0.36], [0, 0.38]], '#2f6fa8', [0, 0.77, -0.01]), turned([[0.03, 0], [0.09, 0.03], [0.05, 0.1]], MADDER, [0, 1.12, -0.01], { sides: 7 }), taper(0.09, 0.06, 0.1, 0.07, 0.32, BLACK, 0, 0.24, -0.29), ...moustache(BLACK)], woman: [turned([[0.33, 0], [0.31, 0.1], [0.18, 0.17], [0.06, 0.2]], '#4f8a9a', [0, 0.69, -0.02]), band(0.34, 0.68, 0.05), ...pair((x) => [box(0.26, 0.07, 0.3, BLACK, x * 0.4, 0.66, -0.05, { rz: -x * 20 }), taper(0.06, 0.16, 0.075, 0.3, 0.3, BLACK, x * 0.505, 0.35, -0.05), ...[0.38, 0.47, 0.56].map((y) => box(0.09, 0.03, 0.17 + (y - 0.35) * 0.45, GOLD, x * 0.505, y, -0.05)), taper(0.05, 0.05, 0.02, 0.02, 0.12, MADDER, x * 0.505, 0.24, -0.05)])], body: [...tunic(GOLD, OCHRE, 0.2), ...vest(INDIGO, GOLD), ...sash(OCHRE)], sleeves: '#4f7fb0', legs: BLACK },
  ],
  // Topknot and a hemp jacket, square head cloth, black cap with two tails, wide cone of bamboo.
  china: [
    { skin: 'tan', ownHair: true, man: [...topknot(MADDER), ...browBand(LINEN)], woman: [...topknot(OCHRE), ...browBand(WHITE, TEAM), locks(BLACK)], body: [...tunic(LINEN, LEATHER, 0.14), ...crossed(LINEN)], legs: FELT },
    { skin: 'tan', ownHair: true, man: [box(0.62, 0.12, 0.56, SLATE, 0, 0.67, -0.01), taper(0.5, 0.46, 0.34, 0.34, 0.15, SLATE, 0, 0.78, -0.03), band(0.385, 0.69, 0.04)], woman: [...topknot(GOLD), box(0.6, 0.1, 0.5, '#4f8a6a', 0, 0.74, -0.06), locks(BLACK)], body: [...tunic(SLATE, MADDER, 0.16), ...crossed(SLATE)], sleeves: LINEN, legs: SLATE },
    { skin: 'tan', man: [softCap(BLACK, 0.17), taper(0.36, 0.2, 0.3, 0.16, 0.14, BLACK, 0, 0.83, -0.12), ...pair((x) => [box(0.3, 0.035, 0.05, BLACK, x * 0.36, 0.72, -0.26, { rz: -x * 14 })])], woman: [...scarf('#4f8a6a', CREAM, false), ...topknot(CREAM)], body: [...tunic(CREAM, '#4f8a6a', 0.17), ...crossed(CREAM), ...sash('#4f8a6a')], sleeves: CREAM, legs: SLATE },
    { skin: 'tan', man: [...coneHat(STRAW, 0.56, 0.32, REED), beard(BLACK, 0.12)], woman: [...coneHat(STRAW, 0.5, 0.26, REED), ...scarf(MADDER, MADDER).slice(2)], body: [...tunic(INDIGO, LEATHER, 0.13), ...vest(INDIGO, CREAM)], sleeves: INDIGO, legs: INDIGO },
    { skin: 'tan', man: [turned([[0.5, 0], [0.42, 0.06], [0.22, 0.2], [0.05, 0.3]], '#e6d29a', [0, 0.68, 0], { sides: 14 }), turned([[0.515, 0], [0.505, 0.03]], '#a07c40', [0, 0.665, 0], { sides: 14 }), turned([[0.03, 0], [0.1, 0.05], [0.07, 0.12]], MADDER, [0, 0.93, 0], { sides: 7 }), taper(0.06, 0.06, 0.08, 0.07, 0.42, BLACK, 0, 0.1, -0.3, { rx: -4 }), box(0.085, 0.05, 0.085, MADDER, 0, 0.12, -0.29)], woman: [mop(BLACK), locks(BLACK), taper(0.56, 0.12, 0.62, 0.1, 0.13, BLACK, 0, 0.86, -0.08), box(0.64, 0.05, 0.06, INDIGO, 0, 0.9, -0.08), ...flower('#d8527a', 0, 0.96, 0.0), ...flower('#e8c25a', 0.23, 0.93, -0.02), ...flower('#d8527a', -0.23, 0.93, -0.02), taper(0.03, 0.02, 0.05, 0.02, 0.18, MADDER, 0.31, 0.7, -0.05)], body: [...tunic(INDIGO, LEATHER, 0.2), ...vest('#3f4f86', GOLD), ...[0.25, 0.31, 0.37].map((y) => box(0.13, 0.022, 0.02, GOLD, 0, y, 0.166))], sleeves: INDIGO, legs: SLATE },
  ],
  // Side loops of hair, soft black cap, knotted towel, broad sedge hat and a straw cape.
  japan: [
    { skin: 'tan', ownHair: true, man: [...browBand(CREAM), ...pair((x) => [turned([[0.05, 0], [0.09, 0.07], [0.09, 0.16], [0.04, 0.22]], BLACK, [x * 0.35, 0.46, 0], { sides: 8 })])], woman: [...browBand(MADDER), locks(BLACK), taper(0.3, 0.08, 0.5, 0.1, 0.22, BLACK, 0, 0.22, -0.28)], body: [...tunic(CREAM, MADDER, 0.14), ...crossed(CREAM)], legs: LINEN },
    { skin: 'tan', man: [taper(0.5, 0.46, 0.3, 0.34, 0.2, BLACK, 0, 0.76, -0.02), taper(0.3, 0.34, 0.1, 0.2, 0.16, BLACK, 0, 0.94, -0.08, { rx: -35 }), box(0.64, 0.045, 0.5, CREAM, 0, 0.73, 0)], woman: [locks(BLACK), ...scarf(CREAM, INDIGO, false).slice(0, 2), taper(0.26, 0.08, 0.5, 0.1, 0.22, BLACK, 0, 0.22, -0.28)], body: [...tunic(INDIGO, CREAM, 0.15), ...crossed(CREAM)], sleeves: LINEN, legs: INDIGO },
    { skin: 'tan', ownHair: true, man: [...browBand(WHITE, TEAM), ...topknot(CREAM), box(0.12, 0.09, 0.07, WHITE, 0.2, 0.68, 0.29, { ry: 35, ...TEAM })], woman: [...scarf(INDIGO, CREAM, false), locks(BLACK)], body: [...tunic(INDIGO, INDIGO, 0.14), ...crossed(CREAM), ...apron(INDIGO, false)], sleeves: INDIGO, legs: SLATE },
    { skin: 'tan', man: [turned([[0.54, 0], [0.55, 0.04], [0.42, 0.16], [0.2, 0.23], [0.05, 0.25]], REED, [0, 0.67, 0], { sides: 12 }), turned([[0.43, 0], [0.42, 0.02]], FELT, [0, 0.835, 0], { sides: 12 })], woman: [turned([[0.46, 0], [0.47, 0.04], [0.3, 0.15], [0.05, 0.21]], REED, [0, 0.69, 0], { sides: 12 }), ...scarf(CREAM, CREAM).slice(2)], body: [...tunic(INDIGO, CREAM, 0.12), { lathe: [[0.4, 0], [0.33, 0.1], [0.2, 0.2]], sides: 10, color: STRAW, p: [0, 0.26, -0.04] }], sleeves: INDIGO, legs: INDIGO },
    { skin: 'tan', ownHair: true, man: [taper(0.1, 0.34, 0.08, 0.28, 0.07, BLACK, 0, 0.83, -0.04), taper(0.09, 0.08, 0.12, 0.1, 0.13, BLACK, 0, 0.84, 0.13, { rx: 72 }), box(0.11, 0.05, 0.05, CREAM, 0, 0.87, -0.1), ...browBand(WHITE, TEAM)], woman: [mop(BLACK), turned([[0.14, 0], [0.24, 0.07], [0.2, 0.17], [0.05, 0.2]], BLACK, [0, 0.84, -0.12], { sides: 9 }), ...pair((x) => [taper(0.1, 0.26, 0.18, 0.32, 0.2, BLACK, x * 0.3, 0.52, -0.04, { rz: -x * 18 }), box(0.36, 0.028, 0.028, GOLD, x * 0.24, 0.93, -0.1, { rz: x * 14 })]), box(0.3, 0.09, 0.04, '#b5392c', 0, 0.88, 0.02, { rx: -20 }), ...flower('#efb3c4', 0.22, 0.83, 0.17), box(0.12, 0.13, 0.08, CREAM, 0, 0.92, -0.26)], body: [...tunic('#e9e2d2', MADDER, 0.2), ...crossed('#e9e2d2'), box(0.48, 0.13, 0.4, '#b5392c', 0, 0.17, -0.03), box(0.485, 0.03, 0.405, GOLD, 0, 0.22, -0.03), box(0.28, 0.2, 0.1, '#b5392c', 0, 0.16, -0.27)], sleeves: '#5a6a9a', legs: INDIGO },
  ],
  // Linen and long hair, pointed felt, red cap edged with fur, ear-flapped fur hat; a red border on everything.
  russia: [
    { skin: 'fair', man: [mop('#b98a4a'), locks('#b98a4a'), ...browBand(MADDER), beard('#b98a4a', 0.16)], woman: [mop('#b98a4a'), ...browBand(MADDER), ...plaits('#b98a4a')], body: [...tunic(MADDER, LEATHER, 0.16), ...stitched(MADDER)], sleeves: LINEN, legs: LINEN },
    { skin: 'fair', man: [turned([[0.34, 0], [0.31, 0.12], [0.18, 0.28], [0.06, 0.36]], GREY_WOOL, [0, 0.69, -0.01]), band(), beard('#8a5a2c', 0.18)], woman: scarf(LINEN, MADDER), body: [...tunic(MADDER, MADDER, 0.17), ...stitched(CREAM)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: [furBrim(DARK_FUR, 0.14), softCap(MADDER, 0.22), beard('#a86a34', 0.2)], woman: [...drape(CREAM), turned([[0.32, 0], [0.32, 0.05]], GOLD, [0, 0.68, -0.01]), taper(0.62, 0.05, 0.66, 0.04, 0.12, MADDER, 0, 0.69, 0.27), taper(0.66, 0.04, 0.2, 0.04, 0.14, MADDER, 0, 0.81, 0.27), box(0.1, 0.1, 0.03, GOLD, 0, 0.76, 0.295, { rz: 45 }), turned([[0.31, 0], [0.22, 0.17]], CREAM, [0, 0.7, -0.03])], body: [...tunic(GOLD, LEATHER, 0.18), ...stitched(GOLD), collar(DARK_FUR)], sleeves: LINEN, legs: FELT },
    { skin: 'fair', man: [turned([[0.35, 0], [0.38, 0.2], [0.3, 0.25]], DARK_FUR, [0, 0.67, -0.01]), taper(0.46, 0.06, 0.4, 0.06, 0.17, FUR, 0, 0.7, 0.35), ...pair((x) => [box(0.07, 0.2, 0.28, DARK_FUR, x * 0.35, 0.56, -0.04)]), beard('#5a3a22', 0.22)], woman: [...scarf(MADDER, GOLD), ...[-0.14, 0, 0.14].map((x) => box(0.05, 0.05, 0.03, CREAM, x, 0.78, 0.29, { rz: 45 }))], body: [...tunic(MADDER, LEATHER, 0.19), ...stitched(CREAM), collar(FUR)], sleeves: GREY_WOOL, legs: SLATE },
    { skin: 'fair', man: [turned([[0.33, 0], [0.36, 0.06], [0.33, 0.16], [0.2, 0.22], [0, 0.23]], '#7a4f34', [0, 0.69, -0.01]), taper(0.5, 0.05, 0.42, 0.05, 0.16, DARK_FUR, 0, 0.69, 0.33, { rx: -10 }), ...pair((x) => [box(0.06, 0.22, 0.34, DARK_FUR, x * 0.345, 0.55, -0.02), taper(0.06, 0.12, 0.05, 0.05, 0.1, DARK_FUR, x * 0.345, 0.55, 0.02, { rz: 180 })]), band(0.35, 0.72, 0.04), ...moustache('#5a3a22')], woman: [...drape(CREAM), turned([[0.32, 0], [0.24, 0.14]], CREAM, [0, 0.7, -0.05]), ...halfMoon(MADDER, 0.365, 0.3), ...halfMoon(GOLD, 0.41, 0.285), ...[-50, -25, 0, 25, 50].map((d) => { const a = (d * Math.PI) / 180; return box(0.06, 0.06, 0.02, CREAM, Math.sin(a) * 0.29, 0.7 + Math.cos(a) * 0.25, 0.312, { rz: 45 }); })], body: [...tunic(MADDER, MADDER, 0.21), ...openCoat('#4a5a4a', '#e6d6b0'), collar(DARK_FUR)], sleeves: '#4a5a4a', legs: LEATHER },
  ],
};

/* --------------------------------------------------------------------- rigs */

export const WORKER_PARTS = ['torso', 'head', 'head2', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;
const POSE = 'idle';
/** The kit character each limb is taken from: all are cut alike, so any limb fits any other. */
export const FACE = { fair: 'mini:character-male-d', tan: 'mini:character-male-f', dark: 'mini:character-female-a' } as const;
export const BEARDED = 'mini:character-male-b';
export const ARMS = { fair: 'mini:character-male-g', tan: 'mini:character-male-f', dark: 'mini:character-male-a' } as const;
export const BODY = 'mini:character-male-b';

function rig(nation: string, age: number, look: WorkerLook): Recipe[] {
  const limb = (part: (typeof WORKER_PARTS)[number], glb: string, dress: Dress, more: { dye?: string; flat?: number } = {}): Recipe[] => {
    const joint = part === 'head2' ? 'head' : part;
    const id = `worker:${nation}@${age}:${part}`;
    // Every limb turns about the same character's joints, so one set of tools fits every hand.
    const pivot = { glb: BODY, pose: POSE, joint, s: S };
    const under: Recipe = { id, pivot, parts: [{ glb, pose: POSE, s: S, joints: [joint], ...more }] };
    return dress.length > 0 ? [under, { id: `${id}+`, pivot, parts: dress }] : [under];
  };
  const sleeves = look.sleeves ?? BARE[look.skin];
  // Hair that stands above the brim would come through the hat.
  const under = look.ownHair ? {} : { flat: 0.78 };
  return [
    ...limb('torso', BODY, look.body),
    ...limb('head', look.bearded ? BEARDED : FACE[look.skin], look.man, under),
    ...limb('head2', FACE[look.skin], look.woman, under),
    ...limb('arm-left', ARMS[look.skin], [], { dye: sleeves }),
    ...limb('arm-right', ARMS[look.skin], [], { dye: sleeves }),
    ...limb('leg-left', BODY, [], { dye: look.legs }),
    ...limb('leg-right', BODY, [], { dye: look.legs }),
  ];
}

/* -------------------------------------------------------------------- tools */

const HAND: readonly [number, number, number] = [-0.37, 0.1, 0.06];
const HANDLE = '#7a5634';
/** What an age makes its tools of: the head's colour, and how much larger it grows. */
const METALS = [['#8f8a80', 1], [BRONZE, 1.05], ['#5a6067', 1.12], ['#b4bcc4', 1.2], ['#dbe3ea', 1.24]] as const;
const AGES = METALS.length;

/** At `forward` tiles along the handle and `up` above it. */
const at = (w: number, h: number, d: number, color: string, forward: number, up = 0, across = 0): Part => box(w, h, d, color, HAND[0] + across, HAND[1] + up, HAND[2] + forward);
/** Cord, an iron collar, or one of brass, where the head meets the handle. */
const binding = (age: number, forward: number): Part => at(0.06, 0.06, 0.06, age === 0 ? LINEN : age === 4 ? GOLD : '#3b3632', forward, -0.03);

/** The tools a citizen can hold (packages/render/src/work-motion.ts TOOLS), for each age: they point forward (+z) while the arm hangs. */
const TOOLS: Readonly<Record<string, (age: number) => Part[]>> = {
  // A cobble on a stick, then a mallet of wood, then iron, and a claw behind the head at last.
  hammer(age) {
    const k = METALS[age]![1];
    if (age === 4) return [at(0.042, 0.042, 0.36, '#a5532f', 0.14, -0.02), at(0.13, 0.1, 0.1, METALS[4][0], 0.31, -0.05, -0.03), at(0.03, 0.12, 0.12, METALS[4][0], 0.31, -0.06, -0.105), ...[-0.035, 0.035].map((d) => box(0.13, 0.03, 0.035, METALS[4][0], HAND[0] + 0.09, HAND[1] + 0.0, HAND[2] + 0.31 + d, { rz: -24 })), binding(4, 0.24)];
    return [at(0.04, 0.04, 0.34, HANDLE, 0.14, -0.02), age === 1 ? at(0.17, 0.12, 0.12, '#9a7448', 0.31, -0.06) : at(0.13 * k, 0.09 * k, 0.09 * k, age === 3 ? METALS[3][0] : age === 2 ? '#3b3632' : METALS[0][0], 0.31, -0.045), ...(age === 0 ? [binding(0, 0.25)] : [])];
  },
  axe(age) {
    const [metal, k] = METALS[age]!;
    return [at(0.04, 0.04, 0.6, HANDLE, 0.22, -0.02), at(0.035, 0.13 * k, 0.1 * k, metal, 0.5, -0.02), { ...taper(0.035, 0.11 * k, 0.015, 0.2 * k, 0.08 * k, metal, HAND[0], HAND[1] + 0.1 * k, HAND[2] + 0.5) }, binding(age, 0.5),
      // A poll behind the blade, and a painted grip.
      ...(age === 4 ? [at(0.05, 0.08, 0.1, METALS[2][0], 0.5, -0.09), at(0.05, 0.05, 0.16, '#a5532f', 0.02, -0.025)] : [])];
  },
  // An antler pick, then points of metal either side.
  pickaxe(age) {
    const [metal, k] = METALS[age]!;
    const head = age === 0 ? CREAM : metal;
    const point = (dir: 1 | -1): Part => taper(0.055, 0.06, 0.02, 0.02, 0.2 * k, head, HAND[0], HAND[1], HAND[2] + 0.46, { rx: dir > 0 ? -14 : 194 });
    return [at(0.04, 0.04, 0.52, HANDLE, 0.2, -0.02), point(-1), ...(age === 0 ? [] : [point(1)]), binding(age, 0.46), ...(age === 4 ? [at(0.05, 0.05, 0.16, '#a5532f', 0.02, -0.025)] : [])];
  },
  // A digging hoe of bone, then broader blades.
  hoe(age) {
    const [metal, k] = METALS[age]!;
    return [at(0.035, 0.035, 0.72, HANDLE, 0.3, -0.02), taper(0.15 * k, 0.03, 0.08, 0.03, 0.13 * k, age === 0 ? CREAM : metal, HAND[0], HAND[1] - 0.13 * k, HAND[2] + 0.65), binding(age, 0.64), ...(age === 4 ? [at(0.045, 0.045, 0.18, '#a5532f', 0.03, -0.025), taper(0.19, 0.02, 0.15, 0.02, 0.035, '#f2f6f8', HAND[0], HAND[1] - 0.18, HAND[2] + 0.65)] : [])];
  },
  // A clay tablet, a scroll, a bound book, a thick one with gilt corners, an atlas lying open.
  book(age) {
    const [x, y, z] = [0.12, 0.02, 0.12];
    if (age === 0) return [at(0.2, 0.035, 0.16, '#b9794a', z, y, x), ...[-0.05, 0, 0.05].map((d) => at(0.15, 0.008, 0.015, '#7a4a2c', z + d, y + 0.035, x))];
    if (age === 1) return [at(0.2, 0.012, 0.16, CREAM, z, y, x), ...[-1, 1].map((s) => at(0.24, 0.045, 0.045, OCHRE, z + s * 0.09, y - 0.01, x))];
    if (age === 4) {
      return [
        at(0.32, 0.02, 0.2, '#7c2f2a', z, y, x), ...[-1, 1].map((s) => at(0.14, 0.022, 0.18, '#f3ead0', z, y + 0.018, x + s * 0.075)), ...[-1, 1].map((s) => at(0.115, 0.006, 0.14, '#7fb3cf', z, y + 0.039, x + s * 0.075)),
        at(0.05, 0.008, 0.07, '#8fae5e', z - 0.015, y + 0.043, x - 0.085), at(0.035, 0.008, 0.045, '#cfae6a', z + 0.03, y + 0.043, x - 0.055), at(0.06, 0.008, 0.05, '#8fae5e', z + 0.025, y + 0.043, x + 0.085), at(0.03, 0.008, 0.05, '#cfae6a', z - 0.035, y + 0.043, x + 0.06), at(0.02, 0.05, 0.03, MADDER, z + 0.11, y - 0.02, x + 0.02),
      ];
    }
    const gilt = age === 3 ? [-1, 1].flatMap((s) => [-1, 1].map((t) => at(0.04, 0.036, 0.04, GOLD, z + t * 0.07, y - 0.002, x + s * 0.1))) : [];
    return [at(0.22, 0.03, 0.16, age === 3 ? INDIGO : '#8a3a2c', z, y, x), at(0.2, 0.014, 0.14, '#efe6cf', z, y + 0.03, x), ...gilt];
  },
};

/** The tools' names, as the renderer asks for them. */
export const WORKER_TOOLS = Object.keys(TOOLS);

/** 'worker:<nation>@<age>:<part>', 'worker:base' under everyone, and 'worker:tool-<tool>@<age>' on the right arm's joint. */
export const WORKERS: readonly Recipe[] = [
  { id: 'worker:base', parts: [{ disc: 0.46, color: WHITE, team: true }] },
  ...Object.entries(WORKER_LOOKS).flatMap(([nation, ages]) => ages.flatMap((look, age) => rig(nation, age, look))),
  ...Object.entries(TOOLS).flatMap(([name, make]) => Array.from({ length: AGES }, (_, age): Recipe => ({
    id: `worker:tool-${name}@${age}`, pivot: { glb: BODY, pose: POSE, joint: 'arm-right', s: S }, parts: make(age),
  }))),
];
