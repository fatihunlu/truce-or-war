/**
 * The towns of Carthage, Palmyra, Venice and Ragusa (decision 0093), each
 * drawn from the outline of what the city was known for, in its best days.
 */
import type { Part } from './asset-recipes.js';
import { GLASS, GREY_DARK, column } from './civic-parts.js';
import { CHALK, CHALK_DARK, cask, clock, crate, flag, gun, group, sack } from './discovery-parts.js';
import { COURT, GOLD, LEAD, LOG, LOG_DARK, TILE_RED, box, gable, pair, taper, turned } from './hero-hall-recipes.js';
import { along, arched, around, bed, cap, crest, crown, drape, faces, figure, fountain, hip, hoop, lancet, pane, tree, wall } from './great-work-parts.js';
import { camel, flatHouse, foam, galley, hearth, palm, person, roundShip, sea, tiledHouse } from './city-state-parts.js';

const WHITE = '#ffffff';

/* ---------------------------------------------------------------- Carthage */

const PUNIC = '#e8d9b8';
const PUNIC_DARK = '#c9b38a';
const PUNIC_TILE = '#b9573a';
const HARBOR = '#3f8fb8';
/** The middle of the round harbour. */
const CZ = -0.16;

/** One of the sheds round the harbour: a slipway between two columns under its own roof, open to the water. */
const shed = (x: number, z: number, deg: number, w: number, d: number, h: number, bow: boolean): Part[] => group([
  box(w * 0.98, h * 0.94, d * 0.3, PUNIC_DARK, 0, 0, d * 0.34), box(w * 0.8, h * 0.8, 0.012, '#57473a', 0, 0.02, d * 0.17), box(w * 0.74, 0.03, d * 0.66, '#d8c6a0', 0, 0, -d * 0.18),
  gable(d + 0.05, h * 0.42, w * 1.02, PUNIC_TILE, 0, h, 0, { ry: 90 }), gable(d + 0.056, h * 0.28, w * 0.7, PUNIC, 0, h, 0, { ry: 90 }),
  turned([[0.026, 0], [0.019, 0.02], [0.017, h - 0.03], [0.03, h]], WHITE, w * 0.5, 0, -d * 0.46, { sides: 7 }),
  ...(bow ? [taper(w * 0.4, d * 0.5, w * 0.16, d * 0.62, h * 0.42, '#7c4a2c', 0, 0.03, -d * 0.12), box(w * 0.42, 0.014, d * 0.5, GOLD, 0, h * 0.34, -d * 0.1)] : []),
], x, COURT, z, deg);

