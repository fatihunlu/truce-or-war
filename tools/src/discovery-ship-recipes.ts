/**
 * The Age of Discovery's warships (decision 0086): the Sloop, which the Archer
 * Ship becomes, and the Frigate, which the Bombard Ship becomes:
 * 'unit:sloop_<nation>@<level>:<part>', 'unit:frigate_<nation>@<level>:<part>'.
 * Every nation builds, rigs and paints its own: the west's square-rigged ships
 * with bowsprit and jibs, Türkiye's lateen xebecs, the junks of China and
 * Mongolia, Japan's castles afloat. What a level adds is a piece of its own
 * ('body+<level>'), kept once in the file and worn from that level on.
 */
import { NATIONS } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { BLACK, BRONZE, CREAM, GOLD, IRON, TEAM, WHITE, arc, box, pair, taper, turned } from './hero-recipes.js';
import {
  DECK, MAST, canvas, cask, castle, castleTop, deckAt, halfBeam, hull, mast, oars, prow, railAt, sideAt, sternFlag, strake, wake, type Hull, type P3, type Sail,
} from './ship-recipes.js';

/* ------------------------------------------------------------- the nations */

interface Paint {
  /** Under the water, the planking, the wales; the castles' walls and what they are trimmed with. */
  readonly low: string;
  readonly side: string;
  readonly rail: string;
  readonly upper: string;
  readonly trim: string;
}
/** A mast at `z` with its sails from the bottom up: [width, height] each, the lowest hung at `top` above the deck. */
interface Mast { readonly z: number; readonly height: number; readonly top: number; readonly sails: readonly (readonly [number, number])[]; readonly cut?: Sail['cut'] }
interface Rig {
  readonly hull: Hull;
  readonly masts: readonly Mast[];
  /** Triangular sails between the foremast and the bowsprit. */
  readonly jibs: number;
}
interface Yard extends Paint {
  readonly sloop: Rig;
  readonly frigate: Rig;
  /** What stands at her stern, on the deck at height `y` whose after end is at `z`; `wide` is half its width. */
  readonly stern: (y: number, z: number, wide: number, big: boolean) => Part[];
}

const WEST_SLOOP: Hull = { len: 2.5, beam: 0.76, free: 0.3, fore: 0.16, aft: 0.2, bow: 0.04, stern: 0.58 };
const WEST_FRIGATE: Hull = { len: 2.85, beam: 0.98, free: 0.42, fore: 0.18, aft: 0.32, bow: 0.05, stern: 0.62 };
const JUNK_SLOOP: Hull = { len: 2.4, beam: 0.8, free: 0.3, fore: 0.24, aft: 0.36, bow: 0.5, stern: 0.76 };
const JUNK_FRIGATE: Hull = { len: 2.75, beam: 1.02, free: 0.4, fore: 0.3, aft: 0.5, bow: 0.52, stern: 0.8 };

/** A lantern on the taffrail. */
const lantern = (x: number, y: number, z: number, r = 0.05): Part[] => [box(0.02, 0.07, 0.02, MAST, x, y, z), turned([[r * 0.6, 0], [r, r * 0.6], [r, r * 1.8], [r * 0.3, r * 2.6], [0, r * 3.2]], '#f2d98a', [x, y + 0.06, z], { sides: 6 }), turned([[r * 1.1, 0], [r * 0.3, r * 0.9], [0, r * 1.5]], GOLD, [x, y + 0.06 + r * 1.8, z], { sides: 6 })];
/** Lit windows across the stern. */
const windows = (y: number, z: number, wide: number, color = '#f2d98a'): Part[] => [-0.62, -0.2, 0.2, 0.62].map((k) => box(wide * 0.3, 0.1, 0.02, color, k * wide, y, z - 0.012));
/** A roof with its corners turned up. */
function tiles(w: number, d: number, h: number, color: string, y: number, z: number, ridge: string): Part[] {
  return [
    taper(w, d, w * 0.5, d * 0.16, h, color, 0, y, z), box(w * 0.54, 0.04, 0.05, ridge, 0, y + h, z), box(w * 1.02, 0.025, d * 1.02, ridge, 0, y - 0.01, z),
    ...pair((x) => [-1, 1].map((k) => taper(0.07, 0.07, 0.02, 0.02, 0.09, ridge, x * w * 0.49, y, z + k * d * 0.49, { rz: -x * 38, rx: k * 38 }))),
  ];
}
/** A horsetail on a pole. */
const horsetail = (x: number, y: number, z: number, h: number, color: string): Part[] => [box(0.022, h, 0.022, MAST, x, y, z), turned([[0.03, 0], [0.085, 0.03], [0.065, 0.1], [0.015, 0.22]], color, [x, y + h - 0.26, z], { sides: 7 }), turned([[0.045, 0], [0, 0.09]], GOLD, [x, y + h - 0.02, z], { sides: 6 })];

