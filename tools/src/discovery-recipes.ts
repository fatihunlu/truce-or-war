/**
 * The Age of Discovery's looks (decision 0086, phase 3) of the city's town and
 * the Guardhouse, of the seven buildings that looked the same in every age
 * before it, and the Explorers' Guild. The Academy, the Library and the Culture
 * Center keep theirs with their other ages, in their own files.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { GLASS, GLOW, TIMBER, WATER, archWindow, ring } from './civic-parts.js';
import {
  CHALK, CHALK_DARK, GRAVEL, IRON, LEAF, OAK, OAK_DARK, OCHRE, PLANK, ROSE, ROSE_DARK, STUCCO, awning, balustrade, cask, clock, crate, cupola, dormer, flag, globe, group, gun, hipped, house,
  lamp, mansard, sack, sash, shot, stack, topiary, vane,
} from './discovery-parts.js';
import { GOLD, box, gable, pair, taper, turned } from './hero-hall-recipes.js';
import { BAY, DARK, horseHead, standingHorse, type Coat } from './horse-recipes.js';

const WHITE = '#ffffff';
const GREY_HORSE: Coat = { body: '#d3cdc3', mane: '#8f8a83', socks: '#b9b2a8' };

/** A narrow town house, its gable toward the camera: stepped like a stair, or curved to a round top. */
function gabled(x: number, z: number, w: number, h: number, d: number, base: number, wall: string, curved = false): Part[] {
  const front = z + d / 2;
  const steps: readonly (readonly [number, number])[] = curved ? [[0.98, 0.05], [0.8, 0.07], [0.64, 0.07], [0.44, 0.06]] : [[1, 0.08], [0.76, 0.08], [0.52, 0.08], [0.28, 0.08]];
  const out: Part[] = [
    box(w, h, d, wall, x, base, z), box(w + 0.03, 0.05, d + 0.03, CHALK_DARK, x, base, z),
    gable(d - 0.04, w * 0.78, w + 0.06, WHITE, x, base + h - 0.01, z - 0.04, { ry: 90, team: true }),
    box(w + 0.02, 0.025, 0.05, CHALK, x, base + h * 0.42, front), box(w + 0.02, 0.025, 0.05, CHALK, x, base + h - 0.01, front),
    // The door with its light, and windows over it.
    box(0.1, 0.2, 0.03, CHALK, x - w * 0.2, base, front), box(0.07, 0.17, 0.04, OAK_DARK, x - w * 0.2, base, front), ...sash(x + w * 0.2, base + 0.08, front, w * 0.24, h * 0.22),
    ...[-0.24, 0.24].flatMap((dx) => sash(x + dx * w, base + h * 0.54, front, w * 0.22, h * 0.3, dx > 0 ? GLOW : undefined)),
  ];
  let y = base + h;
  for (const [share, rise] of steps) {
    out.push(box(w * share, rise, 0.06, wall, x, y, front - 0.03), box(w * share + 0.03, 0.02, 0.075, CHALK, x, y + rise - 0.005, front - 0.03));
    y += rise;
  }
  if (curved) out.push(turned([[w * 0.2, 0], [w * 0.2, 0.05]], CHALK, x, y - 0.02, front - 0.055, { rx: 90, sides: 12 }));
  else out.push(turned([[0, 0], [0.03, 0.025], [0, 0.06]], GOLD, x, y, front - 0.03, { sides: 6 }));
  out.push(...sash(x, base + h + 0.05, front, w * 0.2, 0.12));
  return out;
}

/** The town: a town hall under a clock tower, stepped and curved gables along the square, and an obelisk over its fountain. */
export const DISCOVERY_TOWN: Recipe = {
  id: 'building:city_center@4',
  parts: [
    box(2.5, 0.08, 2.5, '#c3ab88', 0, 0, 0),
    // The square before the hall, laid in two stones.
    box(1.5, 0.012, 0.86, GRAVEL, 0.3, 0.08, 0.52), box(1.22, 0.016, 0.6, '#cdbb97', 0.3, 0.08, 0.52),
    // The town hall: arches below, tall windows above, a mansard roof.
    ...house(0, -0.78, 1.98, 0.98, 0.74, 0.08, { floors: 2, windows: 8, lit: [9, 14], skip: [0, 1, 2, 3, 4, 5, 6, 7] }),
    ...[-0.83, -0.59, -0.35, 0.35, 0.59, 0.83].flatMap((x) => archWindow(x, 0.1, -0.405, 0.15, 0.36, x === 0.59 ? GLOW : GLASS, CHALK)),
    ...mansard(0, -0.78, 1.98, 0.74, 0.4, 1.06, 6, [1]),
    // The middle bay with its pediment, door and steps.
    box(0.6, 1.1, 0.2, STUCCO, 0, 0.08, -0.36), box(0.66, 0.06, 0.24, CHALK, 0, 1.14, -0.36),
    ...pair((s) => [box(0.06, 1.0, 0.04, CHALK, s * 0.26, 0.12, -0.25)]),
    gable(0.26, 0.2, 0.72, CHALK, 0, 1.2, -0.36, { ry: 90 }), gable(0.24, 0.26, 0.82, WHITE, 0, 1.205, -0.4, { ry: 90, team: true }),
    turned([[0.055, 0], [0.055, 0.03]], GOLD, 0, 1.28, -0.235, { rx: 90, sides: 10 }),
    ...archWindow(0, 0.1, -0.255, 0.2, 0.4, OAK_DARK, CHALK), ...[-0.13, 0.13].flatMap((x) => sash(x, 0.68, -0.255, 0.11, 0.32, GLOW)),
    box(0.5, 0.05, 0.24, CHALK_DARK, 0, 0.08, -0.16), box(0.38, 0.09, 0.14, CHALK_DARK, 0, 0.08, -0.2),
    ...stack(-0.74, -0.86, 1.3, 0.42), ...stack(0.74, -0.86, 1.3, 0.42),
    // The clock tower.
    box(0.46, 1.12, 0.46, STUCCO, 0, 1.1, -0.82), ...pair((s) => [box(0.07, 1.04, 0.07, CHALK, s * 0.21, 1.14, -0.61)]),
    box(0.54, 0.06, 0.54, CHALK, 0, 2.18, -0.82), ...clock(0, 1.94, -0.59, 0.13),
    ...balustrade(0, -0.58, 0.46, 2.24), ...pair((s) => balustrade(s * 0.24, -0.82, 0.46, 2.24, 90)),
    ...cupola(0, -0.82, 0.19, 0.38, 2.24),
    // Town houses along the square.
    ...gabled(-0.93, 0.36, 0.34, 0.62, 0.56, 0.08, ROSE), ...gabled(-0.56, 0.36, 0.34, 0.7, 0.56, 0.08, OCHRE, true),
    ...gabled(0.95, 0.12, 0.34, 0.66, 0.5, 0.08, '#c9d3cc', true),
    // The fountain under its obelisk.
    turned([[0.27, 0], [0.27, 0.1], [0.23, 0.1], [0.23, 0.06], [0, 0.06]], CHALK, 0.3, 0.09, 0.52, { sides: 8 }), turned([[0.23, 0], [0.23, 0.012]], WATER, 0.3, 0.155, 0.52, { sides: 8 }),
    box(0.15, 0.17, 0.15, CHALK_DARK, 0.3, 0.12, 0.52), box(0.18, 0.03, 0.18, CHALK, 0.3, 0.28, 0.52), taper(0.11, 0.11, 0.06, 0.06, 0.62, CHALK, 0.3, 0.31, 0.52), taper(0.065, 0.065, 0, 0, 0.09, GOLD, 0.3, 0.93, 0.52),
    ...lamp(-0.22, 0.86, 0.09), ...lamp(0.8, 0.86, 0.09), ...topiary(-0.22, 0.2, 0.08, 0.8), ...topiary(0.66, 0.16, 0.08, 0.8),
  ],
};
/** A sentry box in stripes of the side's colour, its door toward the camera. */
const sentryBox = (x: number, z: number, base: number): Part[] => [
  ...Array.from({ length: 6 }, (_, i): Part => box(0.26, 0.095, 0.26, i % 2 ? CHALK : WHITE, x, base + i * 0.095, z, i % 2 ? {} : { team: true })),
  box(0.15, 0.44, 0.02, '#2c2622', x, base + 0.02, z + 0.126), taper(0.34, 0.34, 0.03, 0.03, 0.2, IRON, x, base + 0.57, z), turned([[0, 0], [0.032, 0.03], [0, 0.07]], GOLD, x, base + 0.75, z, { sides: 6 }),
];

