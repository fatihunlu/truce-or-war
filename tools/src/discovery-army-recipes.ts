/**
 * The armies of the Age of Discovery (decision 0086): every nation's Fusilier,
 * Skirmisher, Grenadier, Line Infantry, Hussar, Cuirassier and scout, and the
 * last form of each special unit. All of them carry powder but the guard who
 * keep to the old weapons; what tells the kinds apart from above is the hat
 * (low cap, round hat, tall mitre or bearskin, three corners, fur with a bag,
 * steel) and what is in the hands.
 *
 * Their levels add the same signs in the same order as in every age before
 * (army-gear.ts): shoulders, a ring of lace on the hat, a cape, gold, a plume.
 */
import { both, chestBand, cloak, forelock, pauldron, soldierLevels, type Gear, type Maker, type Outfit, type Side } from './army-gear.js';
import type { Part } from './asset-recipes.js';
import { STABLE, baggage, crinet, guidon, horsePlume } from './cavalry-recipes.js';
import { BRASS, BUFF, FELT_BLACK, POWDER, coat, cravat, crossBelts, cuffed, featherEdge, gorget, kaftan, kataginu, lyingPlume, palash, pointedBrim, queue } from './discovery-dress.js';
import {
  DARK_PLATE, bandolier, bearskin, breastStrap, breastplate, cocked, cone, dragoonHelmet, forkedRest, furCap, goldCloth, grenade, hanger, mirliton, mitred, powderHorn, roundHat, shabraque, standingPlume, travelling, trims, tufts, wing,
  type Hat,
} from './discovery-gear.js';
import { BLACK, BLADE, CREAM, DARK_FUR, FUR, GOLD, HAND, LEATHER, RED, STEEL, TEAM, WHITE, arc, blade, box, feather, frogs, lamellar, neckGuard, pair, pole, sabre, spired, taper, turned, wings } from './hero-recipes.js';
import { bridle, saddle } from './horse-recipes.js';
import { MAIL, bayonet, laced, over, tabard, topTassel, type Figure, type Nation } from './infantry-recipes.js';
import { bow, musket, quiver } from './soldier-recipes.js';
import { collar, coneHat, crossed, furBrim, locks, moustache, sash, tunic, wound } from './worker-recipes.js';

type Dress = readonly Part[];
const [X, Y, Z] = HAND;
const STRAW = '#cdb27a';
const GREEN = '#4f6b3a';
const GREY_FELT = '#8f8a80';
const OCHRE = '#c08a3a';
const FOX = '#b5652f';

/* ---------------------------------------------------------------- uniforms */

/** What a nation's soldiers have in common in this age. */
export interface Uniform {
  readonly legs: string;
  readonly sleeves: string;
  /** Coat, and what lies over it at the neck and the waist. */
  readonly coat: Dress;
  readonly over: Dress;
  /** The turned-back cuff, and the colour of the roll on the shoulder with its fringe. */
  readonly cuff: string;
  readonly wing: readonly [cloth: string, fringe: string];
}
const FACE_HAIR = moustache('#4a2f1e');
const chestDisc = (ground: string, edge: string): Part[] => [turned([[0.115, 0], [0.11, 0.02]], edge, [0, 0.325, 0.158], { rx: 90, sides: 10 }), turned([[0.09, 0], [0.085, 0.012]], ground, [0, 0.325, 0.172], { rx: 90, sides: 10 })];
/** A riding jacket over a long robe, edged in black. */
const jacket = (edge: string): Part[] => [taper(0.5, 0.405, 0.44, 0.35, 0.22, WHITE, 0, 0.225, -0.03, TEAM), box(0.505, 0.035, 0.41, edge, 0, 0.215, -0.03), box(0.035, 0.22, 0.02, edge, 0, 0.225, 0.158)];

const UNIFORMS: Readonly<Record<string, Uniform>> = {
  england: { legs: '#efe6d0', sleeves: '#efe6d0', coat: coat(BUFF, CREAM, 0.2, BUFF), over: [...cravat(BLACK), ...crossBelts(BUFF, BRASS)], cuff: BUFF, wing: [BUFF, CREAM] },
  turkiye: { legs: '#a8322a', sleeves: '#d8cdb4', coat: kaftan('#e8d8b0', '#e0b040'), over: [...sash('#b3302b'), ...bandolier('#8a4a2c', '#e0b040')], cuff: '#e0b040', wing: ['#b3302b', '#e0b040'] },
  france: { legs: CREAM, sleeves: CREAM, coat: coat('#3a55a0', CREAM, 0.2, '#efe6d0'), over: [...cravat(CREAM), ...crossBelts('#f2ebdb', BRASS)], cuff: '#2f4f9e', wing: ['#2f4f9e', CREAM] },
  germany: { legs: '#2f2f35', sleeves: '#efe6d0', coat: coat('#ead9a8', '#b3302b', 0.18, '#efe6d0'), over: [...cravat('#b3302b'), ...crossBelts('#f2ebdb', BRASS)], cuff: '#b3302b', wing: ['#b3302b', CREAM] },
  mongolia: { legs: '#5a4632', sleeves: '#2f5f86', coat: tunic('#d98a2b', '#d98a2b', 0.22), over: [...crossed('#d98a2b'), ...sash('#d98a2b'), collar(DARK_FUR), ...bandolier('#8a4a2c', CREAM)], cuff: '#d98a2b', wing: [DARK_FUR, '#d98a2b'] },
  china: { legs: '#2f3036', sleeves: '#33406b', coat: tunic('#b3302b', BLACK, 0.21), over: [...jacket(BLACK), ...bandolier('#33343a', CREAM), taper(0.07, 0.06, 0.09, 0.07, 0.4, BLACK, 0, 0.14, -0.31, { rx: 6 })], cuff: '#b3302b', wing: ['#33406b', '#e0b040'] },
  japan: { legs: '#33406b', sleeves: '#33406b', coat: tunic(CREAM, BLACK, 0.2), over: [...crossed(CREAM), ...sash('#33333a'), ...bandolier('#33333a', '#c9a24a')], cuff: CREAM, wing: ['#33333a', CREAM] },
  russia: { legs: '#33323a', sleeves: '#efe6d0', coat: coat('#b23a2c', '#e3c04a', 0.21, '#efe6d0'), over: [...cravat('#b23a2c'), ...crossBelts('#f2ebdb', BRASS)], cuff: '#b23a2c', wing: ['#b23a2c', '#e3c04a'] },
};