/** The war harbour: a ring of ship sheds round the admiral's island, its mouth between two towers. */
export const CARTHAGE: Part[] = [
  // Water: the round basin and the cut to the sea.
  turned([[1.22, 0], [1.22, 0.106]], '#cdb98f', 0, 0, CZ, { sides: 30 }), turned([[0.8, 0], [0.8, 0.114]], HARBOR, 0, 0, CZ, { sides: 30 }), hoop(0, 0.108, CZ, 0.835, 0.045, CHALK_DARK, { sides: 30 }),
  sea(-0.17, 0.17, 0.5, 1.37, HARBOR), ...pair((s) => [box(0.05, 0.13, 0.52, CHALK_DARK, s * 0.195, 0, 1.11)]),
  // The sheds, and the high wall that hid the fleet from the town.
  ...around(0, CZ, 0.985, 24, (px, pz, deg, i) => (i === 0 || i === 1 || i === 23 ? [] : shed(px, pz, deg, 0.215, 0.27, 0.26, i % 3 !== 0))),
  ...around(0, CZ, 1.14, 24, (px, pz, deg, i) => (i === 0 || i === 1 || i === 23 ? [] : [box(0.312, 0.36, 0.055, PUNIC, px, COURT, pz, { ry: deg }), ...(i % 2 === 0 ? [box(0.07, 0.06, 0.06, PUNIC, px, COURT + 0.36, pz, { ry: deg })] : [box(0.16, 0.03, 0.06, PUNIC_DARK, px, COURT + 0.35, pz, { ry: deg })])])),
  // Gate towers, the chain between them.
  ...pair((s) => [box(0.27, 0.72, 0.27, PUNIC, s * 0.36, COURT, 0.83), box(0.31, 0.05, 0.31, CHALK, s * 0.36, COURT + 0.68, 0.83), ...crest(s * 0.36, 0.83, 0.31, 0.31, COURT + 0.73, PUNIC, 0.1), ...drape(s * 0.36, COURT + 0.25, 0.975, 0.13, 0.32), ...pane(s * 0.36, COURT + 0.08, 0.965, 0.05, 0.1, GLASS)]),
  box(0.46, 0.014, 0.014, GREY_DARK, 0, 0.17, 0.95), ...along(6, 0.4, (x) => [box(0.02, 0.034, 0.022, GREY_DARK, x, 0.16, 0.95)]),
  // The admiral's island: sheds under one ring of roof, and the tower the signals came from.
  turned([[0.4, 0], [0.4, 0.13]], CHALK_DARK, 0, 0, CZ, { sides: 18 }), ...around(0, CZ, 0.335, 14, (px, pz) => column(px, pz, 0.2, 0.13, WHITE, 0.018)),
  turned([[0.25, 0], [0.25, 0.22]], PUNIC_DARK, 0, 0.13, CZ, { sides: 14 }), turned([[0.375, 0], [0.375, 0.03], [0.21, 0.14]], PUNIC_TILE, 0, 0.33, CZ, { sides: 18 }),
  turned([[0.21, 0], [0.19, 0.42]], PUNIC, 0, 0.42, CZ, { sides: 8 }), turned([[0.25, 0], [0.25, 0.045]], CHALK, 0, 0.84, CZ, { sides: 8 }), ...crown(0, CZ, 0.26, 0.885, PUNIC, 8), ...around(0, CZ, 0.198, 8, (px, pz, deg) => [box(0.05, 0.13, 0.02, GLASS, px, 0.62, pz, { ry: deg })], 22.5),
  turned([[0.14, 0], [0.13, 0.32]], PUNIC, 0, 0.885, CZ, { sides: 8 }), ...around(0, CZ, 0.134, 8, (px, pz, deg) => [box(0.04, 0.12, 0.016, GLASS, px, 1.0, pz, { ry: deg })], 22.5), turned([[0.19, 0], [0.19, 0.035]], CHALK, 0, 1.2, CZ, { sides: 8 }),
  ...around(0, CZ, 0.14, 6, (px, pz) => column(px, pz, 0.19, 1.235, WHITE, 0.015)), turned([[0.21, 0], [0.11, 0.1], [0.012, 0.24]], WHITE, 0, 1.42, CZ, { sides: 8, team: true }), turned([[0.02, 0], [0.03, 0.035], [0.006, 0.14]], GOLD, 0, 1.65, CZ, { sides: 6 }),
  box(0.09, 0.03, 0.44, LOG, 0, 0.12, CZ - 0.6),
  ...galley(-0.56, CZ + 0.16, 62, 0.95), ...galley(0.57, CZ + 0.02, 104, 0.95), ...galley(0.3, CZ + 0.5, 20, 0.8), ...galley(-0.02, 1.13, 90, 0.92),
  // Houses of many floors in the corners, as on the hill above the harbour.
  ...flatHouse(-1.08, 1.14, 0.3, 0.62, 0.3, '#f1e6cf', { floors: 3 }), ...flatHouse(-0.76, 1.2, 0.26, 0.36, 0.24, PUNIC, { floors: 2 }), ...flatHouse(0.78, 1.2, 0.28, 0.42, 0.24, '#f1e6cf', { floors: 2 }), ...flatHouse(1.09, 1.12, 0.28, 0.68, 0.3, PUNIC, { floors: 3 }),
  ...flatHouse(-1.12, -1.2, 0.24, 0.56, 0.24, PUNIC, { floors: 3 }), ...flatHouse(1.12, -1.2, 0.24, 0.5, 0.24, '#f1e6cf', { floors: 2 }), ...hearth(1.08, -1.18, COURT + 0.5), sack(-0.45, 1.24, COURT, '#e3d3ab', 0.7), ...palm(-0.55, 1.05, 0.42), ...palm(0.55, 1.14, 0.46, COURT, 6, 120), ...palm(-1.05, 0.78, 0.4), ...palm(1.05, 0.74, 0.42, COURT, 5, 200),
  ...cask(0.44, 1.26, COURT, 0.7), ...cask(0.36, 1.2, COURT, 0.7), ...person(-0.34, 1.16, '#8a3a52'), ...person(0.29, 1.28, '#e9dcc0'),
];

/* ----------------------------------------------------------------- Palmyra */

const HONEY = '#f3dfb4';
const HONEY_DARK = '#d6b57c';
const GRANITE = '#c9836a';
/** Where the great street runs, and half its width. */
const STREET = 0.16, HALF = 0.2;

