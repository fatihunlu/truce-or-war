/**
 * What the soldiers of the Age of Discovery wear on their heads, carry, and
 * ride (decision 0086). Every hat comes as four pieces, for the levels that
 * put lace, gold and a plume on it (army-gear.ts); clothes are in
 * discovery-dress.ts, and discovery-army-recipes.ts puts it all together.
 */
import type { Part } from './asset-recipes.js';
import { BRASS, FELT_BLACK, brimLace, cockade, mitre, tricorn } from './discovery-dress.js';
import type { Side } from './army-gear.js';
import { BLACK, CREAM, GOLD, HAND, LEATHER, RED, TEAM, WHITE, blade, box, hilt, pair, taper, turned } from './hero-recipes.js';
import { over } from './infantry-recipes.js';
import { band } from './worker-recipes.js';

type Dress = readonly Part[];

/** A hat, and what the levels put on it. */
export interface Hat {
  readonly dress: Dress;
  /** White lace, or a band where hats take none. */
  readonly lace: Dress;
  readonly gold: Dress;
  readonly plume: Dress;
}

/* --------------------------------------------------------------------- hats */

/** A plume standing by the hat, white below and the side's colour above, `lean` degrees to the right of the man. */
export function standingPlume(x: number, y: number, z: number, h = 0.42, lean = -8, low: string = CREAM): Part[] {
  const a = (lean * Math.PI) / 180;
  return [
    turned([[0.045, 0], [0.035, 0.05]], GOLD, [x, y, z], { sides: 6 }), taper(0.08, 0.07, 0.125, 0.1, h * 0.5, low, x, y + 0.03, z, { rz: lean }),
    taper(0.13, 0.105, 0.075, 0.06, h * 0.5, WHITE, x - Math.sin(a) * h * 0.5, y + 0.03 + Math.cos(a) * h * 0.5, z, { rz: lean, ...TEAM }),
  ];
}
/** A ring laid round a hat at a height. */
const ring = (color: string, r: number, y: number, h = 0.045, top = r): Part => turned([[r, 0], [top, h]], color, [0, y, -0.01], { sides: 12, open: true });

/**
 * The three-cornered hat with its ribbon, over the hair. Four nations wear it, so the felt, its edge, its lace
 * and what is pinned to it are each nation's own.
 */