/* -------------------------------------------------------------------- hats */

type Kind = 'spearman' | 'archer' | 'swordsman' | 'musketeer' | 'light_cavalry' | 'heavy_cavalry' | 'scout';
/** A brim of fur turned up all round, a peaked crown of cloth in it. */
const upturned = (fur: string, crown: string, h: number, hair: Dress, more: Dress = []): Dress => [
  turned([[0.33, 0], [0.43, 0.05], [0.46, 0.18]], fur, [0, 0.66, -0.01], { sides: 12 }), turned([[0.45, 0], [0.34, -0.05]], fur, [0, 0.835, -0.01], { sides: 12, open: true }), turned([[0.38, 0], [0.24, h * 0.5], [0.05, h], [0, h + 0.01]], crown, [0, 0.77, -0.01]), turned([[0.03, 0], [0.09, 0.03], [0.04, 0.11]], RED, [0, 0.76 + h, -0.01], { sides: 7 }), ...hair, ...more,
];
/** A cloth cap, its full crown in the side's colour or its own, with flaps turned up all round and a higher one over the brow. */
const flapped = (cloth: string, edge: string, hair: Dress, crown?: string): Dress => [
  turned([[0.33, 0], [0.35, 0.14], [0.3, 0.24], [0.12, 0.29]], crown ?? WHITE, [0, 0.67, -0.01], crown ? {} : TEAM), turned([[0.345, 0], [0.38, 0.13]], cloth, [0, 0.66, -0.01], { open: true }), turned([[0.386, 0], [0.39, 0.026]], edge, [0, 0.782, -0.01], { open: true }),
  taper(0.4, 0.04, 0.24, 0.03, 0.27, cloth, 0, 0.67, 0.35, { rx: -9 }), taper(0.27, 0.035, 0.2, 0.03, 0.035, edge, 0, 0.93, 0.305, { rx: -9 }), ...hair,
];
/** Stripes round a turned shape, standing out from it. */
const stripes = (n: number, color: string, r: number, y: number, h: number, w = 0.05): Part[] => Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return box(w, h, 0.03, color, Math.sin(a) * r, y, -0.01 + Math.cos(a) * r, { ry: (a * 180) / Math.PI, rz: 18 }); });