/** A column of the great street, a statue on the bracket half way up. */
const bracketed = (x: number, z: number, statue: boolean): Part[] => [
  ...column(x, z, 0.8, COURT, HONEY, 0.036), box(0.05, 0.022, 0.07, HONEY_DARK, x, COURT + 0.47, z + 0.045), ...(statue ? figure(x, COURT + 0.49, z + 0.06, 0.12, '#a5713f') : []),
];
/** One of the four piers of the tetrapylon: four columns of rose granite round a statue. */
const pylon = (x: number, z: number): Part[] => [
  box(0.27, 0.16, 0.27, HONEY, x, 0.2, z), box(0.3, 0.025, 0.3, CHALK_DARK, x, 0.345, z), ...pair((a) => pair((b) => column(x + a * 0.088, z + b * 0.088, 0.52, 0.37, GRANITE, 0.026))), ...figure(x, 0.37, z, 0.27, CHALK, HONEY_DARK),
  box(0.29, 0.06, 0.29, HONEY, x, 0.89, z), box(0.34, 0.035, 0.34, HONEY_DARK, x, 0.95, z), box(0.29, 0.03, 0.29, HONEY, x, 0.985, z),
];

/** The great colonnade with its tetrapylon, the theatre behind it, the spring among the palms and a caravan before it. */
export const PALMYRA: Part[] = [
  box(2.5, 0.022, 0.62, '#f0dfba', 0, COURT - 0.004, STREET), box(0.5, 0.02, 1.2, '#f0dfba', 0, COURT - 0.004, 0.8),
  ...pair((s) => [
    ...[0.44, 0.66, 0.88, 1.1].flatMap((x, i) => pair((k) => bracketed(s * x, STREET + k * HALF * 1.35, i % 2 === 0 || k === 1))),
    ...pair((k) => [box(0.84, 0.05, 0.085, HONEY, s * 0.8, COURT + 0.8, STREET + k * HALF * 1.35), box(0.88, 0.028, 0.12, HONEY_DARK, s * 0.8, COURT + 0.85, STREET + k * HALF * 1.35), ...along(9, 0.82, (px) => [box(0.03, 0.022, 0.13, HONEY, s * 0.8 + px, COURT + 0.832, STREET + k * HALF * 1.35)])]),
  ]),
  // Shops under awnings along the street's far side.
  ...[-1.0, -0.77, -0.55, 0.55, 0.77, 1.0].flatMap((x, i) => [box(0.2, 0.012, 0.17, WHITE, x, COURT + 0.4, STREET - 0.37, i % 2 === 0 ? { rx: 16, team: true } : { rx: 16 }), box(0.17, 0.09, 0.07, ['#9a5a34', '#7a3b45', '#4f6f86'][i % 3]!, x, COURT, STREET - 0.36)]),
  // The tetrapylon where the streets cross.
  box(0.86, 0.1, 0.86, HONEY_DARK, 0, COURT, STREET), box(0.78, 0.13, 0.78, HONEY, 0, COURT - 0.02, STREET), ...pair((a) => pair((b) => pylon(a * 0.24, STREET + b * 0.24))),
  // The theatre: rows of seats round the stage, statues on its front.
  ...Array.from({ length: 6 }, (_, i) => { const r = 0.22 + i * 0.075; return around(-0.58, -0.82, r, 11, (px, pz, deg) => [box((Math.PI * r) / 10, 0.05 + i * 0.062, 0.078, i % 2 === 0 ? HONEY : HONEY_DARK, px, COURT, pz, { ry: deg })], 90, 198); }).flat(),
  turned([[0.21, 0], [0.21, 0.014]], CHALK, -0.58, COURT, -0.82, { sides: 16 }), box(0.98, 0.07, 0.13, HONEY_DARK, -0.58, COURT, -0.55), ...along(6, 0.92, (x) => column(-0.58 + x, -0.52, 0.24, COURT + 0.07, HONEY, 0.022)), box(1.0, 0.045, 0.09, HONEY, -0.58, COURT + 0.31, -0.52), ...along(3, 0.8, (x) => figure(-0.58 + x, COURT + 0.355, -0.52, 0.12, GOLD)),
  // The queen's house: four wings round a court of columns.
  ...(() => {
    const x = 0.68, z = -0.84, w = 1.04, d = 0.86, h = 0.36;
    return [
      box(w, 0.03, d, '#e6cf9f', x, COURT, z), box(w, h + 0.1, 0.2, HONEY, x, COURT, z - d / 2 + 0.1), gable(w + 0.05, 0.1, 0.28, TILE_RED, x, COURT + h + 0.1, z - d / 2 + 0.1), ...pair((s) => [box(0.2, h, d, HONEY, x + s * (w / 2 - 0.1), COURT, z), gable(d + 0.04, 0.09, 0.27, TILE_RED, x + s * (w / 2 - 0.1), COURT + h, z, { ry: 90 })]),
      ...along(5, 0.62, (px) => column(x + px, z + d / 2 - 0.06, 0.3, COURT + 0.02, CHALK, 0.022)), box(0.66, 0.045, 0.1, HONEY, x, COURT + 0.32, z + d / 2 - 0.06), ...pair((s) => [...drape(x + s * 0.42, COURT + 0.09, z + d / 2 + 0.01, 0.1, 0.2)]),
      bed(x, z + 0.02, 0.36, 0.3, '#8faa58', 0.045), ...fountain(x, z + 0.02, 0.09, COURT + 0.03, 0.2), ...along(5, 0.6, (px) => arched(x + px, COURT + 0.04, z - d / 2 + 0.2, 0.07, 0.22, '#5d4634')),
    ];
  })(),
  // The spring of the oasis on the right; on the left a caravan at rest.
  turned([[0.3, 0], [0.3, 0.02]], '#a9b868', 0.86, COURT, 0.95, { sides: 14 }), turned([[0.2, 0], [0.2, 0.03]], CHALK_DARK, 0.84, COURT, 0.97, { sides: 12 }), turned([[0.165, 0], [0.165, 0.036]], '#5cb3c9', 0.84, COURT, 0.97, { sides: 12 }),
  ...palm(0.6, 0.86, 0.5), ...palm(1.05, 0.84, 0.58, COURT, 7, 160), ...palm(1.04, 1.14, 0.46, COURT, 6, 220), ...palm(0.62, 1.14, 0.42, COURT, 5, 60), ...palm(-1.05, 0.62, 0.54, COURT, 6, 20), ...palm(-1.05, 1.14, 0.46, COURT, 6, 100), ...palm(0.06, -1.16, 0.6), ...palm(0.12, -0.6, 0.46, COURT, 5, 180), ...palm(-1.05, -1.16, 0.52, COURT, 5, 180),
  taper(0.36, 0.28, 0.26, 0.02, 0.24, WHITE, -0.92, COURT, 0.88, { team: true }), taper(0.12, 0.29, 0.02, 0.03, 0.17, '#5b4636', -0.92, COURT, 0.888), ...camel(-0.52, 0.92, 14), ...camel(-0.6, 1.2, -10), ...camel(-0.3, 1.1, 184),
  ...group([turned([[0.055, 0], [0.05, 0.03]], '#6d655b', 0, 0, 0, { sides: 7 }), turned([[0.03, 0], [0.024, 0.04], [0, 0.085]], '#f2a13a', 0, 0.025, 0, { sides: 6 })], -0.86, COURT, 1.18), { ...box(0.06, 0.16, 0.06, HONEY_DARK, 1.02, COURT + 0.5, -1.18), smoke: true }, sack(-1.06, 1.1, COURT, '#e3d3ab', 0.7), sack(-0.72, 1.06, COURT, '#c98a5a', 0.7), ...crate(-0.7, 0.78, COURT, 0.09), ...person(-0.76, 1.24, '#f1ead9'), ...person(0.12, 0.92, '#a4543f'), ...person(-0.1, 1.24, '#5d7a8a'),
];