/** Muskets stacked in a pyramid, bayonets fixed. */
const stackedArms = (x: number, z: number, base: number): Part[] => [0, 120, 240].flatMap((ry) => group([
  box(0.03, 0.2, 0.045, OAK, 0, 0, 0.13, { rx: -14 }), box(0.018, 0.3, 0.02, IRON, 0, 0.19, 0.085, { rx: -14 }), box(0.01, 0.12, 0.012, '#dfe5ea', 0, 0.47, 0.012, { rx: -14 }),
], x, base, z, ry));

/** The Guardhouse: a brick watch house under a bell, its porch between two sentry boxes. */
export const DISCOVERY_GUARDHOUSE: Recipe = {
  id: 'building:police_station@4',
  parts: [
    box(1.9, 0.08, 1.9, '#b9a88c', 0, 0, 0), box(0.5, 0.014, 0.9, GRAVEL, 0, 0.08, 0.48),
    ...house(0, -0.36, 1.42, 0.72, 0.92, 0.08, { wall: ROSE, floors: 1, windows: 4, lit: [3], skip: [1, 2] }),
    ...mansard(0, -0.36, 1.42, 0.92, 0.36, 0.8, 2, [0]),
    // The porch: the way in stays open for the guards.
    box(0.52, 0.06, 0.3, CHALK_DARK, 0, 0.08, 0.22), ...pair((s) => [turned([[0.05, 0], [0.05, 0.04], [0.035, 0.06], [0.032, 0.5], [0.05, 0.53], [0.05, 0.56]], CHALK, s * 0.22, 0.13, 0.32, { sides: 8 })]),
    box(0.58, 0.07, 0.34, CHALK, 0, 0.69, 0.22), gable(0.36, 0.17, 0.62, CHALK, 0, 0.76, 0.22, { ry: 90 }), gable(0.34, 0.21, 0.72, WHITE, 0, 0.765, 0.18, { ry: 90, team: true }),
    box(0.34, 0.54, 0.03, CHALK, 0, 0.1, 0.1), box(0.26, 0.48, 0.04, '#231c17', 0, 0.1, 0.1), turned([[0.05, 0], [0.05, 0.03]], GOLD, 0, 0.83, 0.39, { rx: 90, sides: 10 }),
    // The alarm bell under its own small roof.
    ...pair((s) => [box(0.04, 0.3, 0.04, CHALK, s * 0.12, 1.12, -0.36), box(0.04, 0.3, 0.04, CHALK, s * 0.12, 1.12, -0.14)]),
    turned([[0.075, 0], [0.05, 0.05], [0.04, 0.13], [0, 0.15]], GOLD, 0, 1.2, -0.25, { sides: 8 }), taper(0.38, 0.38, 0.03, 0.03, 0.24, WHITE, 0, 1.41, -0.25, { team: true }), ...vane(0, 1.62, -0.25),
    ...stack(-0.5, -0.5, 1.06, 0.34), ...flag(0.56, -0.74, 0.08, 1.95, 0.36),
    ...sentryBox(-0.72, 0.56, 0.08), ...sentryBox(0.72, 0.56, 0.08), ...lamp(-0.42, 0.72, 0.08), ...lamp(0.42, 0.72, 0.08), ...stackedArms(-0.76, 0.12, 0.08),
  ],
};

/** A stalk of maize with its cob. */
const maize = (x: number, z: number, base: number, k: number): Part[] => [
  turned([[0.045, 0], [0.075, 0.12], [0.02, 0.36], [0, 0.4]], k % 2 ? '#5f9142' : '#74a24c', x, base, z, { sides: 5 }), box(0.045, 0.1, 0.045, '#f0c33c', x + 0.045, base + 0.15, z + 0.03, { rz: -18 }), box(0.028, 0.07, 0.028, '#d9b56a', x, base + 0.37, z),
];

/** A scarecrow in an old coat of the side's colour. */
const scarecrow = (x: number, z: number, base: number): Part[] => [
  box(0.035, 0.62, 0.035, OAK, x, base, z), box(0.42, 0.035, 0.035, OAK, x, base + 0.42, z), taper(0.22, 0.12, 0.15, 0.09, 0.26, WHITE, x, base + 0.24, z, { team: true }), ...pair((s) => [box(0.14, 0.08, 0.07, WHITE, x + s * 0.13, base + 0.4, z, { team: true })]),
  turned([[0.04, 0], [0.065, 0.05], [0.045, 0.12]], '#e6cf98', x, base + 0.5, z, { sides: 7 }), turned([[0.13, 0], [0.12, 0.02], [0.05, 0.03], [0.045, 0.09]], OAK_DARK, x, base + 0.61, z, { sides: 7 }),
];

/** The Farm: hedges for fences, maize and tulips beside the wheat, a scarecrow and a seed drill. The furrows at x = -0.46 and +0.46 stay clear for the farmer. */
const FARM: Recipe = {
  id: 'building:farm@4',
  parts: [
    box(1.94, 0.06, 1.94, '#75543a', 0, 0, 0),
    ...pair((s) => [box(0.24, 0.2, 1.62, '#dcbb48', s * 0.74, 0.06, 0), ...[-0.6, -0.2, 0.2, 0.6].map((z) => box(0.25, 0.035, 0.05, '#c39d33', s * 0.74, 0.24, z))]),
    // Two rows of maize up the middle, tulips before them.
    box(0.58, 0.05, 1.2, '#5d4030', 0, 0.06, -0.2),
    ...pair((s) => Array.from({ length: 6 }, (_, i) => maize(s * 0.16, -0.72 + i * 0.2 + (s > 0 ? 0.06 : 0), 0.1, i + (s > 0 ? 1 : 0))).flat()),
    box(0.58, 0.06, 0.34, '#5d4030', 0, 0.06, 0.66),
    ...['#d64541', '#f3c64a', '#f1eee4', '#c2549a'].flatMap((c, r) => Array.from({ length: 5 }, (_, i): Part => turned([[0.012, 0], [0.03, 0.05], [0.022, 0.09]], c, (i - 2) * 0.115, 0.12, 0.545 + r * 0.08, { sides: 5 }))),
    // Hedges all round, a white gate on the lane.
    ...pair((s) => [box(0.09, 0.2, 1.94, LEAF, s * 0.925, 0, 0), box(0.07, 0.05, 1.9, '#5f8f49', s * 0.925, 0.2, 0), box(0.62, 0.2, 0.09, LEAF, s * 0.62, 0, 0.925), box(0.6, 0.05, 0.07, '#5f8f49', s * 0.62, 0.2, 0.925), box(0.07, 0.32, 0.07, CHALK, s * 0.3, 0, 0.925)]),
    box(1.94, 0.2, 0.09, LEAF, 0, 0, -0.925), box(1.9, 0.05, 0.07, '#5f8f49', 0, 0.2, -0.925),
    ...[0.09, 0.19].map((y) => box(0.54, 0.035, 0.03, CHALK, 0, y, 0.925)), box(0.56, 0.03, 0.028, CHALK, 0, 0.13, 0.925, { rz: 13 }),
    ...scarecrow(0, 0.36, 0.08),
  ],
};

