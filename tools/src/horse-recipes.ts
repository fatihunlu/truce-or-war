/**
 * The horse of every rider (decision 0085): the packs have none. It faces +z,
 * its back at y = 0.87, and is cut where packages/render/src/soldiers.ts HORSE
 * turns it: neck, tail, and four legs that swing at the hip and fold at the
 * knee (what lies below the knee's height folds, so no piece may cross it).
 * Coat, saddlery and the rider's legs are layers, so horses share them.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { BLACK, CREAM, IRON, LEATHER, TEAM, WHITE, box, pair, taper, turned } from './hero-recipes.js';

type Dress = readonly Part[];

export const HORSE_PARTS = ['mount', 'mount-neck', 'mount-tail', 'mount-front-left', 'mount-front-right', 'mount-hind-left', 'mount-hind-right'] as const;

export interface Coat {
  readonly body: string;
  readonly mane: string;
  /** The lower legs, darker or white. */
  readonly socks: string;
  /** A white mark down the face. */
  readonly blaze?: boolean;
}
export interface Steed {
  readonly coat: Coat;
  /** Saddle, cloth and armour on the body, and on the neck and head. */
  readonly tack: Dress;
  readonly bridle: Dress;
  /** Cloth of the rider's legs, and the boots. */
  readonly legs: string;
  readonly boots?: string;
}

const KNEE = 0.27;

const body = (c: Coat): Part[] => [
  // Rump, barrel and chest, turned about the length of the body.
  turned([[0.1, 0], [0.21, 0.05], [0.255, 0.2], [0.235, 0.42], [0.225, 0.62], [0.25, 0.84], [0.2, 0.99], [0.08, 1.05]], c.body, [0, 0.64, -0.55], { rx: 90, sides: 10 }),
  // Withers, thighs and shoulders.
  taper(0.2, 0.42, 0.1, 0.3, 0.08, c.body, 0, 0.83, 0.18),
  ...pair((x) => [taper(0.13, 0.27, 0.16, 0.34, 0.3, c.body, x * 0.17, 0.44, -0.37), taper(0.11, 0.2, 0.14, 0.27, 0.28, c.body, x * 0.17, 0.45, 0.33)]),
];
const neck = (c: Coat): Part[] => [
  taper(0.27, 0.42, 0.17, 0.23, 0.5, c.body, 0, 0.68, 0.34, { rx: 34 }),
  // Head: cheeks, then the muzzle.
  taper(0.2, 0.25, 0.17, 0.2, 0.2, c.body, 0, 1.1, 0.62, { rx: 112 }),
  taper(0.17, 0.2, 0.13, 0.15, 0.22, c.body, 0, 1.03, 0.79, { rx: 112 }),
  taper(0.135, 0.155, 0.125, 0.13, 0.05, c.socks === WHITE ? '#b9a18c' : c.mane, 0, 0.955, 0.98, { rx: 112 }),
  ...pair((x) => [taper(0.07, 0.05, 0.02, 0.02, 0.13, c.body, x * 0.065, 1.17, 0.6, { rx: -8, rz: -x * 10 }), box(0.02, 0.045, 0.05, BLACK, x * 0.097, 1.07, 0.74)]),
  // The mane down the crest, its forelock between the ears.
  ...[0, 1, 2, 3, 4].map((i) => taper(0.095, 0.17, 0.07, 0.13, 0.13, c.mane, 0.012, 0.83 + i * 0.085, 0.17 + i * 0.066, { rx: 10 })),
  taper(0.07, 0.05, 0.03, 0.03, 0.13, c.mane, 0, 1.19, 0.66, { rx: 105 }),
  ...(c.blaze ? [box(0.055, 0.26, 0.02, CREAM, 0, 1.165, 0.7, { rx: 112 })] : []),
];
const tail = (c: Coat): Part[] => [taper(0.1, 0.1, 0.07, 0.08, 0.16, c.mane, 0, 0.65, -0.6, { rx: 24 }), taper(0.05, 0.05, 0.13, 0.12, 0.36, c.mane, 0, 0.31, -0.64, { rx: 4 })];
function leg(c: Coat, x: number, z: number, hind: boolean): Part[] {
  const w = hind ? 0.125 : 0.115;
  return [
    taper(w * 0.82, w * 0.95, w * 1.2, w * 1.7, 0.31, c.body, x, KNEE + 0.002, z),
    taper(0.078, 0.085, 0.1, 0.115, KNEE - 0.09, c.socks, x, 0.088, z),
    taper(0.125, 0.15, 0.09, 0.1, 0.09, '#2b2622', x, 0, z + 0.012),
  ];
}
/** The rider's legs down either side to the stirrups; the renderer keeps them with the horse. */
const riderLegs = (cloth: string, boots: string): Part[] => pair((x) => [
  taper(0.13, 0.15, 0.15, 0.17, 0.24, cloth, x * 0.31, 0.64, 0.06, { rx: -48, rz: x * 14 }),
  taper(0.105, 0.12, 0.13, 0.145, 0.27, boots, x * 0.315, 0.4, 0.04),
  box(0.11, 0.075, 0.23, boots, x * 0.315, 0.345, 0.08),
  box(0.15, 0.02, 0.1, IRON, x * 0.315, 0.325, 0.09),
  box(0.02, 0.36, 0.035, LEATHER, x * 0.262, 0.36, 0.09),
]);