const YARDS: Readonly<Record<string, Yard>> = {
  // Varnished ochre under black wales, navy above; two lanterns and a row of windows.
  england: {
    low: '#4a3626', side: '#c08d42', rail: '#2b2724', upper: '#2f3d5c', trim: CREAM,
    sloop: { hull: WEST_SLOOP, jibs: 2, masts: [{ z: 0.58, height: 1.42, top: 0.92, sails: [[0.78, 0.52], [0.54, 0.34]] }, { z: -0.24, height: 1.56, top: 1.02, sails: [[0.88, 0.58], [0.6, 0.38]] }] },
    frigate: { hull: WEST_FRIGATE, jibs: 2, masts: [{ z: 0.72, height: 1.52, top: 0.98, sails: [[0.92, 0.56], [0.64, 0.38]] }, { z: 0.0, height: 1.76, top: 1.16, sails: [[1.08, 0.66], [0.76, 0.44]] }, { z: -0.74, height: 1.42, top: 1.04, sails: [[0.72, 0.42]] }] },
    stern: (y, z, wide, big) => [...windows(y - 0.15, z, wide), ...(big ? [-1, 0, 1] : [-1, 1]).flatMap((k) => lantern(k * wide * 0.7, y + 0.05, z + 0.03, 0.055)), box(wide * 1.7, 0.03, 0.04, CREAM, 0, y - 0.2, z - 0.012)],
  },
  // Royal blue and gold, a gilded sun over the stern, and a lateen on the last mast.
  france: {
    low: '#3d3430', side: '#8a5b38', rail: '#c9a24a', upper: '#3a62a6', trim: GOLD,
    sloop: { hull: { ...WEST_SLOOP, beam: 0.72, aft: 0.26 }, jibs: 1, masts: [{ z: 0.62, height: 1.4, top: 0.9, sails: [[0.72, 0.48], [0.5, 0.34]] }, { z: 0.0, height: 1.6, top: 1.02, sails: [[0.84, 0.56], [0.58, 0.4]] }, { z: -0.72, height: 1.16, top: 0.96, sails: [[0.56, 0.4]], cut: 'lateen' }] },
    frigate: { hull: { ...WEST_FRIGATE, aft: 0.4 }, jibs: 2, masts: [{ z: 0.74, height: 1.54, top: 0.98, sails: [[0.9, 0.54], [0.64, 0.4]] }, { z: 0.02, height: 1.8, top: 1.16, sails: [[1.06, 0.64], [0.76, 0.48]] }, { z: -0.72, height: 1.4, top: 1.2, sails: [[0.72, 0.52]], cut: 'lateen' }] },
    stern: (y, z, wide) => [
      ...windows(y - 0.15, z, wide), ...arc([0, y - 0.02, z], wide * 0.78, -84, 84, 7, 0.05, GOLD, 0.05), turned([[0.1, 0], [0.1, 0.03]], GOLD, [0, y + 0.1, z - 0.02], { rx: 90, sides: 8 }),
      ...[-60, -30, 0, 30, 60].map((a) => taper(0.04, 0.03, 0, 0.02, 0.14, GOLD, Math.sin((a * Math.PI) / 180) * 0.09, y + 0.1 + Math.cos((a * Math.PI) / 180) * 0.09, z, { rz: -a })),
    ],
  },
  // Black and white above red-brown planks, a stepped stern; one tall mast before a lateen, as the Baltic coasters had.
  germany: {
    low: '#43352a', side: '#8c4f35', rail: '#26282c', upper: '#ece5d4', trim: '#26282c',
    sloop: { hull: { ...WEST_SLOOP, len: 2.35, beam: 0.82, bow: 0.12 }, jibs: 1, masts: [{ z: 0.16, height: 1.78, top: 0.96, sails: [[1.0, 0.56], [0.76, 0.38], [0.5, 0.28]] }, { z: -0.7, height: 1.18, top: 0.98, sails: [[0.62, 0.44]], cut: 'lateen' }] },
    frigate: { hull: { ...WEST_FRIGATE, beam: 1.04, bow: 0.14 }, jibs: 1, masts: [{ z: 0.72, height: 1.46, top: 0.96, sails: [[0.92, 0.54], [0.62, 0.36]] }, { z: 0.0, height: 1.96, top: 1.12, sails: [[1.1, 0.62], [0.82, 0.42], [0.54, 0.3]] }, { z: -0.74, height: 1.36, top: 1.18, sails: [[0.7, 0.48]], cut: 'lateen' }] },
    stern: (y, z, wide) => [
      ...windows(y - 0.15, z, wide), ...[[1.7, 0.09], [1.15, 0.18], [0.6, 0.27]].map(([k, h]) => box(wide * k!, h!, 0.05, k! > 1.5 || k! < 1 ? '#26282c' : '#ece5d4', 0, y, z + 0.01)), turned([[0.03, 0], [0.05, 0.04], [0, 0.1]], GOLD, [0, y + 0.27, z + 0.01], { sides: 6 }),
      // The eagle.
      box(0.05, 0.12, 0.03, GOLD, 0, y + 0.08, z - 0.025), ...pair((x) => [box(0.1, 0.035, 0.03, GOLD, x * 0.055, y + 0.14, z - 0.025, { rz: x * 28 })]),
    ],
  },
  // Green and white; a gilt onion dome keeps the lantern.
  russia: {
    low: '#3b3128', side: '#456f4e', rail: '#ece5d4', upper: '#33553d', trim: '#ece5d4',
    sloop: { hull: { ...WEST_SLOOP, len: 2.4, beam: 0.8, bow: 0.1, fore: 0.2 }, jibs: 1, masts: [{ z: 0.5, height: 1.4, top: 0.94, sails: [[0.84, 0.54], [0.58, 0.34]] }, { z: -0.3, height: 1.5, top: 1.04, sails: [[0.86, 0.56], [0.58, 0.34]] }] },
    frigate: { hull: { ...WEST_FRIGATE, beam: 1.02, bow: 0.12, fore: 0.24 }, jibs: 1, masts: [{ z: 0.68, height: 1.5, top: 0.98, sails: [[0.94, 0.56], [0.64, 0.38]] }, { z: -0.06, height: 1.74, top: 1.16, sails: [[1.08, 0.66], [0.74, 0.42]] }, { z: -0.78, height: 1.36, top: 1.04, sails: [[0.68, 0.42]] }] },
    stern: (y, z, wide, big) => [
      ...windows(y - 0.15, z, wide), ...(big ? [-1, 0, 1] : [0]).flatMap((k) => {
        const [x, s] = [k * wide * 0.66, k === 0 ? 1 : 0.72];
        return [turned([[0.075 * s, 0], [0.075 * s, 0.14 * s]], '#ece5d4', [x, y, z + 0.09], { sides: 8 }), turned([[0.07 * s, 0], [0.115 * s, 0.06 * s], [0.1 * s, 0.13 * s], [0.03 * s, 0.22 * s], [0, 0.31 * s]], GOLD, [x, y + 0.14 * s, z + 0.09], { sides: 8 })];
      }),
    ],
  },
  // A xebec: low and long, red with turquoise and gold, three lateens, a pavilion with a crescent at the stern.
  turkiye: {
    low: '#4d2a20', side: '#a04a34', rail: '#e0c078', upper: '#23807d', trim: GOLD,
    sloop: { hull: { len: 2.6, beam: 0.7, free: 0.24, fore: 0.24, aft: 0.32, bow: 0, stern: 0.34 }, jibs: 0, masts: [{ z: 0.66, height: 1.08, top: 1.0, sails: [[0.86, 0.62]] }, { z: -0.02, height: 1.3, top: 1.18, sails: [[1.06, 0.78]] }, { z: -0.68, height: 1.06, top: 0.98, sails: [[0.62, 0.46]] }] },
    frigate: { hull: { len: 2.85, beam: 0.94, free: 0.38, fore: 0.28, aft: 0.44, bow: 0, stern: 0.52 }, jibs: 0, masts: [{ z: 0.74, height: 1.3, top: 1.2, sails: [[1.0, 0.74]] }, { z: 0.0, height: 1.6, top: 1.44, sails: [[1.26, 0.92]] }, { z: -0.68, height: 1.34, top: 1.24, sails: [[0.72, 0.52]] }] },
    stern: (y, z, wide, big) => {
      const [w, s] = [wide * 0.66, big ? 1.15 : 1];
      return [
        ...pair((x) => [0.04, 0.3].map((d) => box(0.03, 0.26 * s, 0.03, GOLD, x * w, y, z + d))), taper(w * 2.3, 0.36, w * 1.9, 0.26, 0.05, '#23807d', 0, y + 0.26 * s, z + 0.17),
        turned([[0.17 * s, 0], [0.165 * s, 0.06 * s], [0.11 * s, 0.13 * s], [0, 0.18 * s]], GOLD, [0, y + 0.26 * s + 0.05, z + 0.17], { sides: 9 }),
        ...arc([0, y + 0.26 * s + 0.05 + 0.27 * s, z + 0.17], 0.05, 45, 315, 5, 0.022, CREAM),
      ];
    },
  },
  // A junk with a felt tent on her stern and horsetails about it.
  mongolia: {
    low: '#3d3a38', side: '#8f6a3c', rail: '#2f5f93', upper: '#c9862f', trim: '#2f5f93',
    sloop: { hull: { ...JUNK_SLOOP, beam: 0.78 }, jibs: 0, masts: [{ z: 0.62, height: 1.14, top: 1.02, sails: [[0.66, 0.6]] }, { z: -0.06, height: 1.44, top: 1.3, sails: [[0.92, 0.88]] }] },
    frigate: { hull: JUNK_FRIGATE, jibs: 0, masts: [{ z: 0.76, height: 1.3, top: 1.16, sails: [[0.76, 0.72]] }, { z: 0.02, height: 1.68, top: 1.5, sails: [[1.1, 1.0]] }] },
    stern: (y, z, wide, big) => {
      const r = big ? 0.26 : 0.22;
      return [
        turned([[r, 0], [r, 0.14], [r * 0.5, 0.25], [r * 0.2, 0.28]], '#f0eadb', [0, y, z + r + 0.05], { sides: 10 }), turned([[r * 1.03, 0], [r * 1.03, 0.04]], '#c9562f', [0, y + 0.1, z + r + 0.05], { sides: 10 }),
        turned([[r * 0.22, 0], [r * 0.22, 0.04]], '#2f5f93', [0, y + 0.265, z + r + 0.05], { sides: 8 }), box(0.11, 0.13, 0.03, '#c9562f', 0, y, z + r * 2 + 0.045),
        ...pair((x) => horsetail(x * wide * 0.86, y + 0.02, z + 0.06, 0.62, x > 0 ? '#2b2622' : '#e8e0cf')),
      ];
    },
  },
  // Three-masted war junk: green and red, eyes on the bow, a tiled pavilion with red pillars.
  china: {
    low: '#33403c', side: '#7c4a30', rail: '#b3372c', upper: '#2f7355', trim: '#b3372c',
    sloop: { hull: JUNK_SLOOP, jibs: 0, masts: [{ z: 0.74, height: 1.0, top: 0.92, sails: [[0.52, 0.52]] }, { z: 0.08, height: 1.42, top: 1.3, sails: [[0.94, 0.9]] }, { z: -0.56, height: 1.14, top: 1.04, sails: [[0.5, 0.48]] }] },
    frigate: { hull: { ...JUNK_FRIGATE, aft: 0.56 }, jibs: 0, masts: [{ z: 0.84, height: 1.18, top: 1.06, sails: [[0.64, 0.62]] }, { z: 0.14, height: 1.7, top: 1.54, sails: [[1.12, 1.04]] }, { z: -0.56, height: 1.34, top: 1.22, sails: [[0.6, 0.56]] }] },
    stern: (y, z, wide, big) => {
      const [w, h] = [wide * 0.72, big ? 0.24 : 0.2];
      return [
        ...pair((x) => [0.06, 0.34].map((d) => turned([[0.022, 0], [0.022, h]], '#b3372c', [x * w, y, z + d], { sides: 6 }))), ...tiles(w * 2.7, 0.46, 0.15, '#3f8a5f', y + h, z + 0.2, GOLD),
        ...(big ? [box(w * 1.1, 0.1, 0.18, '#b3372c', 0, y + h + 0.14, z + 0.2), ...tiles(w * 1.7, 0.32, 0.12, '#3f8a5f', y + h + 0.24, z + 0.2, GOLD)] : []),
        ...pair((x) => [turned([[0.02, 0], [0.045, 0.03], [0.045, 0.07], [0.02, 0.1]], '#d8452f', [x * w * 1.2, y + h - 0.13, z + 0.42], { sides: 7 })]),
      ];
    },
  },
  // Black lacquer and vermilion under a white-walled keep.
  japan: {
    low: '#29282c', side: '#3f3532', rail: '#a5322b', upper: '#ebe3d1', trim: '#2b2a2e',
    sloop: { hull: { len: 2.5, beam: 0.76, free: 0.26, fore: 0.34, aft: 0.16, bow: 0.1, stern: 0.76 }, jibs: 0, masts: [{ z: 0.3, height: 1.42, top: 1.28, sails: [[1.06, 0.82]] }] },
    frigate: { hull: { len: 2.75, beam: 1.02, free: 0.36, fore: 0.36, aft: 0.22, bow: 0.12, stern: 0.82 }, jibs: 0, masts: [{ z: 0.78, height: 1.06, top: 0.96, sails: [[0.68, 0.5]] }, { z: 0.16, height: 1.68, top: 1.52, sails: [[1.26, 0.96]] }] },
    stern: (y, z, wide, big) => {
      const w = wide * (big ? 1.3 : 1.1);
      const house = (at: number, k: number, h: number): Part[] => [
        box(w * k, h, 0.4 * k, '#ebe3d1', 0, at, z + 0.27), ...[-0.32, 0, 0.32].map((x) => box(0.05, h * 0.5, 0.02, '#2b2a2e', x * w * k, at + h * 0.28, z + 0.27 + 0.2 * k)), ...pair((x) => [box(0.02, h * 0.5, 0.2 * k, '#2b2a2e', x * w * k * 0.5, at + h * 0.28, z + 0.27)]),
        ...tiles(w * k * 1.36, 0.6 * k, 0.13 * k, '#4d545c', at + h, z + 0.27, '#363b42'),
      ];
      return [...house(y, 1, 0.17), ...(big ? [...house(y + 0.27, 0.66, 0.14), ...pair((x) => [taper(0.03, 0.05, 0.015, 0.02, 0.1, GOLD, x * w * 0.17, y + 0.5, z + 0.27, { rz: x * 16 })])] : pair((x) => [taper(0.03, 0.05, 0.015, 0.02, 0.09, GOLD, x * w * 0.26, y + 0.31, z + 0.27, { rz: x * 16 })]))];
    },
  },
};

