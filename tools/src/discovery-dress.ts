/**
 * What people wear in the Age of Discovery (decision 0086, phases 4 and 5):
 * three-cornered hats, wigs, long coats with turned-back cuffs, cross-belts,
 * and what the same years wore in Istanbul, Beijing, Edo and on the steppe.
 * Heroes, guards, citizens and soldiers share these pieces. Placed in the
 * standing figure's own space, like those in hero-recipes.ts.
 */
import type { Part } from './asset-recipes.js';
import { BLACK, BLADE, CREAM, GOLD, HAND, LEATHER, STEEL, TEAM, WHITE, box, hilt, pair, taper, turned } from './hero-recipes.js';

type Side = -1 | 1;
type Point = readonly [number, number, number];

export const POWDER = '#e9e6dd';
export const FELT_BLACK = '#2b2a2f';
export const BRASS = '#d1a545';
export const BUFF = '#e2cf9f';
export const OXBLOOD = '#8a2a26';

/* -------------------------------------------------------------------- heads */

/** A sheet between two rings, seen from both sides. */
const sheet = (low: readonly Point[], high: readonly Point[], color: string, y: number, more: { readonly team?: true } = {}): Part[] => [
  { loft: [low, high], color, p: [0, y, -0.01], ...more }, { loft: [high, low], color, p: [0, y, -0.01], ...more },
];

/** How far a three-cornered hat's brim runs out at an angle from the front, 1 at its points and 0 between them. */
const peakAt = (a: number): number => Math.pow((1 + Math.cos(3 * a)) / 2, 1.3);
/**
 * The three-cornered hat: a round crown, and a brim turned up on three sides that runs out to a point at the
 * front and at each side of the back, edged with lace.
 */
export function tricorn(color: string, lace: string, o: { readonly r?: number; readonly y?: number; readonly team?: boolean } = {}): Part[] {
  const { r = 0.53, y = 0.69, team = false } = o;
  const ring = (at: (peak: number) => readonly [number, number]): Point[] => Array.from({ length: 13 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const [radius, up] = at(peakAt(a));
    return [Math.sin(a) * radius, up, Math.cos(a) * radius] as const;
  });
  const foot = ring(() => [0.3, 0]);
  const edge = ring((k) => [0.325 + (r - 0.325) * k, 0.175 - 0.085 * k]);
  const trim = ring((k) => [0.335 + (r - 0.32) * k, 0.215 - 0.09 * k]);
  return [
    turned([[0.3, 0], [0.295, 0.12], [0.2, 0.18], [0, 0.19]], color, [0, y, -0.01]),
    ...sheet(foot, edge, color, y), ...sheet(edge, trim, team ? WHITE : lace, y, team ? TEAM : {}),
  ];
}
/** A brim turned up close about the crown, cut into `n` points `high` over the brow and `low` between them; one point stands over the face. */
export function pointedBrim(color: string, edge: string, n: number, low: number, high: number, y = 0.66): Part[] {
  const ring = (at: (peak: number) => readonly [number, number]): Point[] => Array.from({ length: n * 4 + 1 }, (_, i) => {
    const a = (i * Math.PI) / (n * 2);
    const [radius, up] = at(Math.abs(Math.cos((n * a) / 2)) ** 1.6);
    return [Math.sin(a) * radius, up, Math.cos(a) * radius] as const;
  });
  const top = ring((k) => [0.4 + 0.03 * k, low + (high - low) * k]);
  return [...sheet(ring(() => [0.335, 0]), top, color, y), ...sheet(top, ring((k) => [0.405 + 0.032 * k, low + 0.028 + (high - low + 0.012) * k]), edge, y)];
}
/** Lace laid along the edge of a three-cornered hat, `out` over what is there already. */
export const brimLace = (color: string, r = 0.53, y = 0.69, out = 0.006, wide = 0.05): Part[] => {
  const ring = (at: (peak: number) => readonly [number, number]): Point[] => Array.from({ length: 13 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    const [radius, up] = at(peakAt(a));
    return [Math.sin(a) * radius, up, Math.cos(a) * radius] as const;
  });
  return sheet(ring((k) => [0.327 + out + (r - 0.325) * k, 0.218 - wide - 0.09 * k]), ring((k) => [0.336 + out + (r - 0.32) * k, 0.22 + out - 0.09 * k]), color, y);
};
/** Down of white feathers lying along the whole brim of a three-cornered hat. */
export const featherEdge = (color: string, r = 0.53, y = 0.69): Part[] => Array.from({ length: 20 }, (_, i) => {
  const a = (i * Math.PI) / 10;
  const k = peakAt(a);
  const out = 0.315 + (r - 0.33) * k;
  return taper(0.17, 0.13, 0.1, 0.05, i % 2 === 0 ? 0.075 : 0.1, color, Math.sin(a) * out, y + 0.165 - 0.085 * k, -0.01 + Math.cos(a) * out, { ry: (a * 180) / Math.PI + (i % 2 === 0 ? 14 : -14) });
});
/** An ostrich plume lying along one side of a hat, from the front to the back. */
export const lyingPlume = (color: string, side: Side = 1, more: { readonly team?: true } = {}): Part[] => [
  taper(0.07, 0.1, 0.13, 0.12, 0.2, color, side * 0.27, 0.86, 0.16, { rx: -66, rz: side * -10, ...more }), taper(0.13, 0.12, 0.12, 0.11, 0.2, color, side * 0.3, 0.935, -0.02, { rx: -92, ...more }), taper(0.12, 0.11, 0.03, 0.04, 0.18, color, side * 0.3, 0.925, -0.21, { rx: -118, ...more }),
];