/** A horse standing without a rider, in one piece: for a stable's yard. */
export const standingHorse = (c: Coat): Part[] => [...body(c), ...neck(c), ...tail(c), ...leg(c, 0.13, 0.34, false), ...leg(c, -0.13, 0.34, false), ...leg(c, 0.14, -0.38, true), ...leg(c, -0.14, -0.38, true)];
/** Only its neck and head, looking out over a door. */
export const horseHead = (c: Coat): Part[] => neck(c);

export function horse(id: string, h: Steed): Recipe[] {
  const at = (part: (typeof HORSE_PARTS)[number], ...layers: Dress[]): Recipe[] => layers.map((parts, i) => ({ id: `unit:${id}:${part}${'+'.repeat(i)}`, parts }));
  const legs = [['mount-front-left', 0.13, 0.34, false], ['mount-front-right', -0.13, 0.34, false], ['mount-hind-left', 0.14, -0.38, true], ['mount-hind-right', -0.14, -0.38, true]] as const;
  return [
    ...at('mount', body(h.coat), h.tack, riderLegs(h.legs, h.boots ?? LEATHER)), ...at('mount-neck', neck(h.coat), h.bridle), ...at('mount-tail', tail(h.coat)),
    ...legs.flatMap(([part, x, z, hind]) => at(part, leg(h.coat, x, z, hind))),
  ];
}

/* ---------------------------------------------------------------- saddlery */

/** Straps about the head, and reins to the rider's hand. */
export const bridle = (strap: string, stud: string): Part[] => [
  box(0.205, 0.035, 0.25, strap, 0, 0.995, 0.86, { rx: 22 }), box(0.225, 0.035, 0.27, strap, 0, 1.06, 0.68, { rx: 22 }),
  ...pair((x) => [box(0.02, 0.05, 0.05, stud, x * 0.108, 1.0, 0.87), box(0.015, 0.015, 0.62, strap, x * 0.115, 0.985, 0.55, { rx: 4 })]),
];
/** A saddle with a high front and back, its girth, and the strap across the chest. */
export const saddle = (leather: string, stud: string): Part[] => [
  taper(0.32, 0.4, 0.22, 0.34, 0.07, leather, 0, 0.86, -0.1), taper(0.28, 0.07, 0.18, 0.05, 0.13, leather, 0, 0.88, -0.32, { rx: -14 }), taper(0.2, 0.06, 0.1, 0.04, 0.13, leather, 0, 0.88, 0.1, { rx: 10 }),
  turned([[0.262, 0], [0.262, 0.05]], leather, [0, 0.64, 0.06], { rx: 90, sides: 10 }),
  box(0.505, 0.05, 0.4, leather, 0, 0.64, 0.325), turned([[0.045, 0], [0.03, 0.03]], stud, [0, 0.665, 0.52], { rx: 90, sides: 8 }),
];
/** The cloth under the saddle in the side's colour, with a border: `long` from the back to the front, hanging `drop`. */
export const saddleCloth = (border: string, long = 0.62, drop = 0.3): Part[] => [
  taper(0.6, long, 0.42, long - 0.06, drop, WHITE, 0, 0.88 - drop, -0.12, TEAM),
  taper(0.62, long + 0.02, 0.605, long + 0.01, 0.045, border, 0, 0.865 - drop, -0.12),
];

export const BAY: Coat = { body: '#8a5a36', mane: '#2a1f18', socks: '#3a2a20' };
export const DARK: Coat = { body: '#4c382b', mane: '#1f1814', socks: '#2b211a' };