const HATS: Readonly<Record<string, Partial<Record<Kind, Hat>>>> = {
  england: {
    spearman: mitred('#efe4c8', '#b3302b', 0.34, [locks('#8f4622')]), swordsman: mitred(WHITE, CREAM, 0.56, [locks('#8f4622')], { team: true }), musketeer: cocked(queue(POWDER), { r: 0.55 }),
    light_cavalry: dragoonHelmet(BLACK, '#b3302b', [locks('#8f4622')]), scout: cocked([locks('#8f4622')], { r: 0.5, color: '#4a3a2c' }),
    // A pot with a peak and a tail of plates.
    heavy_cavalry: { dress: [turned([[0.335, 0], [0.33, 0.1], [0.24, 0.24], [0.06, 0.31]], STEEL, [0, 0.68, -0.01]), ...over(0.31, -78, 78, 0.05, 0.025, '#8b939b'), taper(0.44, 0.2, 0.32, 0.16, 0.03, STEEL, 0, 0.68, 0.36, { rx: 8 }), ...laced(STEEL, '#8b939b'), ...pair((x) => [box(0.05, 0.22, 0.13, STEEL, x * 0.33, 0.45, 0.06)])], ...trims(0.34, 0.735, 1, { badge: 0.09 }) },
  },
  turkiye: {
    spearman: { dress: [...wound(CREAM, '#a8322a', 0.385), turned([[0.03, 0], [0.05, 0.03], [0.02, 0.1]], '#33406b', [0.05, 0.94, -0.06], { sides: 6 }), ...moustache(BLACK)], ...trims(0.385, 0.71, 0.99, { badge: 0.1 }) },
    archer: { dress: [turned([[0.32, 0], [0.31, 0.16], [0.22, 0.38], [0.07, 0.52]], GREY_FELT, [0, 0.7, -0.01]), turned([[0.33, 0], [0.4, 0.05], [0.4, 0.12], [0.33, 0.17]], '#b5382c', [0, 0.66, -0.01], { sides: 12 }), ...stripes(8, CREAM, 0.375, 0.67, 0.15), ...moustache(BLACK)], ...trims(0.32, 0.85, 1.21, { badge: 0.02 }) },
    swordsman: { dress: [turned([[0.33, 0], [0.32, 0.2], [0.28, 0.44], [0.2, 0.52], [0, 0.54]], OCHRE, [0, 0.68, -0.01]), turned([[0.34, 0], [0.39, 0.045], [0.385, 0.1], [0.33, 0.14]], CREAM, [0, 0.655, -0.01], { sides: 12 }), taper(0.2, 0.03, 0.14, 0.03, 0.26, BRASS, 0, 0.8, 0.315, { rx: -6 }), ...moustache(BLACK)], ...trims(0.325, 0.83, 1.21, { badge: 0.12 }) },
    light_cavalry: { dress: [turned([[0.34, 0], [0.37, 0.07], [0.33, 0.2], [0.2, 0.32], [0.05, 0.36]], '#d9a04a', [0, 0.66, -0.01]), ...[[0, 0.12], [51, 0.17], [103, 0.1], [154, 0.18], [206, 0.12], [257, 0.18], [309, 0.1], [25, 0.25], [150, 0.27], [270, 0.26]].map(([d, h]) => { const a = (d! * Math.PI) / 180, r = 0.375 - Math.max(0, h! - 0.1) * 0.9; return box(0.07, 0.055, 0.03, '#3a2a1c', Math.sin(a) * r, 0.66 + h!, -0.01 + Math.cos(a) * r, { ry: d!, rx: -28 }); }), ...pair((x) => [turned([[0.05, 0], [0.07, 0.03], [0.02, 0.09]], '#d9a04a', [x * 0.2, 0.95, 0.04], { sides: 6 })]), ...wings('#5a4632', 0.5, 20), ...moustache(BLACK)], ...trims(0.37, 0.7, 1.04, { badge: 0.12 }) },
    heavy_cavalry: { dress: [...spired(STEEL, GOLD, 0.56), turned([[0.34, 0], [0.42, 0.05], [0.42, 0.12], [0.33, 0.17]], CREAM, [0, 0.66, -0.01], { sides: 12 }), ...neckGuard(MAIL), ...moustache(BLACK)], ...trims(0.31, 0.825, 1.24, { badge: 0.03 }) },
    scout: { dress: [turned([[0.33, 0], [0.38, 0.06], [0.37, 0.24], [0.27, 0.32]], '#2a2622', [0, 0.66, -0.01]), turned([[0.28, 0], [0.2, 0.05]], WHITE, [0, 0.975, -0.01], TEAM), ...moustache(BLACK)], lace: [], gold: [], plume: [] },
  },
  france: {
    spearman: { dress: flapped('#2f4f9e', CREAM, [locks('#6b4526'), ...FACE_HAIR]), ...trims(0.38, 0.7, 0.97, { badge: 0.1 }) },
    archer: { dress: [turned([[0.33, 0], [0.33, 0.1], [0.25, 0.22], [0.1, 0.28]], '#26262b', [0, 0.68, -0.01]), taper(0.4, 0.16, 0.3, 0.12, 0.03, '#26262b', 0, 0.68, 0.36, { rx: 10 }), ...over(0.29, -62, 100, 0.12, 0.12, FUR), locks('#6b4526')], ...trims(0.335, 0.73, 1.08, { badge: 0.08 }) },
    swordsman: bearskin('#33261d', [locks('#6b4526'), ...FACE_HAIR]), 
    // Grey felt laced with blue, a white feather along it.
    musketeer: cocked([...queue('#6b4526'), ...FACE_HAIR], { r: 0.56, color: '#cfc8b8', edge: '#a49c8b', lace: '#2f4f9e', more: lyingPlume('#f6f3ea', -1) }), light_cavalry: mirliton('#7fa3cf', [locks('#6b4526'), ...FACE_HAIR]), scout: cocked([locks('#6b4526')], { r: 0.5, color: '#34406e' }),
  },
  germany: {
    spearman: mitred(BRASS, '#b3302b', 0.37, [locks('#a8632f')], { badge: '#b3302b' }), archer: roundHat('#3a4a32', [locks('#a8632f')]), 
    // Small and tight, red wool at its corners.
    musketeer: cocked([...queue('#7a4a26'), ...moustache('#5a3418')], { r: 0.47, edge: '#b3302b', more: tufts('#b3302b', CREAM, 0.47), plume: standingPlume(0.25, 0.94, 0.16, 0.36, -4, '#b3302b') }),
    light_cavalry: mirliton('#2b2a2f', [locks('#7a4a26'), ...moustache('#5a3418')], 0.46), heavy_cavalry: cocked([...queue('#7a4a26'), ...moustache('#5a3418')], { r: 0.55, color: '#33343a', edge: '#b3302b', plume: [...lyingPlume(WHITE, 1, TEAM), turned([[0.065, 0], [0.05, 0.035]], GOLD, [0.27, 0.86, 0.175], { rx: 66, ry: 30, sides: 7 })] }), scout: roundHat('#4b5a3c', [locks('#7a4a26')]),
  },
  mongolia: {
    spearman: { dress: upturned(DARK_FUR, '#2f6fa8', 0.26, moustache(BLACK)), ...trims(0.45, 0.755, 1.1, { badge: 0.02 }) },
    archer: { dress: [furBrim(FOX, 0.22), turned([[0.33, 0], [0.25, 0.12], [0.07, 0.19]], '#a03a2c', [0, 0.85, -0.01]), ...pair((x) => [taper(0.06, 0.18, 0.09, 0.28, 0.3, FOX, x * 0.35, 0.42, -0.02)]), taper(0.54, 0.09, 0.62, 0.12, 0.26, FOX, 0, 0.44, -0.3), ...moustache(BLACK)], ...trims(0.4, 0.735, 1.05, { badge: 0.06 }) },
    // A tall hat, its brim turned up in four points.
    swordsman: { dress: [turned([[0.33, 0], [0.31, 0.2], [0.22, 0.42], [0.06, 0.54]], '#2f5f86', [0, 0.69, -0.01]), ...pointedBrim('#4a3524', '#d98a2b', 4, 0.1, 0.3), turned([[0.05, 0], [0.06, 0.04], [0, 0.1]], RED, [0, 1.21, -0.01], { sides: 6 }), feather(0.22, 0.95, 0.12, 0.42, '#5a4632', -14, -10), ...moustache(BLACK)], ...trims(0.32, 0.84, 1.26, { badge: 0.02 }) },
    musketeer: { dress: [furBrim('#c9b08a', 0.17), turned([[0.35, 0], [0.26, 0.13], [0.1, 0.22]], RED, [0, 0.8, -0.01]), ...pair((x) => [taper(0.06, 0.02, 0.09, 0.02, 0.42, RED, x * 0.07, 0.44, -0.37, { rx: -8, rz: x * 6 })]), turned([[0.04, 0], [0.05, 0.03], [0, 0.08]], GOLD, [0, 1.01, -0.01], { sides: 6 }), ...moustache(BLACK)], ...trims(0.4, 0.72, 1.06, { badge: 0.06 }) },
    heavy_cavalry: { dress: [...spired(STEEL, '#8b939b', 0.52), ...neckGuard(LEATHER, 0.1), topTassel(1.08, BLACK), ...moustache(BLACK)], ...trims(0.34, 0.735, 1.32, { badge: 0.09 }) },
    scout: { dress: upturned(DARK_FUR, WHITE, 0.2, moustache(BLACK)).map((p, i) => (i === 2 ? { ...p, ...TEAM } : p)), lace: [], gold: [], plume: [] },
  },
  china: {
    spearman: { dress: [turned([[0.33, 0], [0.38, 0.05], [0.37, 0.13], [0.3, 0.2], [0.12, 0.24]], '#2f3350', [0, 0.66, -0.01], { sides: 12 }), ...stripes(6, '#4a5078', 0.35, 0.68, 0.15, 0.045)], ...trims(0.375, 0.7, 0.93, { badge: 0.1 }) },
    // A tiger's face over the brow, its ears on the crown.
    swordsman: { dress: [
      turned([[0.34, 0], [0.38, 0.07], [0.36, 0.2], [0.24, 0.31], [0.08, 0.35]], '#dba63a', [0, 0.65, -0.01]), taper(0.62, 0.1, 0.58, 0.1, 0.3, '#dba63a', 0, 0.38, -0.28),
      ...pair((x) => [
        turned([[0.1, 0], [0.1, 0.04], [0.05, 0.14]], '#dba63a', [x * 0.23, 0.88, -0.02], { sides: 7, rz: -x * 22 }), turned([[0.06, 0], [0.03, 0.02]], '#2c241c', [x * 0.265, 0.93, 0.055], { rx: 60, sides: 6 }),
        box(0.12, 0.075, 0.03, CREAM, x * 0.13, 0.775, 0.352, { rz: x * 14 }), box(0.05, 0.06, 0.03, BLACK, x * 0.12, 0.785, 0.364),
      ]),
      // Stripes over the crown, back from the brow.
      ...[-34, 0, 34].flatMap((d) => over(0.33, 8, 78, 0.05, 0.03, '#2c241c').map((p) => { const a = (d * Math.PI) / 180, [x, y, z] = p.p!; return { ...p, p: [x * Math.cos(a) + (z + 0.01) * Math.sin(a), y, (z + 0.01) * Math.cos(a) - x * Math.sin(a) - 0.01] as const, ry: d }; })),
      box(0.13, 0.06, 0.05, '#c9473a', 0, 0.71, 0.375),
    ], ...trims(0.38, 0.66, 1.0, { badge: 0.24 }) },
    musketeer: cone('#d9c28a', 0.47, 0.27, '#9a8050', [turned([[0.3, 0], [0.14, 0.095], [0.03, 0.14]], RED, [0, 0.83, -0.01], { sides: 12 }), topTassel(0.94, RED)]),
    light_cavalry: { dress: [turned([[0.33, 0], [0.42, 0.05], [0.45, 0.17]], BLACK, [0, 0.67, -0.01], { sides: 12 }), turned([[0.445, 0], [0.33, -0.06]], BLACK, [0, 0.835, -0.01], { sides: 12, open: true }), turned([[0.4, 0], [0.3, 0.09], [0.12, 0.19], [0.04, 0.22]], '#b5302a', [0, 0.77, -0.01], { sides: 12 }), turned([[0.04, 0], [0.055, 0.03], [0.012, 0.1]], CREAM, [0, 0.985, -0.01], { sides: 6 })], ...trims(0.44, 0.75, 1.1, { badge: 0, plume: [taper(0.05, 0.03, 0.14, 0.02, 0.44, '#2f7f86', 0, 0.96, -0.08, { rx: -112 }), box(0.06, 0.05, 0.03, GOLD, 0, 0.79, -0.48, { rx: -112 }), ...standingPlume(0.02, 1.04, -0.02, 0.3, -3)] }) },
    heavy_cavalry: { dress: [turned([[0.34, 0], [0.33, 0.1], [0.22, 0.3], [0.08, 0.44], [0.02, 0.62]], STEEL, [0, 0.67, -0.01]), turned([[0.355, 0], [0.355, 0.06]], GOLD, [0, 0.665, -0.01]), taper(0.36, 0.1, 0.28, 0.08, 0.03, GOLD, 0, 0.72, 0.36, { rx: 8 }), taper(0.7, 0.07, 0.62, 0.07, 0.3, '#33406b', 0, 0.38, -0.3, { rx: 10 }), ...pair((x) => [box(0.05, 0.28, 0.3, '#33406b', x * 0.335, 0.41, -0.08), ...[0.47, 0.58].map((y) => box(0.02, 0.035, 0.035, GOLD, x * 0.365, y, -0.02))]), topTassel(1.18, RED)], ...trims(0.345, 0.735, 1.37, { badge: 0.1 }) },
    scout: { dress: [turned([[0.32, 0], [0.31, 0.1], [0.2, 0.18], [0.06, 0.2]], WHITE, [0, 0.68, -0.01], TEAM), turned([[0.335, 0], [0.335, 0.06]], BLACK, [0, 0.675, -0.01]), turned([[0.045, 0], [0.05, 0.03], [0, 0.07]], RED, [0, 0.87, -0.01], { sides: 6 })], lace: [], gold: [], plume: [] },
  },
  japan: {
    spearman: cone('#2f2f36', 0.4, 0.24, '#7c2f2a'), archer: cone(STRAW, 0.5, 0.21, '#9a8050', [turned([[0.3, 0], [0.28, 0.02]], '#7c6a52', [0, 0.785, -0.01], { sides: 12, open: true })]),
    musketeer: cone('#7a2a24', 0.55, 0.2, '#2f2f36', [turned([[0.09, 0], [0.085, 0.015]], CREAM, [0, 0.775, 0.31], { rx: 28, sides: 9 })]),
    // A tall lacquered cap of a helmet, bent to the back.
    light_cavalry: { dress: [turned([[0.335, 0], [0.33, 0.09], [0.29, 0.18]], '#2f2f36', [0, 0.67, -0.01]), taper(0.52, 0.42, 0.3, 0.2, 0.3, '#2f2f36', 0, 0.84, -0.02, { rx: -14 }), taper(0.3, 0.2, 0.06, 0.1, 0.2, '#2f2f36', 0, 1.12, -0.1, { rx: -34 }), taper(0.4, 0.17, 0.3, 0.13, 0.03, '#7c2f2a', 0, 0.68, 0.34, { rx: 12 }), ...laced('#2f2f36', '#7c2f2a').slice(0, 6)], ...trims(0.34, 0.735, 1.26, { badge: 0.12 }) },
    // A great crescent on the brow.
    heavy_cavalry: { dress: [turned([[0.335, 0], [0.33, 0.1], [0.24, 0.24], [0.06, 0.3]], '#2f2f36', [0, 0.68, -0.01]), ...over(0.3, -78, 78, 0.04, 0.02, GOLD), ...over(0.3, -78, 78, 0.04, 0.02, GOLD, { across: true }), taper(0.42, 0.18, 0.32, 0.14, 0.035, '#2f2f36', 0, 0.67, 0.34, { rx: 12 }), ...laced('#2f2f36', '#b3302b'), ...arc([0, 1.04, 0.3], 0.27, 112, 248, 7, 0.07, GOLD, 0.025)], ...trims(0.34, 0.735, 0.98, { badge: 0.09 }) },
    scout: { dress: [...coneHat('#33333a', 0.42, 0.2, CREAM), turned([[0.08, 0], [0.075, 0.015]], WHITE, [0, 0.8, 0.22], { rx: 26, sides: 9, ...TEAM })], lace: [], gold: [], plume: [] },
  },
  russia: {
    spearman: { dress: flapped('#b23a2c', '#e3c04a', moustache('#8a5a2c'), '#3a5c45'), ...trims(0.38, 0.7, 0.97, { badge: 0.1 }) },
    archer: furCap(DARK_FUR, [locks('#8a5a2c')], 0.24, '#b23a2c'),
    // A leather cap with a brass front and a flap behind.
    swordsman: { dress: [turned([[0.33, 0], [0.33, 0.14], [0.26, 0.28], [0.1, 0.34]], '#2b2622', [0, 0.68, -0.01]), taper(0.4, 0.035, 0.22, 0.03, 0.36, BRASS, 0, 0.7, 0.335, { rx: -8 }), turned([[0.09, 0], [0.08, 0.02]], '#b23a2c', [0, 0.87, 0.325], { rx: 82, sides: 8 }), taper(0.62, 0.06, 0.5, 0.06, 0.26, '#2b2622', 0, 0.44, -0.3, { rx: 9 }), ...over(0.34, -40, 90, 0.09, 0.09, CREAM), ...moustache('#8a5a2c')], ...trims(0.34, 0.74, 1.1, { badge: 0.25 }) },
    light_cavalry: furCap('#3c2d22', [...moustache('#6b4526')], 0.33, '#e3c04a'), 
    // A leather helmet under a brush that runs from ear to ear, a brass plate on its front.
    heavy_cavalry: { dress: [turned([[0.335, 0], [0.33, 0.12], [0.24, 0.27], [0.08, 0.33]], '#2b2622', [0, 0.68, -0.01]), taper(0.44, 0.18, 0.32, 0.14, 0.03, '#2b2622', 0, 0.68, 0.35, { rx: 10 }), taper(0.42, 0.035, 0.26, 0.03, 0.27, BRASS, 0, 0.71, 0.335, { rx: -10 }), ...over(0.33, -72, 72, 0.05, 0.05, BRASS, { across: true }), ...over(0.41, -66, 66, 0.13, 0.15, '#e3c04a', { across: true }), taper(0.6, 0.06, 0.4, 0.06, 0.3, '#b23a2c', 0, 0.4, -0.3, { rx: 9 }), ...moustache('#6b4526')], ...trims(0.34, 0.72, 1.12, { badge: 0.16, plume: standingPlume(0.32, 0.72, 0.16, 0.5, -14) }) },
    scout: furCap('#6e4e33', [...moustache('#8a5a2c')], 0.2, '#b23a2c'),
  },
};