/** The ribbon rosette that says whose hat it is, in the side's colour, with its button. */
export const cockade = (x = 0.2, y = 0.78, z = 0.24, ry = 40): Part[] => [turned([[0.065, 0], [0.06, 0.02]], WHITE, [x, y, z], { rx: 90, ry, sides: 8, ...TEAM }), turned([[0.022, 0], [0.018, 0.03]], GOLD, [x, y, z], { rx: 90, ry, sides: 6 })];

/** The great curled wig: a mass down the back and rows of curls to the breast on both sides. */
export const periwig = (color: string, long = 0.42): Part[] => [
  taper(0.66, 0.2, 0.6, 0.16, long, color, 0, 0.7 - long, -0.26),
  ...pair((x) => [0, 1, 2, 3].map((i) => turned([[0.05, 0], [0.085, 0.035], [0.085, 0.075], [0.05, 0.11]], color, [x * (0.31 + (i % 2) * 0.012), 0.59 - i * (long * 0.24), 0.02 + i * 0.022], { sides: 7 }))),
];
/** Hair drawn back and powdered: a roll over each ear, and the tail in its black ribbon. */
export const queue = (color: string, ribbon = BLACK): Part[] => [
  taper(0.58, 0.1, 0.6, 0.12, 0.2, color, 0, 0.5, -0.24),
  ...pair((x) => [turned([[0.045, 0], [0.05, 0.02], [0.05, 0.12], [0.045, 0.14]], color, [x * 0.325, 0.56, 0.1], { rx: -90, sides: 7 })]),
  taper(0.07, 0.07, 0.09, 0.08, 0.3, color, 0, 0.19, -0.34, { rx: 6 }), box(0.15, 0.07, 0.05, ribbon, 0, 0.45, -0.34), box(0.085, 0.09, 0.085, ribbon, 0, 0.33, -0.345),
];
/** A mitre: the tall front plate, rounded to a point, the bag behind it in the side's colour, and a tuft. */
export const mitre = (front: string, edge: string, h = 0.5, more: { readonly team?: true } = {}): Part[] => {
  const row = (k: number, z: number): Point[] => [[0.27, 0], [0.265, 0.4], [0.2, 0.72], [0.085, 0.95], [0, 1], [-0.085, 0.95], [-0.2, 0.72], [-0.265, 0.4], [-0.27, 0]].map(([x, y]) => [x! * k, y! * h * (k > 1 ? 1.03 : 1), z - y! * 0.1] as const);
  return [
    { loft: [row(1, 0.31)], cap: true, color: front, p: [0, 0.69, 0], ...more }, { loft: [row(1.1, 0.295)], cap: true, color: edge, p: [0, 0.685, 0] }, { loft: [[...row(1.1, 0.275)].reverse()], cap: true, color: edge, p: [0, 0.685, 0] },
    turned([[0.315, 0], [0.32, 0.08], [0.27, h * 0.45], [0.12, h * 0.82], [0.03, h * 0.94]], WHITE, [0, 0.68, -0.03], TEAM), turned([[0.33, 0], [0.335, 0.085]], edge, [0, 0.675, -0.03]),
    turned([[0.02, 0], [0.06, 0.04], [0.045, 0.1], [0, 0.12]], edge, [0, 0.67 + h, 0.19], { sides: 7 }),
  ];
};
/** The tall cap of an Ottoman statesman: folds of white drawn up into a blunt cone, a band of gold running across them. */
export const kavuk = (h: number, wound = CREAM, cap = OXBLOOD, gold?: string): Part[] => {
  const wide = (y: number): number => 0.385 - 0.13 * Math.max(0, (y - 0.12) / (h - 0.12));
  return [
    turned([[0.32, 0], [0.375, 0.05], [0.385, 0.13], [wide(h * 0.62), h * 0.62], [wide(h) , h]], wound, [0, 0.67, -0.01], { sides: 12 }), turned([[wide(h) - 0.005, 0], [0.2, 0.05], [0.07, 0.1]], cap, [0, 0.67 + h, -0.01], { sides: 12 }),
    ...(gold ? Array.from({ length: 6 }, (_, i) => { const t = i / 5, y = 0.06 + t * (h - 0.16), deg = -48 + t * 96, a = (deg * Math.PI) / 180; return box(0.17, 0.085, 0.03, gold, Math.sin(a) * wide(y + 0.05), 0.67 + y, -0.01 + Math.cos(a) * wide(y + 0.05), { rz: 33, ry: deg, rx: -14 }); }) : []),
  ];
};
/** The court hat of the Qing: a black brim turned up all round, a crown of red silk and a finial. */
export const mandarinHat = (brim: string, finial: string, plumeColor?: string): Part[] => [
  turned([[0.33, 0], [0.42, 0.05], [0.45, 0.17]], brim, [0, 0.67, -0.01], { sides: 12 }), turned([[0.445, 0], [0.33, -0.06]], brim, [0, 0.835, -0.01], { sides: 12, open: true }),
  turned([[0.4, 0], [0.3, 0.09], [0.12, 0.19], [0.04, 0.22]], '#b5302a', [0, 0.77, -0.01], { sides: 12 }), turned([[0.04, 0], [0.055, 0.03], [0.03, 0.08], [0.012, 0.13]], finial, [0, 0.985, -0.01], { sides: 7 }),
  ...(plumeColor ? [taper(0.05, 0.03, 0.13, 0.02, 0.36, plumeColor, 0, 0.95, -0.08, { rx: -118 }), box(0.05, 0.05, 0.03, '#3f7fb8', 0, 0.76, -0.42, { rx: -118 })] : []),
];
/** A lacquered war hat, wide and low, its rim turned down: ribs and a badge of gold on it. */
export const jingasa = (color: string, under: string, r = 0.46, ribs?: string): Part[] => [
  turned([[r, 0], [r, 0.02], [r * 0.86, 0.1], [r * 0.5, 0.2], [0, 0.25]], color, [0, 0.68, -0.01], { sides: 12 }), turned([[r * 1.03, 0], [r * 1.03, 0.03]], under, [0, 0.665, -0.01], { sides: 12 }),
  ...(ribs ? [45, 135, 225, 315].flatMap((d) => { const a = (d * Math.PI) / 180; return [[0.87, 0.105, -53], [0.52, 0.2, -78]].map(([k, y, lean]) => box(0.03, r * 0.42, 0.02, ribs, Math.sin(a) * r * k!, 0.68 + y!, -0.01 + Math.cos(a) * r * k!, { ry: d, rx: lean! })); }) : []),
  turned([[0.1, 0], [0.095, 0.025]], GOLD, [0, 0.68 + 0.135, -0.01 + r * 0.72], { rx: 33, sides: 10 }), turned([[0.045, 0], [0.04, 0.05]], GOLD, [0, 0.92, -0.01], { sides: 7 }),
];