export const cocked = (hair: Dress, o: { readonly color?: string; readonly r?: number; readonly edge?: string; readonly lace?: string; readonly more?: Dress; readonly plume?: Dress } = {}): Hat => {
  const { color = FELT_BLACK, r = 0.53 } = o;
  return {
    dress: [...tricorn(color, o.edge ?? '#4a4a52', { r }), ...cockade(), ...hair, ...(o.more ?? [])], lace: brimLace(o.lace ?? CREAM, r, 0.69, 0.006, 0.065),
    gold: [...brimLace(GOLD, r, 0.688, 0.013, 0.062), box(0.035, 0.16, 0.02, GOLD, 0.185, 0.75, 0.265, { ry: 40, rx: -14 })],
    plume: o.plume ?? standingPlume(0.25, 0.8, 0.16),
  };
};
/** Tufts of wool at the three corners of a cocked hat of radius `r`. */
export const tufts = (color: string, core: string, r: number): Part[] => [[0, r, 0.76], [120, r, 0.76], [240, r, 0.76]].flatMap(([d, out, y]) => {
  const a = (d! * Math.PI) / 180;
  const at = (up: number): readonly [number, number, number] => [Math.sin(a) * out!, y! + up, -0.01 + Math.cos(a) * out!];
  return [turned([[0.035, 0], [0.078, 0.05], [0, 0.125]], color, at(0), { sides: 5 }), turned([[0.045, 0], [0, 0.035]], core, at(0.1), { sides: 4 })];
});
/** A mitre `h` tall, its front of one colour with a border, the bag behind it in the side's. */
export const mitred = (front: string, edge: string, h: number, hair: Dress, o: { readonly team?: true; readonly badge?: string } = {}): Hat => ({
  dress: [...mitre(front, edge, h, o.team ? TEAM : {}), ...hair],
  // A little flap over the brow, and a bigger tuft.
  lace: [taper(0.44, 0.03, 0.3, 0.03, h * 0.24, CREAM, 0, 0.7, 0.325, { rx: -6 }), ring(CREAM, 0.342, 0.672, 0.06), turned([[0.03, 0], [0.085, 0.05], [0.06, 0.12], [0, 0.15]], CREAM, [0, 0.665 + h, 0.185], { sides: 7 })],
  gold: [turned([[0.125, 0], [0.12, 0.02], [0.05, 0.045]], o.badge ?? GOLD, [0, 0.7 + h * 0.5, 0.295 - h * 0.05], { rx: 84, sides: 8 }), ...[-0.09, 0, 0.09].map((x) => taper(0.05, 0.03, 0, 0.02, 0.11, GOLD, x, 0.7 + h * 0.62, 0.29 - h * 0.06, { rx: -6, rz: -x * 160 })), ring(GOLD, 0.35, 0.668, 0.05)],
  plume: [turned([[0.03, 0], [0.09, 0.06], [0.05, 0.2], [0, 0.26]], WHITE, [0, 0.76 + h, 0.18], { sides: 7, ...TEAM }), turned([[0.05, 0], [0.04, 0.05]], GOLD, [0, 0.735 + h, 0.18], { sides: 6 })],
});
/** A tall cap of bear's fur, its bag of the side's colour showing at the crown, a brass plate on its front. */
export const bearskin = (fur: string, hair: Dress, h = 0.46): Hat => ({
  dress: [
    turned([[0.35, 0], [0.4, 0.08], [0.39, h * 0.66], [0.27, h * 0.94], [0.1, h]], fur, [0, 0.66, -0.01]), turned([[0.2, 0], [0.15, 0.035]], WHITE, [0, 0.63 + h * 0.94, -0.13], { rx: -38, sides: 8, ...TEAM }),
    taper(0.24, 0.03, 0.16, 0.03, 0.17, BRASS, 0, 0.73, 0.385, { rx: -3 }), ...hair,
  ],
  lace: [turned([[0.408, 0], [0.408, 0.045]], CREAM, [0, 0.9, -0.01], { rz: 13, sides: 12, open: true }), turned([[0.04, 0], [0.05, 0.05], [0.03, 0.17]], CREAM, [0.4, 0.62, 0.08], { sides: 6 })],
  gold: [taper(0.3, 0.035, 0.2, 0.035, 0.24, GOLD, 0, 0.705, 0.39, { rx: -3 }), turned([[0.07, 0], [0.05, 0.03]], RED, [0, 0.82, 0.41], { rx: 88, sides: 8 }), ring(GOLD, 0.4, 0.668, 0.05)],
  plume: standingPlume(0.36, 0.8, 0.1, 0.5, -10),
});
/** A fur cap with a bag of the side's colour falling to one side. */
export const furCap = (fur: string, hair: Dress, h = 0.28, bag: string = GOLD): Hat => ({
  dress: [
    turned([[0.345, 0], [0.39, 0.07], [0.38, h * 0.8], [0.3, h]], fur, [0, 0.66, -0.01]), turned([[0.31, 0], [0.24, 0.07], [0.1, 0.1]], WHITE, [0, 0.64 + h, -0.01], TEAM),
    taper(0.2, 0.18, 0.05, 0.06, 0.4, WHITE, 0.24, 0.7 + h, -0.05, { rz: -146, ...TEAM }), turned([[0.02, 0], [0.045, 0.05], [0.02, 0.1]], bag, [0.475, 0.58, -0.05], { sides: 6 }), ...hair,
  ],
  lace: [turned([[0.402, 0], [0.402, 0.04]], CREAM, [0, 0.66 + h * 0.5, -0.01], { rz: 10, sides: 12, open: true }), turned([[0.402, 0], [0.402, 0.03]], CREAM, [0, 0.66 + h * 0.3, -0.01], { rz: -10, sides: 12, open: true })],
  gold: [turned([[0.09, 0], [0.085, 0.02], [0.03, 0.04]], GOLD, [0, 0.66 + h * 0.5, 0.375], { rx: 88, sides: 8 }), ring(GOLD, 0.322, 0.645 + h, 0.05, 0.3), turned([[0.03, 0], [0.065, 0.05], [0.025, 0.13]], GOLD, [0.48, 0.55, -0.05], { sides: 6 })],
  plume: standingPlume(-0.2, 0.62 + h, 0.24, 0.46, 6),
});
/** A tall felt cap, a streamer of the side's colour wound about it and flying from its top. */
export const mirliton = (color: string, hair: Dress, h = 0.42): Hat => ({
  dress: [
    turned([[0.335, 0], [0.32, h * 0.5], [0.27, h], [0.1, h + 0.02]], color, [0, 0.67, -0.01]), turned([[0.342, 0], [0.33, 0.075]], WHITE, [0, 0.79, -0.01], { rz: -15, sides: 10, open: true, ...TEAM }),
    taper(0.2, 0.03, 0.1, 0.03, 0.34, WHITE, 0.26, 0.98, -0.1, { rz: -122, rx: -8, ...TEAM }), ...hair,
  ],
  lace: [turned([[0.352, 0], [0.349, 0.02]], CREAM, [0, 0.772, -0.01], { rz: -15, sides: 10, open: true }), turned([[0.337, 0], [0.33, 0.02]], CREAM, [0, 0.864, -0.01], { rz: -15, sides: 10, open: true }), ring(CREAM, 0.282, 0.655 + h, 0.035, 0.275)],
  gold: [ring(GOLD, 0.35, 0.662, 0.05), turned([[0.08, 0], [0.075, 0.02], [0.03, 0.04]], GOLD, [0, 0.93, 0.3], { rx: 84, sides: 8 }), ring(GOLD, 0.29, 0.645 + h, 0.05, 0.28)],
  plume: standingPlume(-0.17, 0.64 + h, 0.2, 0.44, 5),
});
/** A leather or steel helmet under a brush of hair in the side's colour, a cloth wound round its foot. */
export const dragoonHelmet = (metal: string, cloth: string, hair: Dress): Hat => ({
  dress: [
    turned([[0.33, 0], [0.325, 0.09], [0.26, 0.22], [0.1, 0.3]], metal, [0, 0.68, -0.01]), ring(cloth, 0.345, 0.69, 0.07, 0.34), taper(0.42, 0.18, 0.3, 0.14, 0.03, metal, 0, 0.67, 0.36, { rx: 10 }),
    ...over(0.3, -58, 88, 0.05, 0.06, BRASS), ...over(0.36, -52, 92, 0.11, 0.13, WHITE, TEAM), ...hair,
  ],
  lace: [ring(CREAM, 0.353, 0.7, 0.045, 0.35), ...pair((x) => [turned([[0.065, 0], [0.03, 0.03]], CREAM, [x * 0.335, 0.74, 0], { rz: -x * 90, sides: 7 })])],
  gold: [taper(0.43, 0.19, 0.31, 0.15, 0.02, GOLD, 0, 0.698, 0.365, { rx: 10 }), taper(0.16, 0.03, 0.1, 0.03, 0.12, GOLD, 0, 0.77, 0.325, { rx: -12 }), ring(GOLD, 0.36, 0.668, 0.035)],
  plume: standingPlume(0.33, 0.76, 0.06, 0.46, -8),
});
/** A round hat with one side of its brim pinned up, a band in the side's colour. */
export const roundHat = (color: string, hair: Dress, sprig = '#4f7a3a'): Hat => ({
  dress: [
    turned([[0.47, 0], [0.47, 0.025], [0.3, 0.05]], color, [0, 0.69, -0.01], { sides: 12, rz: 5 }), turned([[0.3, 0], [0.28, 0.14], [0.17, 0.2]], color, [0, 0.71, -0.01]), band(0.315, 0.73, 0.06),
    taper(0.42, 0.03, 0.3, 0.03, 0.24, color, 0.33, 0.7, 0, { ry: 90, rx: 8 }), ...hair,
  ],
  lace: [turned([[0.485, 0], [0.485, 0.035]], CREAM, [0, 0.683, -0.01], { sides: 12, rz: 5, open: true })],
  gold: [turned([[0.075, 0], [0.07, 0.02]], GOLD, [0.36, 0.84, 0], { rz: -84, sides: 8 }), ring(GOLD, 0.322, 0.722, 0.022), ring(GOLD, 0.316, 0.788, 0.02)],
  plume: [taper(0.1, 0.08, 0.15, 0.1, 0.2, sprig, 0.36, 0.82, -0.02, { rz: -8 }), taper(0.15, 0.1, 0.06, 0.05, 0.18, WHITE, 0.39, 1.015, -0.02, { rz: -8, ...TEAM })],
});
/** A cone of reed or lacquer: `ribs` of gold with the gilding, the side's colour round its middle. */
export const cone = (color: string, r: number, h: number, rim: string, more: Dress = [], hair: Dress = []): Hat => {
  const at = (k: number): readonly [number, number] => [r * k, h * (1 - k) + 0.035];
  const [r1, y1] = at(0.62);
  const [r2, y2] = at(0.45);
  return {
    dress: [turned([[r, 0], [r * 0.97, 0.035], [r * 0.5, h * 0.55 + 0.02], [0.03, h]], color, [0, 0.67, -0.01], { sides: 12 }), turned([[r * 1.02, 0], [r * 1.02, 0.03]], rim, [0, 0.662, -0.01], { sides: 12 }), ...more, ...hair],
    lace: [turned([[r1 + 0.012, 0], [r2 + 0.012, y2 - y1]], WHITE, [0, 0.682 + y1, -0.01], { sides: 12, open: true, ...TEAM }), turned([[r1 + 0.03, 0], [r1 + 0.014, 0.012]], CREAM, [0, 0.674 + y1, -0.01], { sides: 12, open: true })],
    gold: [turned([[r * 1.04, 0], [r * 1.035, 0.045]], GOLD, [0, 0.655, -0.01], { sides: 12, open: true }), turned([[0.105, 0], [0.1, 0.02]], GOLD, [0, 0.685 + h * 0.36, r * 0.68], { rx: 32, sides: 9 }), turned([[0.13, 0], [0.06, 0.05], [0.02, 0.13]], GOLD, [0, 0.65 + h, -0.01], { sides: 8 })],
    plume: standingPlume(0.02, 0.68 + h, -0.08, 0.36, -4),
  };
};
/** What lace, gold and a plume do for a hat with a round rim of radius `r` at `y`, its top at `top`. */
export const trims = (r: number, y: number, top: number, o: { readonly badge?: number; readonly plume?: Dress; readonly lace?: Dress } = {}): Omit<Hat, 'dress'> => ({
  lace: o.lace ?? [ring(WHITE, r + 0.012, y + 0.012, 0.055), ring(CREAM, r + 0.016, y, 0.016), ring(CREAM, r + 0.012, y + 0.066, 0.014)].map((p, i) => (i === 0 ? { ...p, ...TEAM } : p)),
  gold: [ring(GOLD, r + 0.02, y - 0.03, 0.036), turned([[0.085, 0], [0.08, 0.02], [0.03, 0.04]], GOLD, [0, y + (o.badge ?? 0.12), r - 0.03], { rx: 82, sides: 8 }), turned([[0.06, 0], [0.065, 0.03], [0.02, 0.13]], GOLD, [0, top - 0.02, -0.01], { sides: 7 })],
  plume: o.plume ?? standingPlume(0.2, y + 0.12, 0.2, 0.44, -10),
});