/** A log lying along x (or turned), its cut ends pale. */
const log = (x: number, y: number, z: number, r: number, len: number, ry = 90): Part[] => group([turned([[r, 0], [r, len]], '#80562f', 0, 0, -len / 2, { rx: 90, sides: 8 }), turned([[r * 0.84, 0], [r * 0.84, len + 0.012]], '#d9b47c', 0, 0, -len / 2 - 0.006, { rx: 90, sides: 8 })], x, y, z, ry);

/** Sawn boards in a pile, spaced to dry. */
const boards = (x: number, z: number, base: number, w: number, rows: number, ry = 0): Part[] => group(Array.from({ length: rows }, (_, i) => [box(w, 0.035, 0.3, i % 2 ? '#d5ae75' : PLANK, 0, i * 0.055, 0), ...(i < rows - 1 ? pair((s) => [box(0.03, 0.02, 0.3, OAK, s * w * 0.36, i * 0.055 + 0.035, 0)]) : [])]).flat(), x, base, z, ry);

/** The Woodcutter Camp: a timber yard with a boarded shed on a brick foot, a pit saw at work, a log wagon and piles of sawn boards. */
const WOODCUTTER_CAMP: Recipe = {
  id: 'building:woodcutter_camp@4',
  parts: [
    box(1.86, 0.04, 1.86, '#a88d64', 0, 0, 0),
    box(1.12, 0.2, 0.82, ROSE, -0.32, 0.03, -0.44), box(1.08, 0.52, 0.78, '#a97b4b', -0.32, 0.22, -0.44), ...[-0.72, -0.45, -0.19, 0.08].map((x) => box(0.03, 0.52, 0.03, OAK_DARK, x, 0.22, -0.045)),
    box(1.14, 0.05, 0.84, CHALK_DARK, -0.32, 0.72, -0.44),
    box(0.42, 0.44, 0.03, CHALK, -0.52, 0.12, -0.045), box(0.36, 0.4, 0.045, '#33261c', -0.52, 0.12, -0.045), ...sash(-0.05, 0.38, -0.05, 0.13, 0.2, GLOW),
    taper(1.32, 1.02, 0.5, 0.05, 0.46, WHITE, -0.32, 0.76, -0.44, { team: true }), ...stack(0.0, -0.56, 0.9, 0.4),
    // The pit saw: a log on trestles, the long blade standing in it.
    ...pair((s) => [box(0.05, 0.36, 0.05, OAK, 0.34 + s * 0.42, 0.03, 0.42, { rx: 16 }), box(0.05, 0.36, 0.05, OAK, 0.34 + s * 0.42, 0.03, 0.62, { rx: -16 }), box(0.05, 0.05, 0.26, OAK_DARK, 0.34 + s * 0.42, 0.34, 0.52)]),
    ...log(0.34, 0.48, 0.52, 0.1, 1.06), box(0.2, 0.5, 0.012, '#c4ccd3', 0.42, 0.24, 0.6), box(0.3, 0.035, 0.035, OAK_DARK, 0.42, 0.74, 0.6), box(0.3, 0.035, 0.035, OAK_DARK, 0.42, 0.21, 0.6), turned([[0.2, 0], [0.09, 0.06], [0, 0.08]], '#e5c88f', 0.42, 0.03, 0.62, { sides: 8 }),
    ...boards(-0.6, 0.42, 0.04, 0.6, 5, 4), ...boards(-0.56, 0.76, 0.04, 0.5, 3, -6), ...log(0.66, 0.13, -0.32, 0.1, 0.6, 0), ...log(0.45, 0.13, -0.3, 0.1, 0.6, 0), ...log(0.56, 0.3, -0.31, 0.1, 0.6, 0),
  ],
};

/** The Mine: an engine house whose great beam pumps the shaft dry, the winding frame over it and ore on its way out by rail. */
const MINE: Recipe = {
  id: 'building:mine@4',
  parts: [
    { glb: 'castle:rocks-large', p: [-0.34, 0, -0.34], s: 0.9 }, { glb: 'castle:rocks-small', p: [-0.62, 0, 0.42], s: 0.64 },
    box(1.24, 0.05, 1.7, '#8d7f6c', 0.26, 0, 0.02),
    // The engine house.
    box(0.62, 1.06, 0.66, ROSE, 0.52, 0.04, -0.5), box(0.68, 0.06, 0.72, CHALK_DARK, 0.52, 0.04, -0.5), box(0.7, 0.06, 0.74, CHALK, 0.52, 1.06, -0.5), hipped(0.52, -0.5, 0.62, 0.66, 0.3, 1.12),
    ...archWindow(0.52, 0.1, -0.165, 0.2, 0.42, '#33261c', CHALK), ...archWindow(0.34, 0.66, -0.165, 0.11, 0.26, GLOW, CHALK),
    turned([[0.11, 0], [0.085, 1.2], [0.11, 1.24], [0.1, 1.32]], ROSE_DARK, 0.8, 0.05, -0.76, { sides: 8 }), { ...turned([[0.09, 0], [0.09, 0.02]], IRON, 0.8, 1.36, -0.76, { sides: 8 }), smoke: true },
    // The beam: it rocks in the wall, its curved head over the pump rods.
    box(0.15, 0.15, 0.92, OAK_DARK, 0.62, 0.84, 0.12, { rx: 9 }), box(0.17, 0.05, 0.1, IRON, 0.62, 0.9, 0.16, { rx: 9 }), box(0.17, 0.34, 0.09, IRON, 0.62, 0.62, 0.58, { rx: 9 }), box(0.03, 0.56, 0.03, '#c4ccd3', 0.62, 0.14, 0.62), box(0.22, 0.24, 0.12, CHALK, 0.62, 0.66, -0.14),
    // The winding frame over the shaft.
    box(0.78, 0.12, 0.5, '#6f665a', 0.44, 0.04, 0.5), box(0.62, 0.02, 0.34, '#1f1b18', 0.44, 0.155, 0.5),
    ...pair((s) => [box(0.05, 0.8, 0.05, OAK, 0.24 + s * 0.15, 0.1, 0.68, { rx: -12, rz: s * 6 }), box(0.05, 0.8, 0.05, OAK, 0.24 + s * 0.15, 0.1, 0.32, { rx: 12, rz: s * 6 })]),
    box(0.26, 0.05, 0.14, OAK_DARK, 0.24, 0.87, 0.5), turned([[0.19, 0], [0.19, 0.04], [0.145, 0.04], [0.145, 0]], '#8f3f30', 0.24, 1.06, 0.48, { rx: 90, sides: 14, open: true }),
    ...[0, 45, 90, 135].map((rz) => box(0.026, 0.32, 0.024, OAK_DARK, 0.24 + Math.sin((rz * Math.PI) / 180) * 0.16, 1.06 - Math.cos((rz * Math.PI) / 180) * 0.16, 0.5, { rz })), box(0.012, 0.86, 0.012, '#d9cba8', 0.08, 0.2, 0.5),
    // Rails, and a tub of ore on them.
    ...pair((s) => [box(0.025, 0.03, 0.78, IRON, -0.22 + s * 0.1, 0.06, 0.5)]), ...[0.18, 0.36, 0.54, 0.72, 0.86].map((z) => box(0.32, 0.02, 0.05, OAK_DARK, -0.22, 0.045, z)),
    ...pair((s) => [turned([[0.05, 0], [0.05, 0.03]], IRON, -0.22 + s * 0.12 - 0.015, 0.12, 0.42, { rz: -90, sides: 8 }), turned([[0.05, 0], [0.05, 0.03]], IRON, -0.22 + s * 0.12 - 0.015, 0.12, 0.62, { rz: -90, sides: 8 })]),
    taper(0.2, 0.3, 0.3, 0.42, 0.18, OAK, -0.22, 0.13, 0.52), turned([[0.16, 0], [0.1, 0.07], [0, 0.11]], '#7f8a94', -0.22, 0.3, 0.52, { sides: 6 }), box(0.07, 0.05, 0.07, '#c8d2da', -0.18, 0.37, 0.54, { ry: 30 }),
  ],
};