/* ------------------------------------------------------------------- levels */

/** The signs of the levels, as this age makes them. */
const steps = (n: Nation, u: Uniform, hat: Hat, mounted = false): { readonly shoulders: Gear; readonly lace: Gear; readonly cape: Gear; readonly gold: Gear; readonly plume: Gear } => ({
  shoulders: { arms: (s) => (n.square ? pauldron(n, s, u.wing[0], u.wing[1]) : wing(s, ...u.wing)) },
  lace: { head: hat.lace, arms: (s) => [box(0.23, 0.026, 0.25, CREAM, s * 0.262, 0.182, 0, { rz: s * 45 }), box(0.23, 0.026, 0.25, CREAM, s * 0.318, 0.126, 0, { rz: s * 45 })] },
  cape: cloak(u.cuff, BRASS, mounted),
  gold: { head: hat.gold, body: gorget(GOLD), arms: (s) => (n.square ? [0, 1, 2].map((i) => box(0.083, 0.028, 0.352 + i * 0.01, GOLD, s * (0.294 + i * 0.055), 0.345 - i * 0.08, -0.01, { rz: s * 24 })) : [turned([[0.17, 0], [0.14, 0.045], [0.05, 0.07]], GOLD, [s * 0.302, 0.342, -0.01], { sides: 8, rz: s * -20 }), ...[-0.1, 0, 0.1].map((z) => box(0.045, 0.1, 0.05, GOLD, s * 0.44, 0.235, z - 0.01, { rz: s * 8 }))]) },
  plume: { head: hat.plume },
});
const hatOf = (nation: string, kind: Kind): Hat => {
  const h = HATS[nation]?.[kind];
  if (!h) throw new Error(`no hat for the ${kind} of ${nation}`);
  return h;
};
export const dressed = (n: Pick<Nation, 'skin'>, u: Uniform, hat: Hat | { readonly dress: Dress }, more: Dress = []): Omit<Figure, 'right' | 'left'> => ({
  skin: n.skin, legs: u.legs, sleeves: u.sleeves, head: [hat.dress], body: [u.coat, [...u.over, ...more]], arms: (s: Side) => cuffed(s, u.cuff),
});
/** Brass on a long gun; gilded later. */
const bands = (h: number, color: string): Part[] => [0.3, 0.72].map((y) => box(0.066, 0.032, 0.102, color, X, Y + y * (h / 1.15), Z + 0.02));