/* ----------------------------------------------------------------- the levels */

/** A roll of cloth on each shoulder, fringed, standing out past the hat; then the same in gold. */
export const wing = (side: Side, color: string, fringe: string): Part[] => [
  turned([[0.155, 0], [0.13, 0.05], [0.05, 0.075]], color, [side * 0.3, 0.33, -0.01], { sides: 8, rz: side * -20 }), turned([[0.175, 0], [0.16, 0.035]], fringe, [side * 0.3, 0.315, -0.01], { sides: 8, rz: side * -20 }),
];

/* -------------------------------------------------------------------- hands */

const [X, Y, Z] = HAND;
/** A grenade in the left hand, its match burning. */
export const grenade = (): Part[] => [
  turned([[0.03, 0], [0.09, 0.04], [0.1, 0.1], [0.06, 0.17]], '#33343a', [-X, Y - 0.05, Z + 0.02], { sides: 8 }), turned([[0.035, 0], [0.03, 0.05]], BRASS, [-X, Y + 0.11, Z + 0.02], { sides: 6 }),
  turned([[0.03, 0], [0.065, 0.05], [0, 0.15]], '#ff9a2a', [-X, Y + 0.15, Z + 0.02], { sides: 5 }),
];
/** A grenadier's short sword. */
export const hanger = (): Part[] => [...hilt(0.16, BRASS), box(0.02, 0.17, 0.02, BRASS, X, 0, Z + 0.075), ...blade([X, 0.19, Z], 0.48, 3, 9, 0.07, 0.006)];
/** Horns folded forward past the muzzle: the rest that a steppe gun is fired from, and stabs with. */
export const forkedRest = (h: number): Part[] => pair((s) => [box(0.02, 0.5, 0.025, LEATHER, X + s * 0.04, Y + h * 0.5, Z + 0.09), taper(0.03, 0.03, 0.006, 0.01, 0.32, CREAM, X + s * 0.05, Y + h * 0.5 + 0.48, Z + 0.09, { rz: -s * 7 })]);
/** A powder horn slung at the hip. */
export const powderHorn = (color = '#d9c9a0'): Part[] => [turned([[0.025, 0], [0.06, 0.1], [0.055, 0.2]], color, [0.24, 0.05, 0.12], { rz: -34, sides: 6 }), turned([[0.06, 0], [0.06, 0.03]], BRASS, [0.345, 0.205, 0.12], { rz: -34, sides: 6 }), box(0.03, 0.4, 0.41, LEATHER, 0, 0.16, -0.03, { rz: 36 })];
/** A bandolier of flasks across the breast, with a pouch. */
export const bandolier = (strap: string, flask: string): Part[] => [box(0.085, 0.38, 0.42, strap, 0, 0.17, -0.03, { rz: -40 }), ...[0, 1, 2, 3].map((i) => turned([[0.03, 0], [0.03, 0.08], [0.014, 0.1]], flask, [-0.13 + i * 0.075, 0.33 - i * 0.052, 0.205], { sides: 6 })), box(0.14, 0.13, 0.08, LEATHER, 0.23, 0.11, 0.12)];