/* ------------------------------------------------------------------- bodies */

/** A long coat in the side's colour: its front edges in lace over a waistcoat, full skirts with a hem. */
export const coat = (waistcoat: string, lace: string, long = 0.2, belt?: string): Part[] => [
  taper(0.46, 0.37, 0.42, 0.33, 0.235, WHITE, 0, 0.212, -0.03, TEAM),
  box(0.11, 0.225, 0.02, waistcoat, 0, 0.212, 0.156), ...pair((x) => [box(0.028, 0.23, 0.024, lace, x * 0.069, 0.212, 0.158), ...[0.24, 0.31, 0.38].map((y) => box(0.07, 0.02, 0.02, lace, x * 0.115, y, 0.158))]),
  { lathe: [[0.325, 0], [0.245, long]], sides: 10, color: WHITE, team: true, open: true, p: [0, 0.232 - long, -0.03] },
  { lathe: [[0.335, 0], [0.32, 0.04]], sides: 10, color: lace, open: true, p: [0, 0.228 - long, -0.03] },
  // The skirts part at the front over the waistcoat.
  taper(0.17, 0.03, 0.12, 0.03, long * 0.86, waistcoat, 0, 0.245 - long, 0.235, { rx: -18 }),
  ...(belt ? [box(0.475, 0.05, 0.385, belt, 0, 0.2, -0.03), box(0.09, 0.07, 0.03, GOLD, 0, 0.19, 0.17)] : []),
];
/** The coat's sleeve with a wide cuff turned back. */
export const cuffed = (side: Side, cuff: string, lace?: string): Part[] => [
  box(0.17, 0.19, 0.19, WHITE, side * 0.17, 0.27, -0.005, { rz: side * 45, ...TEAM }), box(0.175, 0.15, 0.195, WHITE, side * 0.245, 0.205, 0, { rz: side * 45, ...TEAM }),
  box(0.22, 0.085, 0.24, cuff, side * 0.292, 0.15, 0, { rz: side * 45 }), ...(lace ? [box(0.228, 0.022, 0.248, lace, side * 0.262, 0.182, 0, { rz: side * 45 })] : []),
];
/** Two belts crossed on the breast and back with a plate where they meet, and the cartridge box at the hip. */
export const crossBelts = (color: string, plate: string, box_: string = FELT_BLACK): Part[] => [
  ...pair((x) => [box(0.06, 0.4, 0.405, color, 0, 0.16, -0.03, { rz: x * 38 })]), turned([[0.045, 0], [0.04, 0.015]], plate, [0, 0.325, 0.175], { rx: 90, sides: 8 }),
  box(0.09, 0.13, 0.17, box_, -0.27, 0.08, -0.12, { rz: -6 }), box(0.095, 0.035, 0.05, plate, -0.275, 0.13, -0.12, { rz: -6 }),
];
/** One broad belt over the shoulder. */
export const baldric = (color: string, edge: string, side: Side = 1, more: { readonly team?: true } = {}): Part[] => [box(0.1, 0.38, 0.41, color, 0, 0.17, -0.03, { rz: side * 38, ...more }), box(0.02, 0.38, 0.414, edge, side * 0.04, 0.2, -0.03, { rz: side * 38 })];
/** The crescent of metal an officer wears at the throat. */
export const gorget = (color: string): Part[] => [taper(0.05, 0.03, 0.24, 0.03, 0.09, color, 0, 0.335, 0.17), box(0.06, 0.03, 0.035, GOLD, 0, 0.375, 0.17)];
/** A linen stock at the neck with its two falling ends. */
export const cravat = (color: string = CREAM): Part[] => [turned([[0.23, 0], [0.2, 0.06]], color, [0, 0.395, -0.02]), ...pair((x) => [taper(0.09, 0.025, 0.05, 0.025, 0.12, color, x * 0.03, 0.29, 0.175, { rz: x * 8 })])];
/** Fringed knots on the shoulders. */
export const epaulette = (side: Side, color: string): Part[] => [turned([[0.11, 0], [0.1, 0.035]], color, [side * 0.2, 0.42, -0.01], { sides: 8, rz: side * -14 }), ...[-0.07, 0, 0.07].map((z) => box(0.03, 0.07, 0.035, color, side * 0.29, 0.34, z - 0.01, { rz: side * 10 }))];
/** A kaftan's open front edged with fur or gold, over a robe. */
export const kaftan = (robe: string, edge: string, long = 0.21): Part[] => [
  taper(0.47, 0.38, 0.43, 0.34, 0.235, WHITE, 0, 0.212, -0.03, TEAM), box(0.14, 0.22, 0.02, robe, 0, 0.212, 0.158), ...pair((x) => [box(0.055, 0.24, 0.035, edge, x * 0.095, 0.205, 0.16)]),
  { lathe: [[0.335, 0], [0.25, long]], sides: 10, color: WHITE, team: true, open: true, p: [0, 0.232 - long, -0.03] }, { lathe: [[0.35, 0], [0.335, 0.05]], sides: 10, color: edge, open: true, p: [0, 0.228 - long, -0.03] },
  taper(0.2, 0.03, 0.14, 0.03, long * 0.88, robe, 0, 0.245 - long, 0.243, { rx: -18 }), ...pair((x) => [taper(0.05, 0.035, 0.05, 0.035, long * 0.9, edge, x * 0.115, 0.24 - long, 0.24, { rx: -18, rz: -x * 6 })]),
];
/** The stiff winged vest of the samurai: seen from above, two broad points past the shoulders. */
export const kataginu = (color: string, edge: string, more: { readonly team?: true } = {}): Part[] => pair((x) => [
  taper(0.3, 0.3, 0.12, 0.12, 0.05, color, x * 0.24, 0.4, -0.02, { rz: x * -6, ...more }), taper(0.06, 0.26, 0.16, 0.34, 0.2, color, x * 0.36, 0.39, -0.03, { rz: x * -104, ...more }), box(0.03, 0.03, 0.36, edge, x * 0.545, 0.415, -0.03, { rz: x * -14 }),
  box(0.1, 0.24, 0.03, color, x * 0.1, 0.2, 0.158, { rz: x * 10, ...more }),
]);