const horseFor = (nation: string, i: 0 | 1 | 2, n: Nation, u: Uniform, border: string, roll: string, heavy = false): NonNullable<Outfit['steed']> => ({
  coat: STABLE[nation]![i], legs: u.legs, boots: FELT_BLACK, tack: [...shabraque(border, heavy ? 0.78 : 0.6, heavy ? 0.4 : 0.3), ...saddle(LEATHER, BRASS), ...travelling(n.skin === 'fair' ? '#2f2f35' : border, roll)], bridle: bridle(LEATHER, BRASS),
});

/** The makers by kind id, for the last age. */
export const DISCOVERY_ARMY: Readonly<Record<string, Maker>> = {
  // The Fusilier: a low cap, a musket with its blade fixed.
  spearman(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'spearman')];
    const s = steps(n, u, hat);
    return {
      figure: { ...dressed(n, u, hat, nation === 'china' ? chestDisc('#33406b', CREAM) : []), right: [...musket(1.12), ...(nation === 'mongolia' ? forkedRest(1.12) : bayonet(1.12))] },
      gear: soldierLevels('spearman', age, [s.shoulders, s.lace, s.cape, both(s.gold, { right: bands(1.12, GOLD) }), s.plume]),
    };
  },
  // The Skirmisher: a round hat, a short gun, a powder horn.
  archer(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'archer')];
    const s = steps(n, u, hat);
    return { figure: { ...dressed(n, u, hat, powderHorn()), right: musket(0.94, '#9a6236') }, gear: soldierLevels('archer', age, [s.shoulders, s.lace, s.cape, both(s.gold, { right: bands(0.94, GOLD) }), s.plume]) };
  },
  // The Grenadier: the tallest hat, a short sword and a lit grenade.
  swordsman(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'swordsman')];
    const s = steps(n, u, hat);
    return { figure: { ...dressed(n, u, hat), right: hanger(), left: grenade() }, gear: soldierLevels('swordsman', age, [s.shoulders, s.lace, s.cape, both(s.gold, s.plume)]) };
  },
  // Line Infantry: three corners, or the widest hat of the east.
  musketeer(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'musketeer')];
    const s = steps(n, u, hat);
    return {
      figure: { ...dressed(n, u, hat, nation === 'china' ? chestDisc(CREAM, '#b3302b') : []), right: [...musket(1.2, '#7a4a2c'), ...bayonet(1.2)] },
      gear: soldierLevels('musketeer', age, [both(s.shoulders, s.lace), both(s.cape, s.gold, s.plume, { right: bands(1.2, GOLD) })]),
    };
  },
  // The Hussar: fur or a tall cap with a streamer, laces across the breast, a sabre.
  light_cavalry(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'light_cavalry')];
    const s = steps(n, u, hat, true);
    return {
      figure: { ...dressed(n, u, hat, [...frogs(0.26), box(0.28, 0.03, 0.025, GOLD, 0, 0.4, 0.165)]), right: sabre() }, steed: horseFor(nation, 0, n, u, u.cuff, u.wing[0]),
      gear: soldierLevels('light_cavalry', age, [s.shoulders, both(s.lace, { tack: breastStrap('#8a2f2a', BRASS) }), both(s.cape, { bridle: forelock() }), both(s.gold, s.plume, { tack: goldCloth() })]),
    };
  },
  // The Cuirassier: a breastplate over the coat, a long straight sword, a heavy horse.
  heavy_cavalry(n, age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'heavy_cavalry')];
    const s = steps(n, u, hat, true);
    const west = nation === 'england' || nation === 'germany' || nation === 'russia';
    const metal = nation === 'germany' || nation === 'russia' ? DARK_PLATE : nation === 'japan' ? '#2f2f36' : STEEL;
    const plates = west ? breastplate(metal, nation === 'england' ? BRASS : u.cuff) : [...lamellar(metal, nation === 'japan' ? '#b3302b' : u.cuff), ...tabard(u.cuff)];
    // Japan's rider wears a cloth blown out like a sail on his back.
    const steed = horseFor(nation, 1, n, u, u.cuff, u.wing[0], true);
    const back = nation === 'japan' ? [turned([[0.3, 0], [0.42, 0.12], [0.44, 0.3], [0.32, 0.48], [0.1, 0.56]], WHITE, [0, 0.08, -0.52], { sides: 10, rx: -12, ...TEAM }), turned([[0.31, 0], [0.33, 0.05]], CREAM, [0, 0.06, -0.52], { sides: 10, rx: -12 })] : s.cape.body!;
    return {
      figure: { ...dressed(n, u, hat, [...plates, ...back]), arms: (side) => [...cuffed(side, u.cuff), ...(west ? wing(side, metal, u.cuff) : pauldron(n, side, metal, u.cuff))], right: palash() },
      // A cloth over the crest of its neck too: the heavy horse is told by it, as in the ages before.
      steed: { ...steed, bridle: [...steed.bridle, ...crinet(u.cuff)] },
      gear: soldierLevels('heavy_cavalry', age, [both(s.lace, { tack: chestBand(STEEL, BRASS) }), both(s.gold, { tack: goldCloth(0.78, 0.4) }), both(s.plume, { bridle: horsePlume() })]),
    };
  },
  scout(n, _age, nation) {
    const [u, hat] = [UNIFORMS[nation]!, hatOf(nation, 'scout')];
    return {
      figure: { ...dressed(n, u, hat, [...cloak(u.cuff, BRASS, true).body!, box(0.16, 0.16, 0.08, LEATHER, 0.22, 0.12, 0.13), box(0.03, 0.36, 0.41, LEATHER, 0, 0.17, -0.03, { rz: 38 })]), right: guidon(u.cuff) },
      steed: { coat: STABLE[nation]![2], legs: u.legs, boots: FELT_BLACK, bridle: bridle(LEATHER, BRASS), tack: [...shabraque(u.cuff, 0.5, 0.22), ...saddle(LEATHER, BRASS), ...baggage(u.cuff, '#7a5634', BLACK)] },
      gear: [],
    };
  },
};