/* ------------------------------------------------------------------ Venice */

const PINK = '#eec3ab';
const PINK_DARK = '#d79c86';
const ISTRIA = '#f7f1e6';
const LAGOON = '#4aa3a8';
const SHADOW = '#6a554b';

/** A gondola and its gondolier. */
const gondola = (x: number, z: number, ry = 0): Part[] => group([
  taper(0.2, 0.035, 0.27, 0.06, 0.03, '#23232a', 0, 0, 0), ...pair((s) => [box(0.014, 0.075, 0.014, s === 1 ? '#cfd6dc' : '#23232a', s * 0.145, 0.015, 0, { rz: -s * 20 })]), box(0.09, 0.014, 0.045, '#a63a3a', 0.01, 0.026, 0), taper(0.028, 0.024, 0.024, 0.02, 0.08, '#f1ead9', -0.1, 0.03, 0), box(0.02, 0.022, 0.02, '#d3a078', -0.1, 0.11, 0), box(0.006, 0.19, 0.006, LOG, -0.085, 0, 0.03, { rx: 28 }),
], x, 0.108, z, ry);
/** A mooring post, striped in the side's colour. */
const mooring = (x: number, z: number): Part[] => [turned([[0.012, 0], [0.012, 0.22]], ISTRIA, x, 0.09, z, { sides: 6 }), ...[0.05, 0.12].map((y) => turned([[0.0135, 0], [0.0135, 0.035]], WHITE, x, 0.09 + y, z, { sides: 6, team: true })), turned([[0.016, 0], [0, 0.024]], GOLD, x, 0.31, z, { sides: 6 })];
/** A chimney of Venice, wider at its mouth. */
const chimney = (x: number, z: number, y: number, h = 0.16): Part => ({ ...turned([[0.022, 0], [0.022, h * 0.6], [0.045, h]], '#c26a4c', x, y, z, { sides: 7 }), smoke: true });