/* -------------------------------------------------------------------- hands */

/** A small-sword with its shell guard and knuckle bow. */
export const smallSword = (len = 0.7): Part[] => [...hilt(0.12, BRASS), turned([[0.03, 0], [0.085, 0.025], [0.09, 0.05]], BRASS, [HAND[0], 0.155, HAND[2]], { sides: 8 }), box(0.02, 0.17, 0.02, BRASS, HAND[0], 0, HAND[2] + 0.075), box(0.04, len, 0.018, BLADE, HAND[0], 0.19, HAND[2]), taper(0.04, 0.018, 0, 0.018, 0.09, BLADE, HAND[0], 0.19 + len, HAND[2])];
/** A straight heavy cavalry sword. */
export const palash = (): Part[] => [...hilt(0.17, BRASS), box(0.025, 0.18, 0.025, BRASS, HAND[0], 0, HAND[2] + 0.085), box(0.14, 0.02, 0.1, BRASS, HAND[0], 0.15, HAND[2] + 0.03), box(0.062, 0.66, 0.022, BLADE, HAND[0], 0.19, HAND[2]), box(0.018, 0.56, 0.026, STEEL, HAND[0], 0.21, HAND[2]), taper(0.062, 0.022, 0, 0.02, 0.1, BLADE, HAND[0], 0.85, HAND[2])];
/** An officer's half-pike: a leaf blade over a crossbar on a short pole. */
export const spontoon = (h = 1.2): Part[] => [
  box(0.042, h + 0.28, 0.042, FELT_BLACK, HAND[0], -0.28, HAND[2]), turned([[0.05, 0], [0.05, 0.07]], BRASS, [HAND[0], h - 0.06, HAND[2]], { sides: 6 }), box(0.2, 0.03, 0.03, BRASS, HAND[0], h + 0.02, HAND[2]),
  taper(0.05, 0.03, 0.14, 0.025, 0.09, BLADE, HAND[0], h + 0.03, HAND[2]), taper(0.14, 0.025, 0, 0.02, 0.22, BLADE, HAND[0], h + 0.12, HAND[2]), taper(0.13, 0.13, 0.05, 0.05, 0.1, WHITE, HAND[0], h - 0.18, HAND[2], TEAM),
];
const LEFT: Point = [-HAND[0], HAND[1], HAND[2]];
/** A spyglass of brass and leather in the left hand, drawn out. */
export const spyglass = (): Part[] => [
  turned([[0.05, 0], [0.05, 0.2]], '#7a4a2c', [LEFT[0], LEFT[1] - 0.02, LEFT[2] - 0.02], { sides: 8, rx: 58 }), turned([[0.04, 0], [0.04, 0.17]], BRASS, [LEFT[0], LEFT[1] + 0.085, LEFT[2] + 0.15], { sides: 8, rx: 58 }), turned([[0.032, 0], [0.032, 0.13], [0.042, 0.13], [0.042, 0.16]], BRASS, [LEFT[0], LEFT[1] + 0.175, LEFT[2] + 0.295], { sides: 8, rx: 58 }), turned([[0.057, 0], [0.057, 0.035]], BRASS, [LEFT[0], LEFT[1] - 0.025, LEFT[2] - 0.03], { sides: 8, rx: 58 }),
];
/** A marshal's baton, strewn with gold. */
export const baton = (color: string): Part[] => [
  box(0.065, 0.46, 0.065, color, LEFT[0], LEFT[1] - 0.12, LEFT[2]), ...[-0.13, 0.32].map((y) => box(0.08, 0.04, 0.08, GOLD, LEFT[0], LEFT[1] + y, LEFT[2])), ...[0, 1, 2].map((i) => box(0.075, 0.035, 0.03, GOLD, LEFT[0], LEFT[1] + 0.06 + i * 0.085, LEFT[2], { rz: 45 })),
];
/** A chart rolled up, its seal hanging. */
export const chart = (): Part[] => [turned([[0.05, 0], [0.05, 0.44]], '#f0e4c2', [LEFT[0], LEFT[1] - 0.14, LEFT[2]], { sides: 8 }), turned([[0.054, 0], [0.054, 0.04]], OXBLOOD, [LEFT[0], LEFT[1] + 0.12, LEFT[2]], { sides: 8 }), turned([[0.022, 0], [0.022, 0.46]], LEATHER, [LEFT[0], LEFT[1] - 0.15, LEFT[2]], { sides: 6 }), box(0.045, 0.06, 0.02, OXBLOOD, LEFT[0], LEFT[1] + 0.05, LEFT[2] + 0.055)];