/** A stall: a counter under a striped awning. */
const stall = (x: number, z: number, base: number, goods: readonly Part[], stripe: string = CHALK): Part[] => [
  box(0.62, 0.24, 0.3, PLANK, x, base, z), box(0.66, 0.025, 0.34, OAK, x, base + 0.23, z), box(0.62, 0.13, 0.02, WHITE, x, base + 0.1, z + 0.155, { team: true }),
  ...awning(x, z - 0.02, 0.78, 0.5, base + 0.66, base, stripe), ...pair((s) => [box(0.03, 0.72, 0.03, TIMBER, x + s * 0.36, base, z - 0.24)]), ...group(goods, x, base + 0.255, z),
];
/** Rows of fruit, spice or bread on a counter: heaps of `colors`. */
const heaps = (colors: readonly string[]): Part[] => colors.map((c, i) => turned([[0.075, 0], [0.045, 0.06], [0, 0.085]], c, ((i + 0.5) / colors.length - 0.5) * 0.56, 0, 0.02, { sides: 7 }));
/** A porcelain vase in blue and white. */
const vase = (x: number, z: number, y: number, s = 1): Part[] => group([turned([[0.03, 0], [0.055, 0.05], [0.05, 0.1], [0.022, 0.14], [0.035, 0.17]], '#f4f6f8', 0, 0, 0, { sides: 8 }), turned([[0.0575, 0], [0.0535, 0.035]], '#3b6db3', 0, 0.055, 0, { sides: 8 })], x, y, z, 0, s);

/** The Market: the exchange. An arcaded hall under a gilded ship, striped stalls before it and goods from three seas between them. */
const MARKET: Recipe = {
  id: 'building:market@4',
  parts: [
    box(2.7, 0.08, 2.7, '#bba583', 0, 0, 0), box(0.62, 0.014, 1.7, GRAVEL, 0, 0.08, 0.5),
    ...house(0, -0.9, 2.42, 0.94, 0.72, 0.08, { wall: ROSE, floors: 2, windows: 9, lit: [10, 15], skip: [0, 1, 2, 3, 4, 5, 6, 7, 8] }),
    ...[-1.0, -0.67, -0.34, 0.34, 0.67, 1.0].flatMap((x) => archWindow(x, 0.1, -0.535, 0.21, 0.36, x === -0.67 || x === 1 ? GLOW : '#2c2622', CHALK)),
    ...mansard(0, -0.9, 2.42, 0.72, 0.36, 1.02, 6, [4]),
    box(0.62, 1.04, 0.14, CHALK, 0, 0.08, -0.52), ...archWindow(0, 0.1, -0.445, 0.3, 0.52, '#2c2622', CHALK_DARK), ...clock(0, 0.86, -0.445, 0.11), gable(0.2, 0.18, 0.74, CHALK, 0, 1.12, -0.52, { ry: 90 }), gable(0.2, 0.22, 0.82, WHITE, 0, 1.125, -0.56, { ry: 90, team: true }),
    ...stack(-0.92, -0.96, 1.26, 0.36), ...cupola(0, -0.94, 0.16, 0.24, 1.36, false),
    // The gilded ship that turns with the wind.
    box(0.014, 0.18, 0.014, GOLD, 0, 1.86, -0.94), taper(0.18, 0.07, 0.3, 0.1, 0.08, GOLD, 0, 2.02, -0.94), ...[-0.07, 0.05].map((x) => box(0.012, 0.22, 0.012, GOLD, x, 2.09, -0.94)), taper(0.11, 0.012, 0.07, 0.012, 0.15, '#f1ce6a', -0.07, 2.13, -0.93), taper(0.1, 0.012, 0.06, 0.012, 0.13, '#f1ce6a', 0.05, 2.12, -0.93),
    ...stall(-0.88, -0.02, 0.08, heaps(['#d9622b', '#e9b93a', '#8c3b2a', '#c9a35c'])), ...stall(0.88, -0.02, 0.08, [...vase(-0.2, 0, 0), ...vase(-0.06, 0.03, 0, 1.2), ...vase(0.09, 0, 0), ...vase(0.21, 0.02, 0, 0.85)]),
    ...stall(-0.88, 0.86, 0.08, [...[-0.18, 0, 0.18].map((x) => turned([[0.075, 0], [0.085, 0.03], [0.075, 0.065]], '#eec14f', x, 0, 0, { sides: 10 })), turned([[0.07, 0], [0.08, 0.03], [0.07, 0.06]], '#c8452f', -0.09, 0.066, 0, { sides: 10 })]),
    ...stall(0.88, 0.86, 0.08, [['#b5433a', -0.19], ['#3f7d5a', -0.06], ['#d8a23c', 0.07], ['#5a4b8a', 0.2]].map(([c, x]) => turned([[0.05, 0], [0.05, 0.26]], c as string, x as number, 0.05, -0.13, { rx: 90, sides: 8 }))),
    // The great scales.
    turned([[0.14, 0], [0.14, 0.05], [0.04, 0.08], [0.03, 0.62]], OAK_DARK, 0, 0.08, 0.3, { sides: 8 }), box(0.56, 0.035, 0.035, GOLD, 0, 0.68, 0.3, { rz: 5 }), turned([[0, 0], [0.04, 0.035], [0, 0.08]], GOLD, 0, 0.7, 0.3, { sides: 6 }),
    ...pair((s) => [box(0.01, 0.24, 0.01, IRON, s * 0.26, 0.44 + s * 0.022, 0.3), turned([[0.05, 0], [0.1, 0.03]], GOLD, s * 0.26, 0.42 + s * 0.022, 0.3, { sides: 9 })]), turned([[0.06, 0], [0.03, 0.05], [0, 0.06]], '#7b4a2b', 0.26, 0.465, 0.3, { sides: 6 }), box(0.06, 0.05, 0.06, IRON, -0.26, 0.42, 0.3),
    // Tea chests, casks, sacks and a barrow.
    ...crate(-0.32, 1.1, 0.08, 0.2, 8), ...crate(-0.34, 1.08, 0.24, 0.16, -14, '#b0824c'), ...cask(-0.34, 0.76, 0.08), ...cask(0.32, 0.72, 0.08, 1, '#74502f'), ...cask(0.46, 0.6, 0.08, 0.9),
    sack(0.32, 1.08, 0.08, '#8a5b36'), sack(0.44, 1.18, 0.08, '#dcc79a'), sack(0.3, 1.22, 0.08, '#c98a3a', 0.85), ...lamp(-0.42, -0.36, 0.08), ...lamp(0.42, -0.36, 0.08),
  ],
};