/** The Doge's Palace over its two arcades, the columns of the little square, the clock tower, and gondolas on the lagoon. */
export const VENICE: Part[] = [
  sea(-1.27, 1.27, 0.86, 1.38, LAGOON), sea(1.06, 1.27, -1.38, 0.9, LAGOON), box(2.33, 0.125, 0.05, ISTRIA, -0.105, 0, 0.85), box(0.045, 0.125, 2.2, ISTRIA, 1.045, 0, -0.25), ...foam([[-0.9, 1.22], [0.2, 1.3], [0.8, 1.02]]),
  // The square's paving: pale bands on brick.
  ...[-1.02, -0.72, -0.42].map((x) => box(0.05, 0.012, 1.1, ISTRIA, x, COURT - 0.002, 0.26)),
  // The palace: shadow behind the arcades, then stone lace, then the great wall of rose and white.
  ...(() => {
    const x = 0.38, z = 0.12, w = 1.22, d = 1.12, ground = 0.27, loggia = 0.23, y1 = COURT + ground + 0.03, y2 = y1 + loggia + 0.03, top = 0.5;
    const front = (len: number): Part[] => {
      const n = Math.round(len / 0.175), step = len / n;
      return [
        ...along(n + 1, len + step, (px) => (Math.abs(px) > len / 2 + 0.01 ? [] : [turned([[0.034, 0], [0.028, 0.025], [0.028, ground - 0.09], [0.042, ground - 0.05]], ISTRIA, Math.max(-len / 2 + 0.03, Math.min(len / 2 - 0.03, px)), 0, -0.035, { sides: 8 })])),
        ...along(n, len, (px) => [...pair((s) => [box(0.028, 0.105, 0.05, ISTRIA, px + s * step * 0.27, ground - 0.085, -0.035, { rz: s * 42 })])]), box(len + 0.03, 0.04, 0.09, ISTRIA, 0, ground, -0.03),
        ...along(n * 2, len, (px) => [turned([[0.015, 0], [0.013, loggia - 0.09], [0.022, loggia - 0.07]], ISTRIA, px, ground + 0.03, -0.03, { sides: 6 })]),
        ...along(n * 2, len, (px) => [hoop(px, ground + loggia - 0.012, -0.024, 0.036, 0.016, ISTRIA, { rx: 90, sides: 8 })]), box(len, 0.03, 0.05, ISTRIA, 0, ground + 0.055, -0.03), box(len + 0.04, 0.045, 0.1, ISTRIA, 0, ground + 0.03 + loggia, -0.03),
        // The wall's pattern of lozenges, the pointed windows and the balcony in the middle.
        ...[0.1, 0.27, 0.44].flatMap((y, r) => along(Math.round(len / 0.14), len - 0.06, (px, i) => ((i + r) % 2 === 0 ? [box(0.062, 0.062, 0.008, r === 1 ? ISTRIA : PINK_DARK, px, y2 - COURT + y - 0.045, 0.002, { rz: 45 })] : []))),
        ...along(6, len, (px, i) => (i === 2 || i === 3 ? [] : lancet(px, y2 - COURT + 0.12, 0, 0.1, 0.23, GLASS, ISTRIA))),
        box(0.3, 0.42, 0.03, ISTRIA, 0, y2 - COURT + 0.04, 0.012), ...lancet(0, y2 - COURT + 0.1, 0.03, 0.17, 0.29, GLASS, GOLD), box(0.26, 0.05, 0.09, ISTRIA, 0, y2 - COURT + 0.05, 0.05), gable(0.24, 0.13, 0.03, ISTRIA, 0, y2 - COURT + 0.46, 0.012), ...figure(0, y2 - COURT + 0.57, 0.01, 0.1),
        // White spires along the top.
        ...along(Math.round(len / 0.09), len, (px) => [taper(0.055, 0.03, 0.012, 0.014, 0.1, ISTRIA, px, y2 - COURT + top, -0.02)]),
      ];
    };
    return [
      box(w - 0.14, ground + loggia + 0.06, d - 0.14, SHADOW, x, COURT, z), box(w, top, d, PINK, x, y2, z), box(w + 0.03, 0.03, d + 0.03, ISTRIA, x, y2 + top - 0.025, z), hip(x, z, w - 0.12, d - 0.12, 0.16, y2 + top - 0.01, '#9a6a5c', 0, 0.9),
      ...faces(x, z, w, d, COURT, front, [0, 3]), ...faces(x, z, w, d, COURT, (len) => along(5, len, (px) => lancet(px, 0.72, 0, 0.09, 0.2, GLASS, ISTRIA)), [1]), ...pair((s) => [turned([[0.03, 0], [0.026, y2 + top - COURT]], ISTRIA, x + s * (w / 2 - 0.005), COURT, z + d / 2 - 0.005, { sides: 8 })]), chimney(x + 0.4, z - 0.4, y2 + top, 0.22),
    ];
  })(),
  // The Bridge of Sighs over the side canal.
  box(0.2, 0.13, 0.15, ISTRIA, 1.1, 0.56, -0.12), gable(0.2, 0.06, 0.17, LEAD, 1.1, 0.69, -0.12), ...pane(1.1, 0.6, -0.045, 0.05, 0.06, GLASS),
  // The winged lion and the saint on their columns.
  ...[-0.92, -0.52].flatMap((x, i) => [turned([[0.13, 0], [0.13, 0.03], [0.1, 0.03], [0.1, 0.06]], ISTRIA, x, COURT, 0.66, { sides: 8 }), turned([[0.045, 0], [0.038, 0.72]], i === 0 ? '#a8a19c' : '#c08c80', x, COURT + 0.06, 0.66, { sides: 10 }), taper(0.08, 0.08, 0.13, 0.13, 0.06, ISTRIA, x, COURT + 0.78, 0.66)]),
  box(0.16, 0.06, 0.055, GOLD, -0.92, COURT + 0.88, 0.66), ...pair((a) => [box(0.022, 0.05, 0.05, GOLD, -0.92 + a * 0.06, COURT + 0.84, 0.66)]), box(0.055, 0.07, 0.07, GOLD, -0.83, COURT + 0.91, 0.66), box(0.13, 0.09, 0.012, GOLD, -0.95, COURT + 0.93, 0.66, { rz: 28 }), ...figure(-0.52, COURT + 0.84, 0.66, 0.2, ISTRIA),
  // The clock tower at the back of the square, its wings with their arcades.
  ...(() => {
    const x = -0.8, z = -0.72, y = COURT;
    return [
      box(0.36, 1.32, 0.34, ISTRIA, x, y, z), ...arched(x, y, z + 0.17, 0.18, 0.3, SHADOW, GOLD), box(0.32, 0.36, 0.02, '#2a4c8f', x, y + 0.36, z + 0.168), ...clock(x, y + 0.54, z + 0.186, 0.14), hoop(x, y + 0.54, z + 0.182, 0.16, 0.02, GOLD, { rx: 90 }), box(0.3, 0.18, 0.02, GOLD, x, y + 0.78, z + 0.168), box(0.08, 0.14, 0.02, '#7a5a2e', x, y + 0.79, z + 0.176),
      box(0.32, 0.22, 0.02, '#2a4c8f', x, y + 1.02, z + 0.168), ...along(5, 0.28, (px, i) => [box(0.014, 0.014, 0.01, GOLD, x + px, y + 1.07 + (i % 2) * 0.08, z + 0.182)]), ...[0.33, 0.74, 0.98, 1.29].map((k) => box(0.41, 0.03, 0.39, ISTRIA, x, y + k, z)),
      turned([[0.06, 0], [0.055, 0.07], [0.03, 0.12], [0, 0.13]], '#9b7a3a', x, y + 1.38, z, { sides: 9 }), hoop(x, y + 1.44, z, 0.1, 0.014, LOG_DARK, { rx: 90 }), ...pair((s) => figure(x + s * 0.12, y + 1.32, z, 0.19, '#4e4a45')),
      ...[[-1.12, 0.26], [-0.47, 0.28]].flatMap(([wx, w]) => [box(w!, 0.72, 0.4, ISTRIA, wx!, y, z - 0.03), box(w! + 0.03, 0.03, 0.43, CHALK_DARK, wx!, y + 0.7, z - 0.03), ...along(3, w!, (px) => [...arched(wx! + px, y, z + 0.17, 0.065, 0.2, SHADOW), ...arched(wx! + px, y + 0.29, z + 0.17, 0.05, 0.15), ...arched(wx! + px, y + 0.5, z + 0.17, 0.05, 0.14)])]), ...drape(-0.47, y + 0.26, z + 0.2, 0.09, 0.36), ...drape(-1.12, y + 0.26, z + 0.2, 0.09, 0.36),
    ];
  })(),
  // Houses behind, under tiles and tall chimneys.
  ...([[-1.06, -1.18, 0.36, 0.5, '#e7b48a'], [-0.66, -1.2, 0.36, 0.6, '#d98a6d'], [-0.26, -1.18, 0.34, 0.52, '#f0dcb8'], [0.12, -1.16, 0.34, 0.62, '#dca583'], [0.5, -1.18, 0.36, 0.54, '#e9c79a'], [0.85, -1.16, 0.28, 0.66, '#d98a6d'], [0.02, -0.72, 0.3, 0.46, '#e7b48a'], [0.46, -0.76, 0.4, 0.5, '#f0dcb8'], [0.85, -0.74, 0.28, 0.44, '#dca583']] as const).flatMap(([x, z, w, h, color], i) => [...tiledHouse(x, z, w, h, 0.3, color, '#bb5f42'), ...(i % 3 === 0 ? [chimney(x + 0.08, z, COURT + h + 0.05)] : [])]),
  ...gondola(-0.78, 1.02, 6), ...gondola(-0.12, 1.12, -8), ...gondola(1.165, 0.36, 92), ...roundShip(0.62, 1.16, 4, 1.05), ...[-1.1, -0.98, -0.36, -0.24, 0.98].flatMap((x) => mooring(x, 0.93)), ...person(-0.72, 0.44, '#8c1c2b'), ...person(-0.6, 0.34, '#2f3a52'), ...person(-1.08, 0.2, '#6d5b86'), ...person(-0.42, -0.1, '#3d5f4d'),
];