/* --------------------------------------------------------------- fittings */

/** The bowsprit's foot and its end. */
const sprit = (h: Hull, big: boolean): readonly [P3, P3] => {
  const [y, z, len, a] = [railAt(h, 1) - 0.03, h.len / 2 - 0.16, big ? 0.78 : 0.68, (66 * Math.PI) / 180];
  return [[0, y, z], [0, y + Math.cos(a) * len, z + Math.sin(a) * len]];
};
/** Triangular canvas from the masthead down to the bowsprit, its foot let out to one side; it stands, for only what lies across the ship fills. */
function jib(head: P3, tack: P3, clew: P3): Part[] {
  const mid = (a: P3, b: P3, k: number, out: number): P3 => [a[0] + (b[0] - a[0]) * k + out, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const row = (k: number, lift: number, flip: boolean): P3[] => {
    const [p, q] = [mid(head, tack, k, lift), mid(head, clew, k, lift)];
    const r: P3[] = [p, mid(p, q, 0.5, 0.09 * Math.sin(k * Math.PI * 0.8)), q];
    return flip ? r.reverse() : r;
  };
  const ks = [0.03, 0.35, 0.7, 1];
  return [{ loft: ks.map((k) => row(k, 0.004, false)), color: '#fbf5e8' }, { loft: ks.map((k) => row(k, -0.004, true)), color: '#fbf5e8' }];
}
/** Gun ports with their lids up in the side's colour, the guns run out. */
const battery = (h: Hull, zs: readonly number[], s: number, metal: string): Part[] => pair((x) => zs.flatMap((z) => {
  const [px, py] = sideAt(h, z / h.len + 0.5, s, x);
  return [box(0.03, 0.12, 0.13, BLACK, px, py - 0.06, z), turned([[0.045, 0], [0.036, 0.13], [0.046, 0.15], [0.046, 0.18]], metal, [px - x * 0.02, py, z], { rz: -x * 90, sides: 7 }), box(0.12, 0.02, 0.14, WHITE, px + x * 0.055, py + 0.068, z, { rz: x * 18, ...TEAM })];
}));
/** Light guns on forks along the rail. */
const swivels = (h: Hull, ts: readonly number[]): Part[] => pair((x) => ts.flatMap((t) => {
  const [px, py, pz] = sideAt(h, t, 1, x);
  return [box(0.025, 0.07, 0.025, IRON, px - x * 0.02, py, pz), turned([[0.03, 0], [0.024, 0.13], [0.034, 0.15], [0.034, 0.18]], BRONZE, [px - x * 0.07, py + 0.085, pz], { rz: -x * 90, sides: 6 })];
}));
/** The men's hammocks rolled along the rail, to stop shot. */
const hammocks = (h: Hull, ts: readonly number[]): Part[] => pair((x) => ts.map((t) => {
  const [a, b] = [sideAt(h, t - 0.03, 1, x), sideAt(h, t + 0.03, 1, x)];
  return box(0.07, 0.065, Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.92, '#e4d9c0', (a[0] + b[0]) / 2 - x * 0.02, a[1], (a[2] + b[2]) / 2, { ry: (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI });
}));
/** Long streamers of the side from the mastheads. */
const streamers = (rig: Rig, deck: number): Part[] => rig.masts.flatMap((m) => [{ taper: [0.012, 0.15, 0.012, 0.02, 0.72], color: WHITE, p: [0, deck + m.height + 0.1, m.z - 0.02], rx: -100, ...TEAM } satisfies Part, turned([[0.03, 0], [0.05, 0.03], [0, 0.11]], GOLD, [0, deck + m.height + 0.2, m.z], { sides: 6 })]);
/** A door and lit windows in the wall of the quarterdeck, at `t`. */
const bulkhead = (h: Hull, t: number, top: number, trim: string): Part[] => {
  const [y, z, w] = [deckAt(h, t), h.len * (t - 0.5) + 0.012, halfBeam(h, t)];
  const tall = top - y;
  return [box(0.15, tall * 0.74, 0.02, trim, 0, y, z), box(0.11, tall * 0.66, 0.03, '#5a3a24', 0, y, z), ...pair((x) => [box(w * 0.36, tall * 0.34, 0.02, trim, x * w * 0.55, y + tall * 0.36, z), box(w * 0.28, tall * 0.24, 0.03, '#f2d98a', x * w * 0.55, y + tall * 0.41, z)])];
};
const eyes = (h: Hull): Part[] => pair((x) => {
  const [px, py, pz] = sideAt(h, 0.93, 0.74, x);
  return [turned([[0.06, 0], [0.06, 0.02]], CREAM, [px, py, pz], { rz: -x * 80, ry: -x * 24, sides: 8 }), turned([[0.03, 0], [0.03, 0.03]], BLACK, [px, py, pz], { rz: -x * 80, ry: -x * 24, sides: 6 })];
});

/* --------------------------------------------------------------- the ships */

const WESTERN = new Set(['england', 'france', 'germany', 'russia']);
const EASTERN = new Set(['china', 'mongolia']);

function sails(id: string, nation: string, rig: Rig, deck: number, gilt: boolean): Recipe[] {
  const widest = rig.masts.reduce((best, m, i) => (m.sails[0]![0] > rig.masts[best]!.sails[0]![0] ? i : best), 0);
  return rig.masts.map((m, i): Recipe => {
    let top = deck + m.top;
    const parts = m.sails.flatMap(([w, h], j) => {
      // Each sail hangs from its yard down to the one below; those above the first are plain.
      if (j > 0) top += h + 0.03;
      return canvas(nation, { z: m.z, top, w, h, ...(m.cut ? { cut: m.cut } : {}), ...(j > 0 ? { plain: true as const } : {}), ...(nation === 'germany' ? { badge: 'eagle' } : {}) }, gilt ? 2 : 1, i === widest);
    });
    return { id: `${id}:sail${i === 0 ? '' : `-${i + 1}`}`, pivot: { at: [0, 0, m.z] }, parts };
  });
}
/** Masts, bowsprit and jibs. */
function rigging(rig: Rig, deck: number, trim: string, big: boolean): Part[] {
  const h = rig.hull;
  const out = rig.masts.flatMap((m) => mast(h, m.z, deck, m.height, false, trim));
  if (rig.jibs === 0) return out;
  const [foot, end] = sprit(h, big);
  const len = Math.hypot(end[1] - foot[1], end[2] - foot[2]);
  out.push(taper(0.055, 0.055, 0.025, 0.025, len, MAST, foot[0], foot[1], foot[2], { rx: 66 }), turned([[0.02, 0], [0.034, 0.02], [0, 0.06]], GOLD, end, { rx: 66, sides: 6 }));
  const fore = rig.masts[0]!;
  // No higher than the course behind it, whose badge is to be seen.
  const head: P3 = [0, deck + Math.min(fore.height * 0.86, fore.top + 0.12), fore.z + 0.04];
  for (let i = 0; i < rig.jibs; i++) {
    const k = 1 - i * 0.42;
    const tack: P3 = [0, foot[1] + (end[1] - foot[1]) * k, foot[2] + (end[2] - foot[2]) * k];
    // Cut narrow, and let go to her left, so that the forecastle and its men are seen.
    out.push(...jib([0.01, head[1] - i * 0.22, head[2]], tack, [0.2, foot[1] + 0.24 - i * 0.04, h.len / 2 - 0.1 - i * 0.14]));
  }
  return out;
}
const PLACES = [0.3, 0.38, 0.46, 0.54, 0.62, 0.7] as const;

function sloop(nation: string, level: number): Recipe[] {
  const id = `unit:sloop_${nation}@${level}`;
  const y = YARDS[nation]!;
  const { sloop: rig } = y;
  const h = rig.hull;
  const deck = deckAt(h, 0.5);
  const top = castleTop(h, 0, 0.2, 0.08);
  const z0 = -h.len / 2;
  const keep = nation === 'japan';
  // Japan's sloop is decked over and walled from the mast to the stern.
  const walled = keep ? castleTop(h, 0.2, 0.7, 0.1) : 0;
  const body: Part[] = [
    ...castle(h, 0, 0.2, 0.08, y.upper, y.trim), ...rigging(rig, deck, y.trim, false), ...sternFlag(h, top + 0.03, 0), ...y.stern(top, z0, halfBeam(h, 0), false), ...cask(0.14, deck, -0.42, 0.045),
    box(0.24, 0.04, 0.22, y.rail, 0, deck, 0.18), box(0.19, 0.045, 0.17, '#8a6a42', 0, deck, 0.18), ...(EASTERN.has(nation) ? eyes(h) : []),
    ...(keep ? [...castle(h, 0.2, 0.7, 0.1, y.upper, y.trim), ...pair((x) => [0.26, 0.34, 0.42, 0.5, 0.58, 0.65].map((t, i) => box(0.02, i % 2 === 0 ? 0.1 : 0.06, i % 2 === 0 ? 0.15 : 0.05, i % 2 === 0 ? WHITE : BLACK, x * (halfBeam(h, t) + 0.018), walled - (i % 2 === 0 ? 0.13 : 0.11), h.len * (t - 0.5), i % 2 === 0 ? TEAM : {})))] : []),
    ...(nation === 'turkiye' ? [taper(0.07, 0.07, 0.03, 0.03, 0.62, y.rail, 0, railAt(h, 1) - 0.06, h.len / 2 - 0.12, { rx: 74 }), box(halfBeam(h, 0) * 1.5, 0.04, 0.24, DECK, 0, top - 0.04, z0 - 0.08), box(halfBeam(h, 0) * 1.6, 0.05, 0.03, GOLD, 0, top - 0.04, z0 - 0.2)] : []),
  ];
  const fore = castleTop(h, 0.82, 0.94, 0.05);
  const add: readonly (() => Part[])[] = [
    // A forecastle and a chest of arms; hammocks along the rail and tops to fight from; swivel guns; gilding; streamers and an awning.
    () => [...castle(h, 0.82, 0.94, 0.05, y.upper, y.trim), box(0.2, 0.09, 0.12, y.rail, -0.12, keep ? walled : deck, -0.38), box(0.21, 0.03, 0.13, GOLD, -0.12, (keep ? walled : deck) + 0.09, -0.38)],
    () => [...hammocks(h, keep ? [0.74, 0.8] : PLACES.slice(0, 5)), ...rig.masts.slice(0, 2).map((m) => turned([[0.06, 0], [0.1, 0.05], [0.1, 0.11], [0.085, 0.11], [0.085, 0.05]], y.trim, [0, deck + m.height - 0.13, m.z], { sides: 8 }))],
    () => [...swivels(h, keep ? [0.77, 0.86] : [0.34, 0.5, 0.66, 0.86]), ...pair((x) => lantern(x * halfBeam(h, 0) * 0.9, top + 0.04, z0 + 0.02, 0.045))],
    () => [...strake(h, [0.6, 0.65], GOLD, 0.018), ...strake(h, [0.955, 1], GOLD, 0.02), ...pair((x) => [0.05, 0.11, 0.17].map((t) => box(0.014, 0.08, 0.07, '#f2d98a', x * (halfBeam(h, t) + 0.018), top - 0.13, h.len * (t - 0.5))))],
    () => [...streamers(rig, deck), ...pair((x) => [0.05, 0.12, 0.19].map((t) => box(0.018, 0.1, 0.13, WHITE, x * (halfBeam(h, t) + 0.03), top + 0.02, h.len * (t - 0.5), TEAM)))],
  ];
  const [bow, waist] = [level >= 1 ? fore : deckAt(h, 0.86), keep ? walled : deck];
  return [
    { id: `${id}:hull`, parts: hull(h, y) },
    { id: `${id}:body`, parts: body, spots: [[WESTERN.has(nation) ? -0.1 : 0, bow, h.len * 0.375], [-0.15, waist, h.len * 0.11], [0.17, waist, -h.len * 0.08], [0.1, top, -h.len * (keep || nation === 'mongolia' ? 0.25 : 0.32)]] },
    { id: `${id}:own`, parts: prow(nation, h, level >= 3 ? 3 : 1) }, wake(id, h),
    ...sails(id, nation, rig, deck, level === add.length), ...(nation === 'turkiye' || keep ? [oars(id, h, 6)] : []),
    ...add.slice(0, level).map((make, i): Recipe => ({ id: `${id}:body+${i + 1}`, parts: make() })),
  ];
}

function frigate(nation: string, level: number): Recipe[] {
  const id = `unit:frigate_${nation}@${level}`;
  const y = YARDS[nation]!;
  const { frigate: rig } = y;
  const h = rig.hull;
  const deck = deckAt(h, 0.5);
  const top = castleTop(h, 0, 0.26, 0.15);
  const fore = castleTop(h, 0.8, 0.95, 0.09);
  const z0 = -h.len / 2;
  const west = WESTERN.has(nation);
  const body: Part[] = [
    ...castle(h, 0, 0.26, 0.15, y.upper, y.trim), ...castle(h, 0.8, 0.95, 0.09, y.upper, y.trim), ...rigging(rig, deck, y.trim, true), ...sternFlag(h, top + 0.03, 0), ...y.stern(top, z0, halfBeam(h, 0), true),
    ...bulkhead(h, 0.26, top, y.trim),
    // Her gun deck: five a side to begin with.
    ...battery(h, [-0.72, -0.4, -0.08, 0.24, 0.56], 0.66, '#3b3f45'),
    box(0.3, 0.05, 0.26, y.rail, 0, deck, 0.34), box(0.24, 0.055, 0.2, '#8a6a42', 0, deck, 0.34), ...cask(0.3, deck, 0.12), ...cask(-0.32, deck, -0.1),
    ...[0, 1, 2].map((i) => turned([[0.02, 0], [0.036, 0.02], [0.036, 0.045], [0.02, 0.066]], '#2a2b2f', [-0.24 + i * 0.075, deck, 0.56], { sides: 6 })), ...(EASTERN.has(nation) ? eyes(h) : []),
    ...(nation === 'turkiye' ? [taper(0.09, 0.09, 0.035, 0.035, 0.66, y.rail, 0, railAt(h, 1) - 0.07, h.len / 2 - 0.12, { rx: 72 })] : []),
  ];
  const add: readonly (() => Part[])[] = [
    // Hammocks and tops; guns on the upper decks; lights and galleries; the last guns, gilding and streamers.
    () => [...hammocks(h, [0.34, 0.42, 0.5, 0.58, 0.66, 0.74]), ...rig.masts.slice(0, 2).map((m) => turned([[0.07, 0], [0.12, 0.05], [0.12, 0.12], [0.1, 0.12], [0.1, 0.05]], y.trim, [0, deck + m.height - 0.15, m.z], { sides: 8 }))],
    () => [...battery(h, [-0.56, -0.24, 0.08, 0.4], 0.66, BRONZE), ...swivels(h, [0.84, 0.92])],
    () => [...pair((x) => [...lantern(x * halfBeam(h, 0) * 0.92, top + 0.04, z0 + 0.02, 0.06), ...[0.05, 0.12, 0.19].map((t) => box(0.016, 0.1, 0.08, '#f2d98a', x * (halfBeam(h, t) + 0.018), top - 0.17, h.len * (t - 0.5)))]), ...strake(h, [0.6, 0.63], y.trim === GOLD ? CREAM : GOLD, 0.02)],
    () => [
      ...strake(h, [0.955, 1], GOLD, 0.02), ...streamers(rig, deck), box(halfBeam(h, 0.26) * 2 + 0.07, 0.05, 0.035, GOLD, 0, top + 0.055, h.len * -0.24), box(halfBeam(h, 0.8) * 2 + 0.07, 0.05, 0.035, GOLD, 0, fore + 0.055, h.len * 0.3),
      ...pair((x) => [0.09, 0.2].map((t) => turned([[0.04, 0], [0.032, 0.12], [0.042, 0.14], [0.042, 0.17]], BRONZE, [x * (halfBeam(h, t) - 0.01), top + 0.03, h.len * (t - 0.5)], { rz: -x * 90, sides: 7 }))),
    ],
  ];
  return [
    { id: `${id}:hull`, parts: hull(h, y) },
    { id: `${id}:body`, parts: body, spots: [[west ? 0.16 : 0, top, -h.len * (nation === 'japan' || nation === 'mongolia' ? 0.255 : 0.31)], [0.28, deck, 0.5], [-0.28, deck, -0.28], [west ? -0.12 : 0, fore, h.len * 0.37]] },
    { id: `${id}:own`, parts: prow(nation, h, level >= 3 ? 3 : 1) }, wake(id, h), ...sails(id, nation, rig, deck, level === add.length),
    ...add.slice(0, level).map((make, i): Recipe => ({ id: `${id}:body+${i + 1}`, parts: make() })),
  ];
}

/** Sloops have five levels, Frigates four (content UNIT_UPGRADES of the ships they were). */
export const DISCOVERY_SHIPS: readonly Recipe[] = NATIONS.flatMap(({ id }) => [...[0, 1, 2, 3, 4, 5].flatMap((l) => sloop(id, l)), ...[0, 1, 2, 3, 4].flatMap((l) => frigate(id, l))]);