/* ---------------------------------------------------- the colours on the back */

/** A regiment's silk: a square flag of the side with a cross of the nation, fringed in gold, flying to one side of its staff. */
export function colours(device: string, h = 1.35): Part[] {
  const [y0, z] = [0.2, -0.3];
  const top = y0 + h;
  return [
    box(0.036, h, 0.036, '#6b4a2f', 0, y0, z), taper(0.05, 0.03, 0.1, 0.02, 0.06, GOLD, 0, top, z), taper(0.1, 0.02, 0, 0.02, 0.13, GOLD, 0, top + 0.06, z),
    box(0.54, 0.46, 0.02, WHITE, 0.29, top - 0.5, z, TEAM), box(0.05, 0.5, 0.024, GOLD, 0.575, top - 0.52, z), box(0.58, 0.035, 0.024, GOLD, 0.3, top - 0.535, z), box(0.58, 0.03, 0.024, GOLD, 0.3, top - 0.045, z),
    ...[-0.013, 0.013].flatMap((d) => [box(0.09, 0.44, 0.012, device, 0.28, top - 0.5, z + d), box(0.5, 0.09, 0.012, device, 0.29, top - 0.315, z + d)]),
    ...pair((s) => [box(0.02, 0.24, 0.02, GOLD, 0.02 - s * 0.035, top - 0.28, z + 0.03, { rz: s * 8 })]),
  ];
}