/* ----------------------------------------------- the last form of each special unit */

const special = (nation: string, hat: Hat, make: (n: Nation, u: Uniform, s: ReturnType<typeof steps>) => Omit<Outfit, 'gear'> & { readonly gear: readonly Gear[] }, kind: string, mounted = false): Maker => (n, age) => {
  const u = UNIFORMS[nation]!;
  const o = make(n, u, steps(n, u, hat, mounted));
  return { ...o, gear: soldierLevels(kind, age, o.gear) };
};

/** England's Ranger: a green bonnet with a sprig, a green coat's collar and cape, a rifle as long as he is. */
const rangerHat: Hat = {
  dress: [turned([[0.33, 0], [0.45, 0.06], [0.44, 0.13], [0.2, 0.18]], '#3f5a34', [0, 0.68, -0.02], { sides: 12, rz: -8 }), turned([[0.335, 0], [0.335, 0.07]], WHITE, [0, 0.665, -0.01], TEAM), turned([[0.04, 0], [0.07, 0.03], [0.02, 0.09]], '#b3302b', [0.02, 0.85, -0.02], { sides: 6 }), taper(0.13, 0.05, 0.05, 0.03, 0.28, '#6f9a4a', 0.31, 0.78, 0.05, { rz: -24, rx: -10 }), locks('#8f4622')],
  lace: [turned([[0.46, 0], [0.475, 0.025], [0.468, 0.05]], CREAM, [0, 0.73, -0.02], { sides: 12, rz: -8, open: true }), taper(0.13, 0.05, 0.05, 0.03, 0.24, '#8ab55a', 0.27, 0.8, -0.1, { rz: -14, rx: -30 })],
  gold: [turned([[0.09, 0], [0.085, 0.02], [0.03, 0.04]], GOLD, [0.02, 0.75, 0.42], { rx: 70, sides: 8 }), turned([[0.342, 0], [0.342, 0.03]], GOLD, [0, 0.652, -0.01], { open: true })], plume: standingPlume(0.24, 0.82, 0.14, 0.44, -12),
};
/** Türkiye's Serdengeçti: the tall folded cap, armour, and nothing to lose. */
const serdenHat: Hat = {
  dress: [
    ...moustache(BLACK), turned([[0.35, 0], [0.35, 0.12]], GOLD, [0, 0.655, -0.01]), turned([[0.325, 0], [0.31, 0.24], [0.28, 0.5], [0.2, 0.57]], '#b3302b', [0, 0.76, -0.01]),
    taper(0.5, 0.09, 0.44, 0.15, 0.7, '#b3302b', 0, 0.54, -0.36, { rx: 9 }), taper(0.52, 0.1, 0.5, 0.1, 0.07, WHITE, 0, 0.54, -0.362, { rx: 9, ...TEAM }), box(0.1, 0.24, 0.05, GOLD, 0, 0.72, 0.34),
  ],
  lace: [turned([[0.332, 0], [0.33, 0.06]], CREAM, [0, 0.79, -0.01], { open: true }), ...pair((x) => [feather(x * 0.05, 0.94, 0.33, 0.34, CREAM, -x * 16, -8)])],
  gold: [turned([[0.318, 0], [0.313, 0.04]], GOLD, [0, 0.99, -0.01], { open: true }), turned([[0.12, 0], [0.11, 0.025], [0.04, 0.05]], '#b3302b', [0, 0.84, 0.355], { rx: 86, sides: 8 })],
  plume: [turned([[0.05, 0], [0.04, 0.07]], GOLD, [0, 0.95, 0.36], { sides: 6 }), taper(0.09, 0.05, 0.2, 0.08, 0.3, CREAM, 0, 1.0, 0.36, { rx: -12 }), taper(0.2, 0.08, 0.1, 0.05, 0.26, WHITE, 0, 1.29, 0.3, { rx: -26, ...TEAM })],
};
/** France's Royal Horse Guard: a hat edged with feathers. */
const guardHat: Hat = { ...cocked(queue(POWDER), { r: 0.55, color: '#262a44', edge: GOLD, more: lyingPlume(CREAM, -1) }), lace: featherEdge(CREAM, 0.55), plume: [...lyingPlume(WHITE, 1, TEAM), turned([[0.07, 0], [0.05, 0.035]], GOLD, [0.27, 0.86, 0.175], { rx: 66, ry: 30, sides: 7 })] };
/** Germany's Potsdam Giant: the tallest mitre there is. */
const giantHat = mitred(WHITE, BRASS, 0.74, [...queue('#7a4a26'), ...moustache('#5a3418')], { team: true });
/** Mongolia's Dzungar Rider: a helmet with a tail of horsehair, a fur brim. */
const dzungarHat: Hat = { dress: [...spired(STEEL, GOLD, 0.56), furBrim(FOX, 0.15), ...neckGuard('#8a4a2c', 0.08), topTassel(1.14, RED), ...moustache(BLACK)], ...trims(0.335, 0.8, 1.36, { badge: 0.02 }) };
/** China's Banner Archer: a black brim, a red crown and the banner of his company on his back. */
const bannerHat: Hat = { ...HATS['china']!.light_cavalry!, plume: [taper(0.05, 0.03, 0.14, 0.02, 0.44, '#2f7f86', 0, 0.96, -0.08, { rx: -112 }), box(0.06, 0.05, 0.03, GOLD, 0, 0.79, -0.48, { rx: -112 }), ...standingPlume(0.02, 1.04, -0.02, 0.3, -3)] };
const bannerOnBack = (h: number): Part[] => [box(0.032, h, 0.032, '#7a2f22', -0.14, 0.15, -0.33), turned([[0.03, 0], [0.04, 0.04], [0, 0.12]], GOLD, [-0.14, 0.15 + h, -0.33], { sides: 6 }), box(0.022, 0.42, 0.36, WHITE, -0.14, h - 0.32, -0.53, TEAM), ...[-0.32, 0.1].map((d) => box(0.028, 0.045, 0.37, '#b3302b', -0.14, h + d - 0.005, -0.53)), box(0.028, 0.42, 0.04, '#b3302b', -0.14, h - 0.32, -0.72)];
/** Japan's Hatamoto: hair shaved and tied, and a vest with wings. */
const hatamotoHat: Hat = {
  dress: [turned([[0.335, 0], [0.33, 0.1], [0.25, 0.23], [0.08, 0.29]], '#2f2f36', [0, 0.68, -0.01]), taper(0.42, 0.18, 0.32, 0.14, 0.035, '#7c2f2a', 0, 0.67, 0.34, { rx: 12 }), ...laced('#2f2f36', CREAM), ...pair((x) => [taper(0.09, 0.03, 0.03, 0.02, 0.32, GOLD, x * 0.05, 0.76, 0.33, { rz: -x * 34 })])],
  ...trims(0.34, 0.735, 0.97, { badge: 0.08, plume: standingPlume(0, 0.95, -0.06, 0.4, 0) }),
};
/** Russia's Preobrazhensky guard: a green hat edged with red, a gorget, a red collar. */
const guardsmanHat = cocked([...queue('#8a5a2c'), ...moustache('#6b4526')], { r: 0.54, color: '#2f4c38', edge: '#b23a2c', lace: '#e3c04a', plume: standingPlume(0.25, 0.8, 0.16, 0.48, -6, '#b23a2c') });