/* ------------------------------------------------------------------ Ragusa */

const KARST = '#ddd5c4';
const KARST_DARK = '#bdb3a0';
const ORANGE = '#cf6a3a';
const ADRIA = '#2f86b5';

/** Walls down to the sea, the round tower at their highest corner, the bright main street and the arsenal's arches. */
export const RAGUSA: Part[] = [
  sea(-1.27, 1.27, 0.94, 1.38, ADRIA), ...foam([[-0.8, 1.28], [0.1, 1.2], [-0.3, 1.33]]), box(1.5, 0.13, 0.07, KARST_DARK, 0.1, 0, 0.93),
  // The main street, polished pale, from the west gate to the harbour gate.
  box(2.14, 0.014, 0.19, '#fbf7ec', 0, COURT - 0.002, 0.24), box(0.2, 0.014, 0.6, '#fbf7ec', 0.42, COURT - 0.002, 0.5),
  // The walls.
  ...wall(-1.15, 0.8, -1.15, -1.0, 0.5, 0.13, KARST, { merlon: KARST }), ...wall(-1.0, -1.24, 1.1, -1.24, 0.56, 0.13, KARST, { merlon: KARST }), ...wall(1.16, -1.2, 1.16, 0.55, 0.46, 0.12, KARST, { merlon: KARST }), ...wall(-1.15, 0.8, 0.86, 0.8, 0.36, 0.13, KARST, { merlon: KARST }),
  ...[-0.4, 0.38].flatMap((x) => [box(0.24, 0.62, 0.22, KARST, x, COURT, -1.22), ...crest(x, -1.22, 0.24, 0.22, COURT + 0.62, KARST, 0.09)]), ...[-0.55].flatMap((z) => [box(0.22, 0.56, 0.26, KARST, 1.13, COURT, z), ...crest(1.13, z, 0.22, 0.26, COURT + 0.56, KARST, 0.09)]),
  // The great round tower over the town: a broad drum, its wide crown, a turret on top.
  turned([[0.36, 0], [0.31, 0.22], [0.3, 0.86]], KARST, -0.92, COURT, -1.0, { sides: 18 }), turned([[0.3, 0], [0.37, 0.09], [0.37, 0.2]], KARST, -0.92, COURT + 0.84, -1.0, { sides: 18 }), ...around(-0.92, -1.0, 0.315, 16, (px, pz, deg) => [box(0.045, 0.1, 0.07, KARST_DARK, px, COURT + 0.79, pz, { ry: deg })]), ...crown(-0.92, -1.0, 0.375, COURT + 1.04, KARST, 14),
  turned([[0.17, 0], [0.16, 0.26], [0.2, 0.3], [0.2, 0.34]], KARST, -0.92, COURT + 1.03, -1.0, { sides: 12 }), ...crown(-0.92, -1.0, 0.2, COURT + 1.37, KARST, 8), ...flag(-0.92, -1.0, COURT + 1.36, 0.42, 0.26), ...around(-0.92, -1.0, 0.302, 5, (px, pz, deg) => [box(0.04, 0.07, 0.03, GLASS, px, COURT + 0.5, pz, { ry: deg })], -30, 150),
  // The fortress at the harbour's mouth, guns on its roof.
  turned([[0.31, 0], [0.27, 0.14], [0.26, 0.5]], KARST, 1.0, 0, 0.93, { sides: 16 }), turned([[0.28, 0], [0.28, 0.05]], KARST_DARK, 1.0, 0.48, 0.93, { sides: 16 }), ...crown(1.0, 0.93, 0.28, 0.53, KARST, 11), ...gun(1.0, 0.94, 0.53, 24, 0.4), ...around(1.0, 0.93, 0.262, 4, (px, pz, deg) => [box(0.05, 0.05, 0.03, GLASS, px, 0.3, pz, { ry: deg })], -50, 180),
  // Three arches of the arsenal in the harbour wall.
  ...[-0.22, 0.06, 0.34].flatMap((x) => arched(x, 0.1, 0.866, 0.22, 0.28, '#3b3a3c', '#efe8d8')), ...pair((s) => drape(0.06 + s * 0.42, COURT + 0.08, 0.875, 0.1, 0.24)),
  // The west gate, and the domed fountain inside it.
  box(0.2, 0.62, 0.34, KARST, -1.14, COURT, 0.24), ...crest(-1.14, 0.24, 0.2, 0.34, COURT + 0.62, KARST, 0.1), turned([[0.2, 0], [0.2, 0.05], [0.17, 0.05], [0.17, 0.1]], CHALK_DARK, -0.76, COURT, 0.52, { sides: 16 }), turned([[0.13, 0], [0.13, 0.15], [0.15, 0.17]], CHALK, -0.76, COURT + 0.05, 0.52, { sides: 16 }), ...cap(-0.76, 0.52, 0.145, COURT + 0.22, '#c8735a', 0.7, 0), turned([[0.185, 0], [0.185, 0.004]], '#7cc0d8', -0.76, COURT + 0.05, 0.52, { sides: 16 }),
  // The town's clock tower where the street ends, and the palace of the mint and customs beside it.
  box(0.19, 1.18, 0.19, CHALK, 0.78, COURT, 0.12), ...[0.36, 0.74, 1.0].map((y) => box(0.22, 0.025, 0.22, KARST_DARK, 0.78, COURT + y, 0.12)), ...clock(0.78, COURT + 0.88, 0.222, 0.075), ...faces(0.78, 0.12, 0.19, 0.19, COURT + 1.03, () => arched(0, 0, 0, 0.09, 0.13)), box(0.23, 0.03, 0.23, KARST_DARK, 0.78, COURT + 1.18, 0.12), turned([[0.09, 0], [0.09, 0.08]], CHALK, 0.78, COURT + 1.21, 0.12, { sides: 8 }), ...cap(0.78, 0.12, 0.1, COURT + 1.29, LEAD, 0.8, 0.14, 8), ...arched(0.78, COURT, 0.217, 0.09, 0.2, '#3b3a3c'),
  box(0.4, 0.46, 0.34, CHALK, 0.76, COURT, -0.2), hip(0.76, -0.2, 0.4, 0.34, 0.13, COURT + 0.46, ORANGE, 0.06),
  // Rows of houses, all one orange from above, with narrow lanes between.
  ...[-0.82, -0.55, -0.28, -0.01, 0.26].flatMap((x, i) => [
    ...tiledHouse(x, -0.02, 0.24, 0.36, 0.26, i % 2 === 0 ? '#f2e8d2' : '#ead9b6', ORANGE), ...tiledHouse(x + (i === 0 ? 0.12 : 0), -0.4, i === 0 ? 0.2 : 0.24, 0.4, 0.28, i % 2 === 0 ? '#ead9b6' : '#f2e8d2', i % 2 === 0 ? '#c55f33' : ORANGE), ...(i === 0 ? [] : tiledHouse(x, -0.8, 0.24, 0.44, 0.28, '#efe2c6', i % 2 === 0 ? ORANGE : '#c55f33')),
  ]),
  ...tiledHouse(0.55, -0.62, 0.24, 0.42, 0.3, '#f2e8d2', ORANGE), ...tiledHouse(0.86, -0.64, 0.26, 0.4, 0.3, '#ead9b6', '#c55f33'), ...tiledHouse(0.82, -0.96, 0.34, 0.44, 0.24, '#f2e8d2', ORANGE), { ...box(0.045, 0.14, 0.045, '#e9dcc0', 0.2, COURT + 0.42, -0.4), smoke: true }, { ...box(0.045, 0.14, 0.045, '#e9dcc0', -0.5, COURT + 0.4, -0.02), smoke: true }, { ...box(0.045, 0.14, 0.045, '#e9dcc0', 0.6, COURT + 0.44, -0.62), smoke: true },
  ...tiledHouse(-0.36, 0.52, 0.3, 0.3, 0.2, '#f2e8d2', ORANGE), ...tiledHouse(0.0, 0.52, 0.3, 0.32, 0.2, '#ead9b6', '#c55f33'), ...tree(0.7, 0.52, 0.8), ...tree(-0.98, -0.5, 0.7), ...tree(-0.98, 0.6, 0.6),
  ...roundShip(-0.72, 1.14, 6, 1.25), ...roundShip(0.36, 1.18, 186, 1.0, 1), ...person(-0.5, 0.24, '#8a3a3a'), ...person(-0.1, 0.27, '#39506b'), ...person(0.3, 0.22, '#e9dcc0'), ...person(0.5, 0.42, '#4e6a4a'),
];