/* ---------------------------------------------------------------- the horse */

/** The horse's cloth in the side's colour, its hind corners drawn out to points, bordered. */
export const shabraque = (border: string, long = 0.6, drop = 0.3): Part[] => [
  taper(0.6, long, 0.42, long - 0.04, drop, WHITE, 0, 0.88 - drop, -0.12, TEAM), taper(0.618, long + 0.02, 0.6, long + 0.01, 0.045, border, 0, 0.862 - drop, -0.12),
  ...pair((x) => [taper(0.02, 0.27, 0.02, 0.03, 0.34, border, x * 0.292, 0.73, -0.36, { rx: -108, rz: x * 14 }), taper(0.022, 0.2, 0.022, 0.02, 0.27, WHITE, x * 0.299, 0.735, -0.36, { rx: -108, rz: x * 14, ...TEAM })]),
];
/** Pistols in their holsters before the saddle, and the cloak rolled behind it. */
export const travelling = (caps: string, roll: string): Part[] => [
  ...pair((x) => [taper(0.08, 0.1, 0.12, 0.14, 0.22, LEATHER, x * 0.24, 0.68, 0.24, { rx: -26, rz: x * -10 }), taper(0.14, 0.16, 0.08, 0.1, 0.07, caps, x * 0.22, 0.875, 0.145, { rx: -26, rz: x * -10 })]),
  turned([[0.085, 0], [0.085, 0.52]], roll, [0.26, 0.96, -0.44], { rz: 90, sides: 8 }), ...pair((x) => [box(0.035, 0.18, 0.18, BLACK, x * 0.14, 0.87, -0.44)]),
];
/** A breast strap hung with crescents, and a collar of the same. */
export const breastStrap = (strap: string, boss: string): Part[] => [
  box(0.54, 0.06, 0.42, strap, 0, 0.62, 0.34), ...[-0.17, 0, 0.17].map((x) => turned([[0.06, 0], [0.05, 0.02], [0.02, 0.04]], boss, [x, 0.645, 0.545 - Math.abs(x) * 0.2], { rx: 90, sides: 7 })), ...[-0.085, 0.085].map((x) => taper(0.02, 0.02, 0.06, 0.03, 0.12, boss, x, 0.51, 0.55)),
];
/** Gold along the edge of the horse's cloth, and on its brow. */
export const goldCloth = (long = 0.6, drop = 0.3): Part[] => [
  taper(0.632, long + 0.03, 0.612, long + 0.02, 0.055, GOLD, 0, 0.857 - drop, -0.12), ...pair((x) => [taper(0.018, 0.3, 0.018, 0.03, 0.37, GOLD, x * 0.29, 0.73, -0.355, { rx: -108, rz: x * 14 }), turned([[0.055, 0], [0.045, 0.02]], GOLD, [x * 0.33, 0.7, -0.44], { rz: -x * 80, sides: 7 })]),
];

/** A breastplate over the coat, its edges `trim`, the side's sash across it. */
export const breastplate = (metal: string, trim: string): Part[] => [
  taper(0.45, 0.375, 0.49, 0.39, 0.2, metal, 0, 0.235, -0.03), box(0.47, 0.03, 0.4, trim, 0, 0.225, -0.03), taper(0.05, 0.03, 0.05, 0.03, 0.19, trim, 0, 0.24, 0.165), box(0.09, 0.36, 0.42, WHITE, 0, 0.17, -0.03, { rz: 38, ...TEAM }),
];
export const DARK_PLATE = '#3a3d44';