/** The outline of a fort with four arrow-headed bastions, `grow` wider all round, at height y: right, back, left, front. */
function star(y: number, grow: number): (readonly [number, number, number])[] {
  const tip = 1.36 + grow, shoulder = 1.14 + grow, neck = 0.66 + grow * 0.6, wall = 0.86 + grow, flank = 0.5;
  // One corner's five points, from the front-right one; the others follow by quarter turns.
  const corner: readonly (readonly [number, number])[] = [[flank, wall], [neck, shoulder], [tip, tip], [shoulder, neck], [wall, flank]];
  const out: (readonly [number, number, number])[] = [];
  for (let k = 0; k < 4; k++) for (const [x, z] of corner) out.push(k === 0 ? [x, y, z] : k === 1 ? [z, y, -x] : k === 2 ? [-x, y, -z] : [-z, y, x]);
  return [...out, out[0]!];
}
/** A square with as many points as a star, so a skin can run between them. */
const court = (y: number, half: number): (readonly [number, number, number])[] => star(y, 0).map(([x, , z]) => [Math.sign(x) * half * Math.min(1, Math.abs(x) / 0.86), y, Math.sign(z) * half * Math.min(1, Math.abs(z) / 0.86)] as const);

/** The Fort: low sloping walls with four arrow-headed bastions, guns behind grassy ramparts, watch turrets on the points and a garrison house within. */
const FORT: Recipe = {
  id: 'building:fort@4',
  parts: [
    box(2.92, 0.03, 2.92, '#8c9a62', 0, 0, 0),
    { loft: [star(0.03, 0.08), star(0.4, 0)], color: ROSE }, { loft: [star(0.4, 0), star(0.4, 0.035), star(0.46, 0.035), star(0.46, 0)], color: CHALK },
    { loft: [star(0.46, 0), star(0.6, -0.02), star(0.6, -0.12), star(0.46, -0.13)], color: ROSE_DARK }, { loft: [star(0.6, -0.018), star(0.605, -0.12)], color: '#7f9c55' },
    { loft: [star(0.46, -0.13), court(0.46, 0.62)], color: '#7f9c55' }, { loft: [court(0.46, 0.62), court(0.05, 0.6)], color: ROSE_DARK }, box(1.24, 0.03, 1.24, GRAVEL, 0, 0.03, 0),
    // The gate in the front wall, its bridge and the arms over it.
    box(0.46, 0.66, 0.2, CHALK, 0, 0.03, 0.88), box(0.54, 0.06, 0.26, CHALK_DARK, 0, 0.68, 0.88), gable(0.24, 0.14, 0.52, WHITE, 0, 0.74, 0.88, { ry: 90, team: true }), ...archWindow(0, 0.04, 0.985, 0.24, 0.44, '#231c17', CHALK_DARK), ...[-0.06, 0, 0.06].map((x) => box(0.016, 0.3, 0.02, IRON, x, 0.12, 1.012)),
    box(0.4, 0.05, 0.42, OAK, 0, 0.03, 1.2), ...[1.05, 1.17, 1.29].map((z) => box(0.41, 0.012, 0.03, OAK_DARK, 0, 0.08, z)), turned([[0.045, 0], [0.045, 0.02]], GOLD, 0, 0.6, 0.98, { rx: 90, sides: 10 }),
    // The garrison house, the powder store and the flag.
    ...house(0, -0.12, 0.92, 0.62, 0.58, 0.05, { floors: 2, windows: 4, lit: [5] }), ...mansard(0, -0.12, 0.92, 0.58, 0.34, 0.68, 3), ...stack(0.3, -0.2, 0.9, 0.3), ...flag(-0.34, -0.12, 0.98, 0.92, 0.46),
    // Turrets on the points, guns between them, shot at hand.
    ...[[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap(([sx, sz]) => [
      turned([[0.04, 0], [0.13, 0.12], [0.13, 0.4], [0.155, 0.42], [0.155, 0.45]], CHALK, sx! * 1.24, 0.38, sz! * 1.24, { sides: 8 }), turned([[0.17, 0], [0.1, 0.11], [0, 0.2]], WHITE, sx! * 1.24, 0.83, sz! * 1.24, { sides: 8, team: true }), turned([[0, 0], [0.028, 0.025], [0, 0.06]], GOLD, sx! * 1.24, 1.01, sz! * 1.24, { sides: 6 }),
      box(0.05, 0.12, 0.02, '#231c17', sx! * 1.24, 0.6, sz! * 1.24 + 0.125), ...gun(sx! * 0.93, sz! * 0.93, 0.46, (Math.atan2(sx!, sz!) * 180) / Math.PI, 0.7),
    ]),
    ...gun(-0.7, 0, 0.46, -90, 0.6), ...gun(0.7, 0, 0.46, 90, 0.6), ...shot(-0.6, 0.72, 0.46, 0.028), ...shot(0.6, 0.72, 0.46, 0.028), ...cask(0.62, -0.72, 0.46, 0.7), ...cask(-0.62, -0.72, 0.46, 0.7),
  ],
};

/** A straw figure on a post, for bayonet drill. */
const dummy = (x: number, z: number, base: number): Part[] => [box(0.04, 0.5, 0.04, OAK, x, base, z), box(0.34, 0.035, 0.035, OAK, x, base + 0.36, z), turned([[0.07, 0], [0.1, 0.08], [0.09, 0.2], [0.04, 0.24]], '#dcc07a', x, base + 0.2, z, { sides: 7 }), turned([[0.03, 0], [0.06, 0.05], [0, 0.12]], '#e8d199', x, base + 0.45, z, { sides: 7 }), turned([[0.05, 0], [0.05, 0.012]], '#c8452f', x, base + 0.27, z + 0.092, { rx: 90, sides: 8 })];
/** A field drum, hooped in the side's colour. */
const fieldDrum = (x: number, z: number, base: number): Part[] => [turned([[0.085, 0], [0.085, 0.14]], WHITE, x, base, z, { sides: 10, team: true }), ...[0, 0.12].map((y) => turned([[0.092, 0], [0.092, 0.025]], CHALK, x, base + y, z, { sides: 10 })), turned([[0.08, 0], [0.08, 0.006]], '#f3ead2', x, base + 0.143, z, { sides: 10 })];

/** The Barracks: two storeys of brick round a parade ground, with stacked arms, drums and straw figures for bayonet drill. */
const BARRACKS: Recipe = {
  id: 'building:barracks@4',
  parts: [
    box(2.7, 0.07, 2.7, '#b7a281', 0, 0, 0), box(1.86, 0.016, 1.6, GRAVEL, 0.36, 0.07, 0.42),
    ...house(0, -0.92, 2.6, 0.96, 0.7, 0.07, { wall: ROSE, floors: 2, windows: 11, lit: [1, 13, 20], skip: [4, 5, 6, 16] }), ...mansard(0, -0.92, 2.6, 0.7, 0.36, 1.03, 8, [1, 6]),
    // The gate, with crossed swords over it.
    box(0.66, 1.08, 0.16, CHALK, 0, 0.07, -0.55), ...archWindow(0, 0.09, -0.465, 0.32, 0.56, '#231c17', CHALK_DARK), gable(0.22, 0.2, 0.78, CHALK, 0, 1.15, -0.55, { ry: 90 }), gable(0.22, 0.25, 0.88, WHITE, 0, 1.155, -0.6, { ry: 90, team: true }),
    turned([[0.13, 0], [0.13, 0.02]], WHITE, 0, 0.86, -0.468, { rx: 90, sides: 12, team: true }), ...pair((s) => [box(0.028, 0.36, 0.016, '#e6ebf0', s * 0.09, 0.7, -0.44, { rz: s * 32 }), box(0.09, 0.022, 0.02, GOLD, s * 0.075, 0.735, -0.436, { rz: s * 32 })]),
    ...stack(-0.8, -1.0, 1.26, 0.38), ...stack(0.8, -1.0, 1.26, 0.38),
    // The wing with the armoury.
    ...house(-0.98, 0.0, 0.6, 0.72, 1.12, 0.07, { wall: ROSE, floors: 1, windows: 2, lit: [1] }), taper(0.72, 1.24, 0.05, 0.7, 0.34, WHITE, -0.98, 0.79, 0.0, { team: true }),
    // The parade ground.
    ...stackedArms(-0.28, 0.02, 0.085), ...stackedArms(0.08, 0.02, 0.085), ...stackedArms(0.44, 0.02, 0.085), ...dummy(1.08, -0.2, 0.085), ...dummy(1.08, 0.16, 0.085), ...dummy(1.08, 0.52, 0.085),
    ...gun(0.36, 0.62, 0.085, -24, 1.05), ...shot(0.7, 0.72, 0.085, 0.036), ...fieldDrum(-0.36, 0.52, 0.085), ...fieldDrum(-0.16, 0.6, 0.085), ...fieldDrum(-0.26, 0.55, 0.23), ...flag(-0.42, 0.98, 0.07, 1.7, 0.46),
    // White rails and gate posts along the front.
    ...pair((s) => [box(0.09, 0.42, 0.09, CHALK, 0.36 + s * 0.36, 0.07, 1.27), turned([[0, 0], [0.05, 0.045], [0, 0.1]], CHALK, 0.36 + s * 0.36, 0.49, 1.27, { sides: 7 })]),
    ...[[-0.66, 1.3], [1.02, 0.6]].flatMap(([x, w]) => [box(w!, 0.03, 0.03, CHALK, x!, 0.3, 1.27), box(w!, 0.03, 0.03, CHALK, x!, 0.18, 1.27), ...Array.from({ length: Math.round(w! / 0.2) + 1 }, (_, i, all = Math.round(w! / 0.2)) => box(0.035, 0.3, 0.035, CHALK, x! + (i / all - 0.5) * (w! - 0.03), 0.07, 1.27))]),
  ],
};

/** The Stable: a riding school. Arched loose boxes with horses looking out, a clock over the gate and a ring with white rails. */
const STABLE: Recipe = {
  id: 'building:stable@4',
  parts: [
    box(2.7, 0.07, 2.7, '#b7a281', 0, 0, 0),
    ...house(0, -0.9, 2.56, 0.66, 0.78, 0.07, { wall: OCHRE, floors: 1, windows: 0 }), hipped(0, -0.9, 2.56, 0.78, 0.44, 0.73),
    ...[-1.04, -0.68, 0.68, 1.04].flatMap((x) => archWindow(x, 0.09, -0.505, 0.24, 0.48, '#2c2622', CHALK)), ...[-1.04, -0.68, 0.68, 1.04].map((x) => box(0.23, 0.2, 0.05, '#5f7f4a', x, 0.09, -0.49)),
    ...group(horseHead(BAY), -1.04, -0.22, -0.72, 0, 0.6), ...group(horseHead(GREY_HORSE), 1.04, -0.22, -0.72, 0, 0.6),
    // The gatehouse with its clock and a gilded horse.
    box(0.72, 0.98, 0.94, CHALK, 0, 0.07, -0.86), ...pair((s) => [box(0.1, 0.98, 0.06, OCHRE, s * 0.3, 0.07, -0.385)]), ...archWindow(0, 0.09, -0.385, 0.34, 0.54, '#2c2622', CHALK_DARK), ...clock(0, 0.88, -0.385, 0.11), box(0.8, 0.06, 1.02, CHALK_DARK, 0, 1.05, -0.86),
    hipped(0, -0.86, 0.72, 0.94, 0.3, 1.11), ...cupola(0, -0.86, 0.15, 0.2, 1.28, false),
    ...group([taper(0.2, 0.06, 0.24, 0.07, 0.09, GOLD, 0, 0.12, 0), taper(0.06, 0.05, 0.05, 0.04, 0.13, GOLD, 0.11, 0.18, 0, { rz: -24 }), box(0.11, 0.05, 0.045, GOLD, 0.2, 0.28, 0, { rz: -20 }), ...[-0.08, 0.07].map((x) => box(0.025, 0.13, 0.03, GOLD, x, 0, 0)), box(0.09, 0.025, 0.025, GOLD, -0.16, 0.18, 0, { rz: 24 })], 0, 1.72, -0.86),
    ...stack(-0.92, -1.0, 1.0, 0.34),
    // The ring: sand, white rails, a horse at work and a jump.
    turned([[0.86, 0], [0.86, 0.02]], '#e2cf9f', 0.24, 0.07, 0.46, { sides: 16 }), ...ring(0.24, 0.46, 0.84, 16, 0, 360, (x, z, w, ry, i) => (i === 7 ? [] : [box(w, 0.028, 0.028, CHALK, x, 0.29, z, { ry }), box(w, 0.028, 0.028, CHALK, x, 0.17, z, { ry })])),
    ...ring(0.24, 0.46, 0.86, 16, -11.25, 348.75, (x, z) => [box(0.04, 0.26, 0.04, CHALK, x, 0.07, z)]),
    ...group(standingHorse(DARK), 0.36, 0.09, 0.4, 112, 0.54), ...group([taper(0.56, 0.5, 0.4, 0.44, 0.26, WHITE, 0, 0.63, -0.1, { team: true }), taper(0.26, 0.34, 0.18, 0.28, 0.08, OAK_DARK, 0, 0.87, -0.08)], 0.36, 0.09, 0.4, 112, 0.54),
    ...pair((s) => [box(0.05, 0.26, 0.05, CHALK, -0.18, 0.09, 0.62 + s * 0.2)]), ...[0.1, 0.2].map((y, i) => box(0.04, 0.035, 0.4, i ? CHALK : WHITE, -0.18, 0.09 + y, 0.62, i ? {} : { team: true })),
    // Hay, a trough and pails by the wall.
    ...[[0, 0], [0, 0.27], [0.17, 0.13]].map(([y, dz]) => box(0.3, 0.17, 0.24, y === 0 ? '#dcb955' : '#e6c768', -1.08, 0.07 + y!, 0.0 + dz!)), box(0.44, 0.12, 0.2, CHALK_DARK, -1.08, 0.07, 0.72), box(0.38, 0.02, 0.14, WATER, -1.08, 0.18, 0.72), turned([[0.05, 0], [0.065, 0.11]], OAK, -1.08, 0.07, 1.0, { sides: 8 }), turned([[0.05, 0], [0.065, 0.11]], OAK, -0.94, 0.07, 1.08, { sides: 8 }),
  ],
};

/** A palm in a tub, from the far side of the world. */
const palm = (x: number, z: number, base: number, s = 1): Part[] => group([
  turned([[0.09, 0], [0.12, 0.14]], '#b5714a', 0, 0, 0, { sides: 8 }), turned([[0.035, 0], [0.028, 0.42]], '#9b7a4c', 0, 0.12, 0, { sides: 6, rz: 4 }),
  ...[0, 51, 103, 154, 206, 257, 309].map((ry) => taper(0.09, 0.02, 0.02, 0.02, 0.32, ry % 2 ? '#5f9142' : '#4c8040', -0.03 + Math.sin((ry * Math.PI) / 180) * 0.02, 0.52, Math.cos((ry * Math.PI) / 180) * 0.02, { rx: 78, ry })),
], x, base, z, 0, s);

/** The rose of the winds, laid in the paving. */
const windRose = (x: number, z: number, y: number, r: number): Part[] => [
  turned([[r, 0], [r, 0.012]], '#f0e4c6', x, y, z, { sides: 24 }), turned([[r, 0], [r, 0.02], [r * 0.93, 0.02], [r * 0.93, 0]], GOLD, x, y, z, { sides: 24, open: true }), turned([[r * 0.6, 0], [r * 0.6, 0.02], [r * 0.57, 0.02], [r * 0.57, 0]], OAK_DARK, x, y, z, { sides: 24, open: true }),
  // Eight points, each half light and half dark; the four great ones over the four lesser.
  ...[45, 135, 225, 315, 0, 90, 180, 270].flatMap((deg, i): Part[] => {
    const len = r * (i < 4 ? 0.62 : 0.9), half = r * (i < 4 ? 0.12 : 0.17), h = 0.018 + (i < 4 ? 0 : 0.006);
    const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
    const at = (u: number, v: number): readonly [number, number, number] => [u * c + v * n, h, -u * n + v * c];
    const tip = at(0, -len), mid = at(0, 0), left = at(-half, -half), right = at(half, -half);
    return [{ loft: [[mid, right, tip]], cap: true, color: i < 4 ? '#8c5a34' : '#2f4a6b', p: [x, y, z] }, { loft: [[mid, tip, left]], cap: true, color: i < 4 ? '#d4a263' : '#c8452f', p: [x, y, z] }];
  }),
  turned([[r * 0.1, 0], [r * 0.1, 0.03]], GOLD, x, y, z, { sides: 10 }),
];

/** A sail filled by the wind, hanging from its yard at height y; the side's colour. */
function filledSail(x: number, y: number, z: number, w: number, h: number, belly: number): Part[] {
  const rows = Array.from({ length: 7 }, (_, i) => {
    const u = i / 6 - 0.5;
    return Array.from({ length: 6 }, (_, k): readonly [number, number, number] => { const v = k / 5; return [u * w * (1 + 0.1 * (1 - v)), v * h, belly * Math.sin(Math.PI * (0.12 + 0.8 * (1 - v))) * (1 - 2.2 * u * u)]; });
  });
  return [{ loft: rows, color: WHITE, p: [x, y, z], team: true }, { loft: [...rows].reverse(), color: '#d8d8d8', p: [x, y, z - 0.006], team: true }];
}

/** The Explorers' Guild: a captain's hall with a ship's stern for its front, a lookout under a great globe, a mast that still carries its sail and the rose of the winds before the door. */
const EXPLORERS_GUILD: Recipe = {
  id: 'building:explorers_guild',
  parts: [
    box(2.7, 0.08, 2.7, '#b9a27e', 0, 0, 0), ...windRose(-0.04, 0.6, 0.08, 0.6),
    // The hall.
    ...house(-0.4, -0.84, 1.62, 1.02, 0.8, 0.08, { floors: 2, windows: 7, lit: [0, 6], skip: [1, 2, 3, 4, 5, 8, 9, 10, 11, 12] }), ...mansard(-0.4, -0.84, 1.62, 0.8, 0.44, 1.1, 0), ...dormer(-1.0, 1.13, -0.42), ...dormer(0.2, 1.13, -0.42, true), ...stack(-0.92, -1.0, 1.36, 0.42),
    // A ship's stern for a front: carved oak, rows of lit panes, gilding, and three lanterns on the rail.
    ...(() => {
      const x = -0.4, z = -0.44;
      return [
        taper(0.7, 0.1, 0.98, 0.34, 0.26, OAK_DARK, x, 0.48, z), box(1.02, 0.05, 0.37, GOLD, x, 0.73, z + 0.02), box(0.98, 0.24, 0.34, OAK, x, 0.78, z + 0.02), box(1.04, 0.04, 0.38, GOLD, x, 1.02, z + 0.02), taper(0.98, 0.34, 0.84, 0.3, 0.2, OAK_DARK, x, 1.06, z + 0.02), box(0.88, 0.035, 0.34, GOLD, x, 1.25, z + 0.02),
        ...[-0.38, -0.19, 0, 0.19, 0.38].flatMap((dx) => [box(0.13, 0.18, 0.03, '#ffd071', x + dx, 0.81, z + 0.19), box(0.016, 0.18, 0.035, OAK_DARK, x + dx, 0.81, z + 0.19), box(0.13, 0.016, 0.035, OAK_DARK, x + dx, 0.895, z + 0.19)]),
        ...pair((s) => [box(0.05, 0.26, 0.05, GOLD, x + s * 0.485, 0.77, z + 0.18), turned([[0.02, 0], [0.05, 0.07], [0.02, 0.15], [0, 0.17]], GOLD, x + s * 0.5, 1.05, z + 0.19, { sides: 7 })]),
        turned([[0.085, 0], [0.085, 0.025]], GOLD, x, 1.155, z + 0.165, { rx: 90, sides: 12 }), turned([[0.05, 0], [0.05, 0.035]], '#c8452f', x, 1.155, z + 0.165, { rx: 90, sides: 8 }),
        ...[-0.32, 0, 0.32].flatMap((dx) => [turned([[0.03, 0], [0.05, 0.03], [0.055, 0.12]], '#ffd98a', x + dx, 1.3, z + 0.1, { sides: 6 }), turned([[0.065, 0], [0.02, 0.05], [0, 0.09]], GOLD, x + dx, 1.42, z + 0.1, { sides: 6 })]),
        // The door under it, between two anchors.
        ...archWindow(x, 0.1, -0.435, 0.28, 0.42, OAK_DARK, CHALK), box(0.5, 0.05, 0.22, CHALK_DARK, x, 0.08, -0.34),
      ];
    })(),
    ...pair((s) => [box(0.035, 0.34, 0.035, IRON, -0.4 + s * 0.4, 0.14, -0.38), box(0.18, 0.03, 0.03, IRON, -0.4 + s * 0.4, 0.4, -0.38), ...pair((e) => [box(0.14, 0.035, 0.035, IRON, -0.4 + s * 0.4 + e * 0.06, 0.155, -0.38, { rz: e * 34 })]), turned([[0.03, 0], [0.03, 0.02]], IRON, -0.4 + s * 0.4, 0.5, -0.39, { rx: 90, sides: 8 })]),
    // The lookout, with the globe in its gilded ring.
    turned([[0.37, 0], [0.37, 0.08], [0.32, 0.1], [0.3, 1.3], [0.38, 1.36], [0.38, 1.42]], CHALK, 0.82, 0.08, -0.82, { sides: 12 }), turned([[0.325, 0], [0.32, 0.09]], WHITE, 0.82, 0.62, -0.82, { sides: 12, team: true }), turned([[0.312, 0], [0.31, 0.09]], WHITE, 0.82, 1.1, -0.82, { sides: 12, team: true }),
    ...archWindow(0.82, 0.12, -0.51, 0.18, 0.4, OAK_DARK, CHALK_DARK), ...sash(0.82, 0.78, -0.525, 0.12, 0.22, GLOW), ...ring(0.82, -0.82, 0.36, 10, 0, 360, (px, pz, w, ry) => [box(w, 0.022, 0.03, CHALK, px, 1.63, pz, { ry }), box(0.026, 0.13, 0.026, CHALK, px, 1.5, pz, { ry })]),
    ...globe(0.82, -0.82, 1.46, 0.3),
    // The mast with its sail and crow's nest, and the longboat at its foot.
    turned([[0.055, 0], [0.04, 1.35], [0.026, 1.95]], OAK, 1.0, 0.08, 0.34, { sides: 7 }), box(0.94, 0.045, 0.045, OAK_DARK, 0.92, 1.42, 0.37, { ry: 14 }), ...group(filledSail(0, 0, 0, 0.82, 0.72, 0.16), 0.92, 0.7, 0.4, 14), box(0.8, 0.03, 0.03, OAK_DARK, 0.93, 0.69, 0.41, { ry: 14 }),
    turned([[0.05, 0], [0.13, 0.05], [0.14, 0.17], [0.12, 0.17], [0.11, 0.06]], OAK_DARK, 1.0, 1.6, 0.34, { sides: 9 }), box(0.3, 0.09, 0.014, WHITE, 1.15, 1.94, 0.35, { ry: -12, team: true }), taper(0.09, 0.014, 0, 0.014, 0.16, WHITE, 1.29, 1.985, 0.38, { rz: -90, ry: -12, team: true }),
    ...[[-0.36, 0.1], [0.24, 0.74]].map(([dx, dz]) => box(0.012, 1.5, 0.012, '#d9cba8', 1.0 + dx! * 0.3, 0.1, 0.34 + dz! * 0.3, { rz: dx! < 0 ? -9 : 7, rx: dz! > 0.5 ? -12 : 0 })),
    ...group([
      { loft: [[0.0, -0.34], [0.1, -0.2], [0.13, 0], [0.1, 0.2], [0, 0.36]].map(([w, z]) => [[w! + 0.03, 0.16, z!], [w! * 0.6, 0.03, z! * 0.94], [0, 0, z! * 0.9], [-w! * 0.6, 0.03, z! * 0.94], [-w! - 0.03, 0.16, z!]] as const).map((row) => [...row].reverse()), color: '#9a5f36' },
      { loft: [[0.0, -0.34], [0.1, -0.2], [0.13, 0], [0.1, 0.2], [0, 0.36]].map(([w, z]) => [[w! + 0.02, 0.15, z! * 0.97], [0, 0.05, z! * 0.88], [-w! - 0.02, 0.15, z! * 0.97]] as const), color: '#c99b62' },
      ...[-0.13, 0.08].map((z) => box(0.22, 0.02, 0.06, PLANK, 0, 0.12, z)), box(0.022, 0.022, 0.6, PLANK, 0.05, 0.17, 0, { ry: 6 }),
    ], 0.98, 0.13, 0.94, 62, 1.15), box(0.05, 0.08, 0.26, OAK_DARK, 0.86, 0.08, 0.9, { ry: 62 }), box(0.05, 0.08, 0.26, OAK_DARK, 1.12, 0.08, 1.02, { ry: 62 }),
    // The chart table, the spyglass on its three legs, and what the last voyage brought.
    ...group([box(0.42, 0.03, 0.28, OAK, 0, 0.24, 0), ...pair((s) => [box(0.035, 0.24, 0.035, OAK_DARK, s * 0.17, 0, 0.1), box(0.035, 0.24, 0.035, OAK_DARK, s * 0.17, 0, -0.1)]), box(0.36, 0.012, 0.23, '#f3e6c3', 0, 0.27, 0), box(0.12, 0.006, 0.09, '#8fae5e', -0.07, 0.282, -0.02), box(0.09, 0.006, 0.1, '#8fae5e', 0.09, 0.282, 0.03), turned([[0.014, 0], [0.014, 0.26]], '#efe0b8', 0, 0.29, -0.11, { rx: 90, ry: 90, sides: 6 })], -0.98, 0.08, 0.08, 14),
    ...[0, 120, 240].map((ry) => group([box(0.02, 0.4, 0.02, OAK, 0, 0, 0.09, { rx: -13 })], -0.86, 0.08, 1.08, ry)[0]!), turned([[0.022, 0], [0.022, 0.16], [0.03, 0.16], [0.03, 0.34], [0.038, 0.34], [0.038, 0.38]], GOLD, -0.98, 0.42, 1.2, { rx: 66, ry: 135, sides: 8 }),
    ...crate(-1.12, 0.52, 0.08, 0.22, 12), ...crate(-1.1, 0.78, 0.08, 0.18, -8, '#b0824c'), ...crate(-1.12, 0.6, 0.26, 0.16, 30), ...cask(-0.92, 0.56, 0.08), sack(-0.94, 0.74, 0.08, '#8a5b36'), ...palm(0.24, -0.26, 0.08, 1.1), ...palm(-1.12, -0.3, 0.08, 1.1),
    // A parrot that came back with them.
    box(0.025, 0.42, 0.025, OAK, 0.42, 0.08, -0.1), box(0.16, 0.022, 0.022, OAK, 0.42, 0.49, -0.1), turned([[0.018, 0], [0.034, 0.05], [0.028, 0.1], [0, 0.13]], '#d5392f', 0.42, 0.5, -0.1, { sides: 7 }), box(0.018, 0.022, 0.03, GOLD, 0.42, 0.585, -0.065), box(0.03, 0.09, 0.014, '#2f7fc0', 0.42, 0.45, -0.125, { rx: 14 }), ...pair((s) => [box(0.014, 0.07, 0.04, '#3f9a4d', 0.42 + s * 0.032, 0.52, -0.105)]),
  ],
};

/** Everything in this file but the town and the Guardhouse, which stand with their other ages. */
export const DISCOVERY_BUILDINGS: readonly Recipe[] = [FARM, WOODCUTTER_CAMP, MINE, MARKET, FORT, BARRACKS, STABLE, EXPLORERS_GUILD];