export const DISCOVERY_SPECIALS: Readonly<Record<string, Maker>> = {
  longbowman: special('england', rangerHat, (n, u, s) => ({
    figure: { ...dressed(n, { ...u, cuff: GREEN }, rangerHat), legs: '#7a5634', body: [coat('#7a5634', GREEN, 0.17, LEATHER), [turned([[0.35, 0], [0.31, 0.07], [0.2, 0.15]], GREEN, [0, 0.31, -0.02]), ...powderHorn()]], right: [...musket(1.36, '#9a5a2c'), box(0.07, 0.1, 0.05, BRASS, X, Y - 0.16, Z - 0.02)] },
    gear: [{ arms: (side) => wing(side, GREEN, CREAM) }, s.lace, cloak(GREEN, BRASS), both(s.gold, { right: bands(1.36, GOLD) }), s.plume],
  }), 'archer'),
  janissary: special('turkiye', serdenHat, (n, u, s) => ({
    // Mail under the open kaftan, a blade in the sash and another at the muzzle.
    figure: { ...dressed(n, u, serdenHat, [turned([[0.15, 0], [0.13, 0.035]], STEEL, [0, 0.33, 0.16], { rx: 90, sides: 10 }), ...blade([0.2, 0.1, 0.19], 0.34, 3, -9, 0.05).map((p) => ({ ...p, rx: 0 })), box(0.05, 0.11, 0.05, CREAM, 0.19, 0.01, 0.195)]), right: [...musket(1.3, '#8a4a2c'), ...bayonet(1.3)] },
    gear: [both({ arms: (side) => wing(side, STEEL, GOLD) }, s.lace), both(s.cape, s.gold, s.plume, { right: bands(1.3, GOLD) })],
  }), 'musketeer'),
  gendarme: special('france', guardHat, (n, u, s) => ({
    figure: { ...dressed(n, u, guardHat, [...breastplate(STEEL, GOLD), ...s.cape.body!]), arms: (side) => [...cuffed(side, u.cuff), ...wing(side, '#2f4f9e', GOLD)], right: palash() },
    steed: { ...horseFor('france', 0, n, u, GOLD, '#2f4f9e', true), coat: { body: '#e6dfd0', mane: '#c9bca2', socks: '#cfc5b2' }, bridle: [...bridle(LEATHER, GOLD), ...crinet(GOLD)] },
    gear: [both(s.lace, { tack: chestBand(STEEL, GOLD) }), both(s.gold, { tack: goldCloth(0.78, 0.4) }), both(s.plume, { bridle: horsePlume() })],
  }), 'heavy_cavalry', true),
  landsknecht: special('germany', giantHat, (n, u, s) => ({
    figure: { ...dressed(n, u, giantHat), right: [...musket(1.42, '#7a4a2c'), ...bayonet(1.42)] },
    gear: [s.shoulders, s.lace, s.cape, both(s.gold, s.plume, { right: bands(1.42, GOLD) })],
  }), 'swordsman'),
  horse_archer: special('mongolia', dzungarHat, (n, u, s) => ({
    figure: { ...dressed(n, u, dzungarHat, quiver(0.08, RED)), body: [tunic('#d98a2b', '#d98a2b', 0.14), [...crossed('#d98a2b'), ...sash('#d98a2b'), collar(FOX), ...quiver(0.08, RED)]], left: bow(0.72, 54, 0.08, '#a8542f', CREAM) },
    steed: { ...horseFor('mongolia', 0, n, u, '#d98a2b', FOX), boots: '#8a3a2a' },
    gear: [{ arms: (side) => pauldron(n, side, STEEL, '#d98a2b') }, both(s.lace, { tack: breastStrap('#8a2f2a', BRASS) }), both({ body: [turned([[0.47, 0], [0.42, 0.1], [0.25, 0.205]], WHITE, [0, 0.245, -0.03], TEAM), turned([[0.485, 0], [0.47, 0.05]], FOX, [0, 0.234, -0.03], { open: true })] }, { bridle: forelock() }), both(s.gold, s.plume, { tack: goldCloth() })],
  }), 'light_cavalry', true),
  repeating_crossbow: special('china', bannerHat, (n, u, s) => ({
    figure: { ...dressed(n, u, bannerHat, bannerOnBack(1.3)), left: bow(0.86, 50, 0.08, '#7a3a26', GOLD) },
    gear: [s.shoulders, s.lace, { body: [turned([[0.47, 0], [0.42, 0.1], [0.25, 0.205]], WHITE, [0, 0.245, -0.03], TEAM), turned([[0.485, 0], [0.47, 0.05]], '#b3302b', [0, 0.234, -0.03], { open: true })] }, both(s.gold, { left: [-1, 1].map((k) => box(0.13, 0.05, 0.1, GOLD, -X, Y - 0.025 + k * 0.1, Z)) }), s.plume],
  }), 'archer'),
  warrior_monk: special('japan', hatamotoHat, (n, u, s) => ({
    figure: {
      ...dressed(n, u, hatamotoHat, kataginu(WHITE, CREAM, TEAM)),
      right: pole(1.52, box(0.09, 0.05, 0.08, GOLD, X, 1.42, Z), taper(0.15, 0.15, 0.05, 0.05, 0.12, WHITE, X, 1.28, Z, TEAM), taper(0.06, 0.03, 0.08, 0.025, 0.1, BLADE, X, 1.46, Z), taper(0.08, 0.025, 0, 0.02, 0.34, BLADE, X, 1.56, Z), ...pair((x) => [taper(0.06, 0.022, 0, 0.02, 0.2, BLADE, X + x * 0.03, 1.55, Z, { rz: -x * 78 })])),
    },
    gear: [{ arms: (side) => pauldron(n, side, '#2f2f36', '#b3302b') }, s.lace, s.cape, both(s.gold, s.plume)],
  }), 'swordsman'),
  strelets: special('russia', guardsmanHat, (n, u, s) => ({
    figure: { ...dressed(n, u, guardsmanHat, [collar('#b23a2c'), ...gorget(STEEL)]), right: [...musket(1.24, '#7a4a2c'), ...bayonet(1.24)] },
    gear: [both(s.shoulders, s.lace), both(s.cape, s.gold, s.plume, { right: bands(1.24, GOLD) })],
  }), 'musketeer'),
};

/** Those who work the engines and the guns in this age: working clothes, and a gunner's coat. */
export const CREW_HATS: Readonly<Record<string, Dress>> = Object.fromEntries(Object.entries(HATS).map(([nation, h]) => [nation, h.scout!.dress]));
export const crewUniform = (n: Nation, nation: string): Omit<Figure, 'right' | 'left'> => dressed(n, UNIFORMS[nation]!, { dress: CREW_HATS[nation]!, lace: [], gold: [], plume: [] });
