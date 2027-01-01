/**
 * The Hall of Heroes in the Age of Discovery, one per nation (decisions 0076,
 * 0086): 'hero_hall:<nation>@4', and 'building:hero_hall@4' for where the
 * nation is not known. The plan is that of every Hall (hero-hall-recipes.ts):
 * a court open toward the camera, the side's carpet, a gilded hero, and the
 * hall at the back. Roofs keep the nation's own colour; carpet, banners and
 * flags take the side's.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { GLASS, GLOW, GREY, GREY_DARK, MARBLE, MARBLE_DARK, WATER, archWindow, column, ring } from './civic-parts.js';
import { CHALK, CHALK_DARK, GRAVEL, LAWN, LEAF, LEADEN, ROSE, balustrade, clock, cone, dormer, group, house, sashes, stack, topiary } from './discovery-parts.js';
import {
  BLACKWOOD, COURT, FELT, GOLD, KHAN_BLUE, LACQUER, LOG_DARK, TILE_GOLD, TURQUOISE, VERMILION, WHITEWASH,
  banner, beast, box, court, crescent, dome, door, gable, ger, lanternStone, lilies, pair, pine, posts, statue, sweep, taper, tug, turned,
} from './hero-hall-recipes.js';

const COPPER = '#5f9d86';
const COPPER_DARK = '#4a8070';
const HONEY = '#ecd9a6';
const SUNNY = '#f0c95e';
const SLATE = '#4d5f78';
const SKY = '#8fc1cf';
const AZURE = '#2e5f9e';
const AZURE_DARK = '#234a7d';
const BLOSSOM = '#d8527a';
const VINE = '#5c8a3f';

/** A dome in its own colour on a drum of columns, ribbed in gold, a lantern and a spire on top. */
const ribbed = (x: number, z: number, r: number, base: number, color: string, drum: string, h: number, rib: string = GOLD): Part[] => [
  turned([[r * 1.12, 0], [r * 1.12, 0.05]], CHALK, x, base, z, { sides: 16 }), turned([[r * 0.86, 0], [r * 0.86, h]], drum, x, base + 0.05, z, { sides: 16 }),
  ...Array.from({ length: 12 }, (_, i) => (i * 30 * Math.PI) / 180).flatMap((a) => [turned([[0.032, 0], [0.028, h]], CHALK, x + Math.sin(a) * r * 0.98, base + 0.05, z + Math.cos(a) * r * 0.98, { sides: 6 }), box(0.05, h * 0.6, 0.02, GLASS, x + Math.sin(a + 0.26) * r * 0.86, base + 0.05 + h * 0.16, z + Math.cos(a + 0.26) * r * 0.86, { ry: ((a + 0.26) * 180) / Math.PI })]),
  turned([[r * 1.12, 0], [r * 1.12, 0.05], [r * 0.98, 0.07]], CHALK, x, base + 0.05 + h, z, { sides: 16 }),
  turned([[r, 0], [r * 0.98, r * 0.35], [r * 0.82, r * 0.75], [r * 0.5, r * 1.08], [r * 0.16, r * 1.22]], color, x, base + 0.11 + h, z, { sides: 16 }),
  ...Array.from({ length: 8 }, (_, i) => i * 45 + 22.5).flatMap((deg): Part[] => { const a = (deg * Math.PI) / 180; return [[0.99, 0.17, 0, 0.36], [0.9, 0.55, 22, 0.42], [0.66, 0.92, 50, 0.44], [0.33, 1.15, 74, 0.34]].map(([k, y, lean, len]) => box(0.035, r * len!, 0.03, rib, x + Math.sin(a) * r * k!, base + 0.11 + h + r * (y! - len! / 2), z + Math.cos(a) * r * k!, { ry: deg, rx: -lean! })); }),
  turned([[r * 0.24, 0], [r * 0.24, 0.05]], CHALK, x, base + 0.1 + h + r * 1.2, z, { sides: 8 }), turned([[r * 0.17, 0], [r * 0.17, r * 0.34]], GLOW, x, base + 0.15 + h + r * 1.2, z, { sides: 8 }),
  turned([[r * 0.25, 0], [r * 0.2, r * 0.16], [r * 0.05, r * 0.3]], color, x, base + 0.15 + h + r * 1.54, z, { sides: 8 }), turned([[0.03, 0], [0.045, 0.04], [0.008, 0.26]], GOLD, x, base + 0.14 + h + r * 1.82, z, { sides: 6 }),
];

/** Bulbs in a bed edged with stone: two rows of tulips. */
const tulips = (x: number, z: number, w: number, d: number, color: string, other: string): Part[] => {
  const n = Math.max(3, Math.round(w / 0.085));
  return [
    box(w + 0.05, 0.05, d + 0.05, MARBLE, x, COURT, z), box(w, 0.07, d, '#5a4630', x, COURT, z),
    ...Array.from({ length: n * 2 }, (_, i): Part[] => {
      const px = x + (((i >> 1) + 0.5) / n - 0.5) * w, pz = z + (i % 2 ? 1 : -1) * d * 0.22;
      return [box(0.014, 0.09, 0.014, LEAF, px, COURT + 0.06, pz), turned([[0.014, 0], [0.032, 0.025], [0.02, 0.07]], i % 3 === 0 ? other : color, px, COURT + 0.14, pz, { sides: 5 })];
    }).flat(),
  ];
};
/** A bed of box hedge in scrolls, as it was laid before a palace. */
const parterre = (x: number, z: number, w: number, d: number): Part[] => [
  box(w, 0.03, d, LAWN, x, COURT, z), box(w, 0.07, 0.035, LEAF, x, COURT, z - d / 2 + 0.02), box(w, 0.07, 0.035, LEAF, x, COURT, z + d / 2 - 0.02), box(0.035, 0.07, d, LEAF, x - w / 2 + 0.02, COURT, z), box(0.035, 0.07, d, LEAF, x + w / 2 - 0.02, COURT, z),
  turned([[d * 0.3, 0], [d * 0.3, 0.06], [d * 0.2, 0.06], [d * 0.2, 0]], LEAF, x, COURT, z, { sides: 12, open: true }), turned([[d * 0.19, 0], [d * 0.19, 0.04]], BLOSSOM, x, COURT, z, { sides: 10 }), cone(x, z, COURT + 0.02, 0.24),
];
/** A trophy of arms on a parapet: a gilded breastplate between two standards. */
const trophy = (x: number, y: number, z: number, s = 1): Part[] => group([
  box(0.12, 0.05, 0.1, CHALK, 0, 0, 0), taper(0.09, 0.07, 0.13, 0.09, 0.12, GOLD, 0, 0.05, 0), turned([[0.045, 0], [0.05, 0.04], [0.015, 0.09]], GOLD, 0, 0.18, 0, { sides: 7 }),
  ...pair((e) => [box(0.02, 0.26, 0.02, GOLD, e * 0.05, 0.05, -0.02, { rz: -e * 24 }), box(0.09, 0.09, 0.015, '#ffffff', e * 0.13, 0.19, -0.02, { rz: -e * 24, team: true })]),
], x, y, z, 0, s);
/** Steps up to a door, `n` of them. */
const steps = (w: number, z: number, n: number, color: string, rise = 0.045): Part[] => Array.from({ length: n }, (_, i) => box(w, rise * (i + 1), 0.09, color, 0, COURT, z - i * 0.085));

/** A royal hospital for old soldiers: brick and white stone, a tall portico and a domed lantern. */
const ENGLAND: readonly Part[] = [
  ...court(GRAVEL, '#a8906e'),
  // The long hall and its wings, which reach toward the camera.
  ...house(0, -0.86, 2.3, 0.78, 0.6, COURT, { wall: ROSE, floors: 2, windows: 10, lit: [2, 17], skip: [3, 4, 5, 6, 13, 14, 15, 16] }),
  taper(2.42, 0.74, 2.0, 0.08, 0.34, LEADEN, 0, COURT + 0.78, -0.86), ...[-0.86, -0.56, 0.56, 0.86].flatMap((x) => dormer(x, COURT + 0.8, -0.56, x === 0.56)),
  ...pair((s) => [
    ...house(s * 1.04, -0.2, 0.44, 0.66, 0.78, COURT, { wall: ROSE, floors: 2, windows: 2, lit: s > 0 ? [1] : [2] }), taper(0.56, 0.9, 0.06, 0.5, 0.3, LEADEN, s * 1.04, COURT + 0.66, -0.2),
    ...stack(s * 1.0, -0.92, COURT + 0.98, 0.34),
  ]),
  // The portico: four tall white columns under a pediment, the lantern above.
  box(0.92, 0.9, 0.4, CHALK, 0, COURT, -0.62), ...steps(0.86, -0.02, 3, CHALK_DARK),
  ...[-0.36, -0.13, 0.13, 0.36].flatMap((x) => column(x, -0.24, 0.72, COURT + 0.12, CHALK, 0.052)), box(0.9, 0.06, 0.2, CHALK_DARK, 0, COURT + 0.07, -0.26),
  box(0.96, 0.1, 0.34, CHALK, 0, COURT + 0.84, -0.32), gable(0.36, 0.24, 1.0, CHALK, 0, COURT + 0.94, -0.32, { ry: 90 }), gable(0.37, 0.16, 0.72, ROSE, 0, COURT + 0.96, -0.32, { ry: 90 }), turned([[0.06, 0], [0.06, 0.03]], GOLD, 0, COURT + 1.03, -0.14, { rx: 90, sides: 10 }),
  ...door(-0.4, 0.24, 0.5, CHALK_DARK, '#2b4a3a', COURT + 0.12),
  box(0.52, 0.26, 0.52, CHALK, 0, COURT + 0.98, -0.82), ...clock(0, COURT + 1.12, -0.555, 0.08), ...ribbed(0, -0.82, 0.24, COURT + 1.24, LEADEN, CHALK, 0.26, CHALK_DARK),
  // Guns taken in old wars stand at the court's edge.
  ...pair((s) => [box(0.5, 0.03, 0.62, LAWN, s * 1.02, COURT, 0.78), ...topiary(s * 0.7, 0.36, COURT, 0.9), ...group([
    turned([[0.055, 0], [0.075, 0.03], [0.07, 0.2], [0.05, 0.44], [0.062, 0.48]], '#8a7a4a', 0, 0.14, -0.2, { rx: 84, sides: 9 }), box(0.17, 0.08, 0.34, LOG_DARK, 0, 0.03, -0.04),
  ], s * 1.02, COURT, 0.8, 0)]),
  ...banner(-0.62, 0.98, 1.05, 0.22), ...banner(0.62, 0.98, 1.05, 0.22), ...statue(0, 1.1, CHALK),
];

/** The pavilion of the Tulip Era: tiled walls and fountain houses with gilt grilles, a rippling eave, five domes and water among the tulips. */
const TURKIYE: readonly Part[] = [
  ...court('#e6dcc6', '#a8906e'),
  box(2.3, 0.1, 1.66, MARBLE, 0, COURT, -0.48), box(2.36, 0.04, 1.72, MARBLE_DARK, 0, COURT, -0.48),
  box(1.56, 0.86, 1.2, WHITEWASH, 0, COURT + 0.1, -0.56), box(1.58, 0.2, 1.22, TURQUOISE, 0, COURT + 0.72, -0.56), ...[0.7, 0.92].map((y) => box(1.6, 0.03, 1.24, GOLD, 0, COURT + y, -0.56)),
  // Tiles in blue and red under the frieze, either side of the door.
  ...[-0.42, 0.42].flatMap((x) => [box(0.3, 0.5, 0.03, TURQUOISE, x, COURT + 0.16, 0.045), box(0.25, 0.45, 0.04, '#f4efe2', x, COURT + 0.185, 0.045), ...[0, 1, 2].flatMap((r) => [-0.07, 0.07].map((dx) => box(0.07, 0.07, 0.05, r % 2 ? '#c9302c' : '#2f6fa8', x + dx, COURT + 0.225 + r * 0.14, 0.045, { rz: 45 })))]),
  // Fountain houses at the corners.
  ...pair((s) => [[0.02, 1], [-1.0, 0.8]].flatMap(([z, k]): Part[] => [
    turned([[0.32, 0], [0.32, 0.86]], WHITEWASH, s * 0.78, COURT + 0.1, z!, { sides: 14 }), turned([[0.33, 0], [0.33, 0.2]], TURQUOISE, s * 0.78, COURT + 0.72, z!, { sides: 14 }), ...[0.7, 0.92].map((y) => turned([[0.34, 0], [0.34, 0.03]], GOLD, s * 0.78, COURT + y, z!, { sides: 14 })), turned([[0.36, 0], [0.36, 0.09]], MARBLE_DARK, s * 0.78, COURT + 0.1, z!, { sides: 14 }),
    ...(k === 1 ? [-46, 0, 46].flatMap((d) => { const a = (d * Math.PI) / 180, [sx, cz] = [Math.sin(a), Math.cos(a)]; return [box(0.18, 0.42, 0.03, GOLD, s * 0.78 + sx * 0.32, COURT + 0.23, z! + cz * 0.32, { ry: d }), box(0.14, 0.37, 0.04, '#24586a', s * 0.78 + sx * 0.32, COURT + 0.255, z! + cz * 0.32, { ry: d }), ...[-0.035, 0.035].map((dx) => box(0.012, 0.37, 0.046, GOLD, s * 0.78 + sx * 0.32 + cz * dx, COURT + 0.255, z! + cz * 0.32 - sx * dx, { ry: d }))]; }) : []),
  ])),
  ...archWindow(0, COURT + 0.1, 0.06, 0.34, 0.6, '#2f6a62', GOLD), box(0.02, 0.5, 0.06, GOLD, 0, COURT + 0.1, 0.06), ...steps(0.6, 0.42, 2, MARBLE_DARK, 0.05),
  // The eave: broad over the walls, rounder and lower over the corners, its rim painted.
  taper(1.98, 1.56, 2.04, 1.62, 0.05, GOLD, 0, COURT + 0.96, -0.54), taper(2.04, 1.62, 1.5, 1.08, 0.2, LEADEN, 0, COURT + 1.0, -0.54),
  ...pair((s) => [[0.02, 0.5], [-1.0, 0.42]].flatMap(([z, r]): Part[] => [turned([[r!, 0], [r! + 0.02, 0.05]], GOLD, s * 0.8, COURT + 0.95, z! - 0.02, { sides: 14 }), turned([[r! + 0.02, 0], [r! * 0.7, 0.12], [r! * 0.46, 0.2]], LEADEN, s * 0.8, COURT + 0.99, z! - 0.02, { sides: 14 }), ...dome(s * 0.8, z! - 0.02, 0.2, COURT + 1.12, '#4f9d9a', WHITEWASH, 1.05), ...(z! > 0 ? crescent(s * 0.8, COURT + 1.42, z! - 0.02, 0.05) : [])])),
  ...Array.from({ length: 7 }, (_, i) => box(0.09, 0.06, 0.03, i % 2 ? '#c9302c' : TURQUOISE, (i - 3) * 0.17, COURT + 0.91, 0.26)),
  ...dome(0, -0.54, 0.46, COURT + 1.14, '#4f9d9a', WHITEWASH, 0.95), ...crescent(0, COURT + 1.74, -0.54, 0.09),
  // Tulips either side of the way, and a channel of water between their beds.
  ...pair((s) => [
    ...tulips(s * 0.86, 0.78, 0.62, 0.15, '#c9302c', '#f0c04a'), box(0.7, 0.05, 0.19, MARBLE, s * 0.86, COURT, 0.99), box(0.62, 0.012, 0.12, WATER, s * 0.86, COURT + 0.045, 0.99), ...tulips(s * 0.86, 1.2, 0.62, 0.15, BLOSSOM, '#f4efe2'),
  ]),
  ...banner(-0.42, 0.76, 1.0, 0.2), ...banner(0.42, 0.76, 1.0, 0.2), ...statue(0, 1.12, MARBLE),
];

/** The dome of the invalids: gold over a front of honey stone, parterres and trophies before it. */
const FRANCE: readonly Part[] = [
  ...court(GRAVEL, '#a8906e'),
  ...house(0, -0.86, 2.4, 0.72, 0.62, COURT, { wall: HONEY, floors: 2, windows: 12, lit: [1, 22], skip: [4, 5, 6, 7, 16, 17, 18, 19] }),
  taper(2.5, 0.76, 2.3, 0.46, 0.26, SLATE, 0, COURT + 0.72, -0.86), box(2.32, 0.03, 0.48, GOLD, 0, COURT + 0.98, -0.86), ...[-0.96, -0.66, 0.66, 0.96].flatMap((x) => dormer(x, COURT + 0.74, -0.55, x === 0.96)),
  // The church front: two orders of columns and a pediment under the drum.
  box(0.98, 1.0, 0.84, HONEY, 0, COURT, -0.72), ...sashes(0, COURT + 0.62, -0.3, 0.8, 3, 0.26, [1]), box(1.06, 0.06, 0.92, CHALK, 0, COURT + 0.52, -0.72), box(1.08, 0.07, 0.94, CHALK, 0, COURT + 0.96, -0.72),
  ...[-0.4, -0.2, 0.2, 0.4].flatMap((x) => [...column(x, -0.2, 0.44, COURT + 0.1, CHALK, 0.042), ...column(x, -0.23, 0.36, COURT + 0.58, CHALK, 0.036)]),
  box(1.0, 0.08, 0.3, CHALK_DARK, 0, COURT + 0.03, -0.18), gable(0.16, 0.22, 0.62, CHALK, 0, COURT + 1.03, -0.28, { ry: 90 }), gable(0.17, 0.14, 0.4, HONEY, 0, COURT + 1.05, -0.28, { ry: 90 }),
  ...door(-0.29, 0.26, 0.42, GOLD, '#2f4f9e', COURT + 0.1), ...lilies(0, COURT + 1.06, -0.18), ...steps(0.7, 0.06, 2, CHALK_DARK),
  ...ribbed(0, -0.78, 0.43, COURT + 1.02, '#e2ab33', HONEY, 0.32, '#fbe08a'),
  ...pair((s) => [...trophy(s * 0.44, COURT + 1.03, -0.3, 0.9), ...parterre(s * 0.86, 0.42, 0.78, 0.46), ...parterre(s * 0.86, 1.02, 0.78, 0.46), ...balustrade(s * 0.86, 0.12, 0.8, COURT)]),
  ...banner(-0.42, 0.72, 0.95, 0.2), ...banner(0.42, 0.72, 0.95, 0.2), ...statue(0, 1.12, CHALK),
];

/** A summer palace on its vineyard: one storey of yellow and white under a green dome, terraces stepping down to the court. */
const GERMANY: readonly Part[] = [
  ...court(GRAVEL, '#a8906e'),
  // Three terraces with vines behind glass.
  ...[0, 1, 2].flatMap((i): Part[] => {
    const front = 0.52 - i * 0.24, h = 0.11 * (i + 1);
    return [box(2.72 - i * 0.12, h, front + 1.37, '#d9c9a4', 0, COURT, (front - 1.37) / 2), box(2.74 - i * 0.12, 0.025, 0.06, CHALK, 0, COURT + h, front - 0.02), ...pair((s) => Array.from({ length: 6 }, (_, k) => box(0.13, 0.085, 0.03, k % 2 ? '#8fb7c4' : VINE, s * (0.42 + k * 0.16), COURT + h - 0.1, front)))];
  }),
  ...Array.from({ length: 7 }, (_, i) => box(0.6, 0.048 * (i + 1), 0.09, CHALK_DARK, 0, COURT, 0.6 - i * 0.09)),
  // The palace.
  box(2.36, 0.56, 0.62, SUNNY, 0, COURT + 0.33, -0.9), box(2.42, 0.05, 0.68, CHALK, 0, COURT + 0.33, -0.9), box(2.44, 0.06, 0.7, CHALK, 0, COURT + 0.86, -0.9),
  ...[-1.02, -0.79, -0.56, 0.56, 0.79, 1.02].flatMap((x) => archWindow(x, COURT + 0.38, -0.585, 0.15, 0.4, x === -0.56 || x === 1.02 ? GLOW : GLASS, CHALK)),
  ...[-1.14, -0.905, -0.675, 0.675, 0.905, 1.14].map((x) => box(0.045, 0.5, 0.05, CHALK, x, COURT + 0.37, -0.585)),
  ...pair((s) => balustrade(s * 0.8, -0.58, 0.74, COURT + 0.92)), taper(2.3, 0.56, 1.9, 0.1, 0.2, COPPER, 0, COURT + 0.92, -0.93),
  // The oval hall at its middle, bowed toward the garden.
  turned([[0.46, 0], [0.46, 0.66]], SUNNY, 0, COURT + 0.33, -0.78, { sides: 16 }), turned([[0.5, 0], [0.5, 0.05]], CHALK, 0, COURT + 0.33, -0.78, { sides: 16 }), turned([[0.52, 0], [0.52, 0.06]], CHALK, 0, COURT + 0.96, -0.78, { sides: 16 }),
  ...[-48, -24, 24, 48].flatMap((d) => { const a = (d * Math.PI) / 180; return [box(0.12, 0.42, 0.03, CHALK, Math.sin(a) * 0.46, COURT + 0.4, -0.78 + Math.cos(a) * 0.46, { ry: d }), box(0.085, 0.38, 0.04, GLASS, Math.sin(a) * 0.462, COURT + 0.41, -0.78 + Math.cos(a) * 0.462, { ry: d })]; }),
  ...[-36, -12, 12, 36].map((d) => { const a = (d * Math.PI) / 180; return taper(0.05, 0.05, 0.08, 0.06, 0.56, CHALK, Math.sin(a) * 0.48, COURT + 0.4, -0.78 + Math.cos(a) * 0.48, { ry: d }); }),
  ...door(-0.33, 0.18, 0.44, GOLD, '#3f6a5a', COURT + 0.36),
  turned([[0.5, 0], [0.49, 0.13], [0.4, 0.3], [0.22, 0.42], [0.08, 0.46]], COPPER, 0, COURT + 1.02, -0.78, { sides: 16 }), ...[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const a = (d * Math.PI) / 180; return box(0.03, 0.3, 0.03, COPPER_DARK, Math.sin(a) * 0.46, COURT + 1.1, -0.78 + Math.cos(a) * 0.46, { ry: d, rx: -30 }); }),
  turned([[0.1, 0], [0.08, 0.12], [0.1, 0.13], [0.03, 0.2]], CHALK, 0, COURT + 1.46, -0.78, { sides: 8 }), turned([[0.03, 0], [0.05, 0.04], [0.01, 0.2]], GOLD, 0, COURT + 1.65, -0.78, { sides: 6 }),
  ...pair((s) => [cone(s * 1.22, 0.36, COURT + 0.11, 0.4), cone(s * 1.18, 0.12, COURT + 0.22, 0.4), ...parterre(s * 0.86, 0.98, 0.72, 0.48), turned([[0.05, 0], [0.09, 0.05], [0.07, 0.12], [0.1, 0.15]], CHALK, s * 0.4, COURT + 0.05, 0.66, { sides: 8 })]),
  ...banner(-0.42, 0.98, 1.05, 0.2), ...banner(0.42, 0.98, 1.05, 0.2), ...statue(0, 1.12, CHALK),
];

/** The Khan's walled palace: white walls that lean inward under a dark red frieze, gilded roofs, and the great tent before it. */
const MONGOLIA: readonly Part[] = [
  ...court('#dccdaa', '#a07f52'),
  taper(2.5, 1.24, 2.26, 1.06, 0.76, '#f4efe2', 0, COURT, -0.72), box(2.3, 0.16, 1.1, '#7a2a24', 0, COURT + 0.76, -0.72), box(2.36, 0.04, 1.16, '#f4efe2', 0, COURT + 0.92, -0.72), box(2.34, 0.03, 1.14, GOLD, 0, COURT + 0.75, -0.72),
  ...[-0.9, -0.62, 0.62, 0.9].flatMap((x) => [taper(0.19, 0.04, 0.15, 0.04, 0.27, '#2b2422', x, COURT + 0.3, -0.155, { rx: -7 }), box(0.1, 0.18, 0.04, GLOW, x, COURT + 0.34, -0.135, { rx: -7 }), box(0.22, 0.035, 0.09, LACQUER, x, COURT + 0.57, -0.15)]),
  ...[-0.98, -0.66, 0.66, 0.98].map((x) => turned([[0.06, 0], [0.06, 0.03]], GOLD, x, COURT + 0.84, -0.17, { rx: 90, sides: 10 })),
  // The gate house and the upper hall with their gilded roofs.
  taper(0.86, 0.5, 0.78, 0.42, 0.86, '#a8352b', 0, COURT, -0.2), ...posts(4, 0.78, 0.09, 0.62, GOLD, COURT + 0.06), box(0.92, 0.1, 0.5, KHAN_BLUE, 0, COURT + 0.84, -0.2), ...sweep(1.24, 0.84, 0.32, TILE_GOLD, '#b9822a', 0, COURT + 0.93, -0.2), ...door(0.06, 0.32, 0.46, GOLD, '#2f5a86'),
  box(1.5, 0.32, 0.66, '#a8352b', 0, COURT + 0.96, -0.84), ...posts(7, 1.5, -0.5, 0.32, GOLD, COURT + 0.96), box(1.56, 0.06, 0.72, KHAN_BLUE, 0, COURT + 1.24, -0.84), ...sweep(1.96, 1.1, 0.42, TILE_GOLD, '#b9822a', 0, COURT + 1.3, -0.84),
  turned([[0.04, 0], [0.07, 0.05], [0.03, 0.12], [0.05, 0.15], [0.01, 0.28]], GOLD, 0, COURT + 1.72, -0.84, { sides: 8 }),
  ...pair((s) => [turned([[0.07, 0], [0.07, 0.24], [0.09, 0.27]], GOLD, s * 1.06, COURT + 0.96, -0.24, { sides: 8 }), ...ger(s * 0.92, 0.56, 0.36, FELT, s > 0 ? KHAN_BLUE : '#a8352b'), ...door(0.94, 0.14, 0.2, GOLD, s > 0 ? '#a8352b' : KHAN_BLUE).map((p): Part => ({ ...p, p: [p.p![0] + s * 0.92, p.p![1], p.p![2] - 0.005] })), ...tug(s * 1.26, 1.1, '#f2ebdb', 1.3), ...beast(s * 0.52, 1.14, GOLD)]),
  ...statue(0, 1.12, MARBLE),
];

/** A roof of blue tiles over a round hall: a gilt rim, ribs, and a slope that flattens toward the eave. */
const roundRoof = (r: number, top: number, y: number, h: number): Part[] => [
  turned([[r, 0], [r * 0.99, 0.045]], GOLD, 0, y, -0.5, { sides: 20 }), turned([[r * 0.99, 0], [r * 0.78, h * 0.3], [top + (r - top) * 0.25, h * 0.7], [top, h]], AZURE, 0, y + 0.04, -0.5, { sides: 20 }),
  ...Array.from({ length: 10 }, (_, i) => (i * 36 + 18) * (Math.PI / 180)).map((a) => taper(0.035, 0.02, 0.03, 0.02, Math.hypot(r - top, h) * 0.84, AZURE_DARK, Math.sin(a) * r * 0.95, y + 0.05, -0.5 + Math.cos(a) * r * 0.95, { ry: (a * 180) / Math.PI, rx: -(Math.atan2(r - top, h) * 180) / Math.PI })),
];
/** A round hall of the Qing under three roofs of blue tiles, raised on rings of white marble. */
const CHINA: readonly Part[] = [
  ...court('#e2d9c4', '#a8906e'),
  // Three terraces, each railed but for the way up.
  ...[[1.3, 0, -0.08], [1.12, 0.1, -0.27], [0.95, 0.2, -0.44]].flatMap(([r, y, z]): Part[] => [
    turned([[r!, 0], [r!, 0.1]], y === 0.1 ? MARBLE : WHITEWASH, 0, COURT + y!, z!, { sides: 24 }),
    ...ring(0, z!, r! - 0.03, 22, -180 + (18 / r!) * 1.0, 180 - (18 / r!) * 1.0, (px, pz, w, ry, i) => [box(w + 0.01, 0.03, 0.04, CHALK, px, COURT + y! + 0.155, pz, { ry }), box(0.05, 0.1, 0.05, CHALK, px, COURT + y! + 0.1, pz, { ry }), ...(i % 2 ? [box(0.05, 0.02, 0.05, GOLD, px, COURT + y! + 0.2, pz, { ry })] : [])]),
  ]),
  // The way up, a carved slab between its stairs.
  ...Array.from({ length: 10 }, (_, i) => box(0.54, 0.0305 * (i + 1), 0.09, i % 2 ? MARBLE : MARBLE_DARK, 0, COURT, 1.27 - i * 0.082)), box(0.17, 0.03, 0.84, '#8fb0c4', 0, COURT + 0.16, 0.92, { rx: 20 }),
  turned([[0.56, 0], [0.56, 0.6]], '#a8332a', 0, COURT + 0.3, -0.5, { sides: 20 }), ...Array.from({ length: 12 }, (_, i) => ((i * 30 + 15) * Math.PI) / 180).map((a) => turned([[0.045, 0], [0.045, 0.6]], VERMILION, Math.sin(a) * 0.66, COURT + 0.3, -0.5 + Math.cos(a) * 0.66, { sides: 7 })),
  turned([[0.7, 0], [0.7, 0.11]], '#2f7f6a', 0, COURT + 0.83, -0.5, { sides: 20 }), turned([[0.705, 0], [0.705, 0.03]], GOLD, 0, COURT + 0.87, -0.5, { sides: 20 }), ...[-60, -30, 30, 60].map((d) => { const a = (d * Math.PI) / 180; return box(0.18, 0.44, 0.03, GOLD, Math.sin(a) * 0.565, COURT + 0.34, -0.5 + Math.cos(a) * 0.565, { ry: d }); }),
  ...door(0.07, 0.24, 0.46, GOLD, '#8a2a20', COURT + 0.3),
  ...roundRoof(0.92, 0.5, COURT + 0.93, 0.24), turned([[0.49, 0], [0.49, 0.16]], '#a8332a', 0, COURT + 1.15, -0.5, { sides: 20 }), turned([[0.5, 0], [0.5, 0.05]], '#2f7f6a', 0, COURT + 1.27, -0.5, { sides: 20 }),
  ...roundRoof(0.7, 0.36, COURT + 1.31, 0.22), turned([[0.35, 0], [0.35, 0.16]], '#a8332a', 0, COURT + 1.51, -0.5, { sides: 20 }), turned([[0.36, 0], [0.36, 0.05]], '#2f7f6a', 0, COURT + 1.63, -0.5, { sides: 20 }),
  ...roundRoof(0.52, 0.06, COURT + 1.67, 0.42), turned([[0.07, 0], [0.11, 0.06], [0.1, 0.13], [0.03, 0.2]], GOLD, 0, COURT + 2.12, -0.5, { sides: 10 }),
  ...pair((s) => [turned([[0.07, 0], [0.13, 0.05], [0.12, 0.16], [0.15, 0.2]], '#8f7a48', s * 1.0, COURT, 1.16, { sides: 10 }), turned([[0.11, 0], [0.02, 0.12]], '#f2a13a', s * 1.0, COURT + 0.19, 1.16, { sides: 6 })]), ...beast(-0.6, 1.2, GOLD),
  ...banner(-1.24, 1.14, 1.15, 0.2), ...banner(1.24, 1.14, 1.15, 0.2), ...statue(0.62, 1.16, MARBLE, 0.8),
];

/** A shogun's memorial gate: black lacquer and gold leaf under curved gables, white posts, cedars and stone lanterns. */
const curvedGable = (x: number, y: number, z: number, w: number, d: number): Part[] => {
  const arch = (k: number, up: number): (readonly [number, number])[] => [[-1, 0], [-0.86, 0.04], [-0.62, 0.17], [-0.34, 0.5], [0, 0.64], [0.34, 0.5], [0.62, 0.17], [0.86, 0.04], [1, 0]].map(([px, py]) => [px! * (w / 2) * k, py! * w * 0.42 * k + up] as const);
  const [under, over] = [arch(0.94, 0), arch(1, 0.055)];
  const front = [...under, ...[...over].reverse()];
  return [
    { loft: [front.map(([px, py]) => [px, py, 0] as const), front.map(([px, py]) => [px, py, d] as const)], color: '#2f2c33', p: [x, y, z - d] },
    { loft: [[...over].reverse().map(([px, py]) => [px, py + 0.012, 0] as const), [...over].reverse().map(([px, py]) => [px, py + 0.012, d + 0.01] as const)], color: '#454a55', p: [x, y, z - d] },
    ...arch(0.97, 0.03).slice(0, -1).map(([px, py], i): Part => { const [qx, qy] = arch(0.97, 0.03)[i + 1]!; return box(Math.hypot(qx - px, qy - py) + 0.02, 0.035, 0.03, GOLD, x + (px + qx) / 2, y + (py + qy) / 2 - 0.0175, z + 0.012, { rz: (Math.atan2(qy - py, qx - px) * 180) / Math.PI }); }),
    turned([[0.05, 0], [0.05, 0.03]], GOLD, x, y + w * 0.16, z - 0.01, { rx: 90, sides: 10 }), taper(0.14, 0.03, 0.02, 0.03, 0.12, GOLD, x, y + w * 0.27, z + 0.02, { rz: 180 }),
  ];
};
const JAPAN: readonly Part[] = [
  ...court('#d8d0bd', '#8f897f'),
  taper(2.56, 1.6, 2.42, 1.46, 0.2, GREY_DARK, 0, COURT, -0.54), box(2.36, 0.03, 1.4, GREY, 0, COURT + 0.2, -0.54),
  // Corridors at each side, latticed in gold and red.
  ...pair((s) => [box(0.74, 0.44, 0.5, BLACKWOOD, s * 0.82, COURT + 0.22, -0.8), box(0.7, 0.24, 0.52, LACQUER, s * 0.82, COURT + 0.34, -0.8), ...[-0.22, 0, 0.22].map((k) => box(0.15, 0.17, 0.54, GOLD, s * 0.82 + k, COURT + 0.375, -0.8)), ...[-0.33, -0.11, 0.11, 0.33].map((k) => box(0.05, 0.44, 0.05, CHALK, s * 0.82 + k, COURT + 0.22, -0.53)), ...sweep(0.98, 0.78, 0.3, '#454a55', GOLD, s * 0.82, COURT + 0.64, -0.84)]),
  // The gate: two storeys on white posts, brackets of gold and colour between them.
  box(1.0, 0.56, 0.8, BLACKWOOD, 0, COURT + 0.22, -0.52), ...[-0.48, -0.24, 0.24, 0.48].map((x) => box(0.085, 0.58, 0.085, CHALK, x, COURT + 0.2, -0.08)), ...door(-0.115, 0.3, 0.46, GOLD, '#8a221e', COURT + 0.22), ...pair((s) => [box(0.14, 0.34, 0.03, GOLD, s * 0.36, COURT + 0.34, -0.11)]),
  box(1.16, 0.1, 0.96, GOLD, 0, COURT + 0.78, -0.5), ...Array.from({ length: 11 }, (_, i) => box(0.07, 0.1, 0.05, ['#2f7f86', LACQUER, '#3f8f5a'][i % 3]!, (i / 10 - 0.5) * 1.08, COURT + 0.78, -0.01)), box(1.3, 0.035, 1.1, BLACKWOOD, 0, COURT + 0.88, -0.48), ...balustrade(0, 0.03, 1.22, COURT + 0.91).map((p): Part => ({ ...p, color: LACQUER })),
  box(0.94, 0.42, 0.66, '#2b2730', 0, COURT + 0.91, -0.56), ...[-0.42, -0.2, 0.2, 0.42].map((x) => box(0.075, 0.42, 0.075, CHALK, x, COURT + 0.91, -0.21)), ...[-0.31, 0, 0.31].map((x) => box(x === 0 ? 0.26 : 0.13, 0.28, 0.03, GOLD, x, COURT + 0.96, -0.22)), box(0.16, 0.2, 0.04, LACQUER, 0, COURT + 1.0, -0.215), box(1.08, 0.1, 0.78, GOLD, 0, COURT + 1.31, -0.58),
  ...sweep(1.7, 1.1, 0.5, '#454a55', GOLD, 0, COURT + 1.4, -0.72), ...curvedGable(0, COURT + 1.37, 0.02, 1.04, 0.5), ...pair((s) => [taper(0.07, 0.07, 0.02, 0.03, 0.2, GOLD, s * 0.46, COURT + 1.88, -0.72, { rz: -s * 24 })]),
  ...steps(0.66, 0.5, 4, GREY, 0.05), ...pair((s) => [...pine(s * 1.18, 0.4, 1.5), ...pine(s * 1.13, -1.13, 1.7), ...lanternStone(s * 0.56, 0.62), ...lanternStone(s * 0.56, 1.06), box(0.42, 0.04, 0.7, '#7f9a5a', s * 1.1, COURT, 0.98), taper(0.2, 0.16, 0.1, 0.08, 0.14, GREY, s * 1.1, COURT + 0.03, 1.12), turned([[0.13, 0], [0.12, 0.08], [0.05, 0.13]], LEAF, s * 1.16, COURT + 0.03, 0.84, { sides: 7 })]),
  ...banner(-0.86, 0.5, 1.2, 0.2), ...banner(0.86, 0.5, 1.2, 0.2), ...statue(0, 1.14, GREY_DARK),
];

/** The new capital on the river: a long front of sky blue and white, and a gilded spire over the gate. */
const RUSSIA: readonly Part[] = [
  ...court(GRAVEL, '#a8906e'),
  ...house(0, -0.82, 2.4, 0.86, 0.64, COURT, { wall: SKY, floors: 2, windows: 12, lit: [2, 21, 12], skip: [5, 6, 17, 18], corners: false }),
  ...[-1.14, -0.95, -0.76, -0.57, 0.57, 0.76, 0.95, 1.14].flatMap((x) => column(x, -0.48, 0.74, COURT + 0.05, CHALK, 0.036)), ...pair((s) => balustrade(s * 0.8, -0.52, 0.78, COURT + 0.86)),
  taper(2.42, 0.66, 2.0, 0.1, 0.24, '#5c8f73', 0, COURT + 0.86, -0.84), ...pair((s) => [box(0.05, 0.12, 0.05, GOLD, s * 0.6, COURT + 0.99, -0.52), box(0.05, 0.12, 0.05, GOLD, s * 1.0, COURT + 0.99, -0.52)]),
  // The gate tower: stage upon stage, the lantern and the needle of gold.
  box(0.86, 1.0, 0.86, SKY, 0, COURT, -0.7), ...pair((s) => [...column(s * 0.38, -0.24, 0.84, COURT + 0.06, CHALK, 0.05), ...column(s * 0.24, -0.24, 0.84, COURT + 0.06, CHALK, 0.05)]), box(0.92, 0.09, 0.96, CHALK, 0, COURT + 0.94, -0.69), gable(0.2, 0.2, 0.7, CHALK, 0, COURT + 1.02, -0.32, { ry: 90 }), gable(0.21, 0.13, 0.46, SKY, 0, COURT + 1.035, -0.32, { ry: 90 }), turned([[0.05, 0], [0.05, 0.03]], GOLD, 0, COURT + 1.09, -0.21, { rx: 90, sides: 10 }),
  ...archWindow(0, COURT, -0.265, 0.32, 0.6, '#3a4d63', CHALK), ...archWindow(0, COURT + 0.68, -0.265, 0.14, 0.22, GLOW, CHALK),
  box(0.58, 0.44, 0.58, CHALK, 0, COURT + 1.02, -0.78), box(0.36, 0.3, 0.6, SKY, 0, COURT + 1.08, -0.78), ...clock(0, COURT + 1.24, -0.47, 0.1), box(0.66, 0.06, 0.66, CHALK, 0, COURT + 1.44, -0.78),
  ...pair((s) => [turned([[0.03, 0], [0.05, 0.05], [0.01, 0.16]], GOLD, s * 0.28, COURT + 1.5, -0.5, { sides: 6 }), turned([[0.03, 0], [0.05, 0.05], [0.01, 0.16]], GOLD, s * 0.28, COURT + 1.5, -1.06, { sides: 6 })]),
  turned([[0.23, 0], [0.23, 0.26]], CHALK, 0, COURT + 1.5, -0.78, { sides: 8 }), ...[0, 45, 90, 135, 180, 225, 270, 315].map((d) => { const a = (d * Math.PI) / 180; return box(0.08, 0.18, 0.02, GLASS, Math.sin(a) * 0.215, COURT + 1.53, -0.78 + Math.cos(a) * 0.215, { ry: d }); }), turned([[0.27, 0], [0.26, 0.05], [0.18, 0.18], [0.09, 0.24]], GOLD, 0, COURT + 1.76, -0.78, { sides: 8 }),
  turned([[0.075, 0], [0.09, 0.08], [0.055, 0.12], [0.012, 0.86]], GOLD, 0, COURT + 1.98, -0.78, { sides: 8 }), turned([[0, 0], [0.035, 0.03], [0, 0.07]], GOLD, 0, COURT + 2.82, -0.78, { sides: 6 }), box(0.17, 0.07, 0.014, GOLD, 0.02, COURT + 2.89, -0.78), taper(0.04, 0.014, 0.02, 0.014, 0.1, GOLD, -0.03, COURT + 2.92, -0.78),
  // Snow-white statues along the walks and clipped firs.
  ...steps(0.6, -0.08, 2, CHALK_DARK), ...pair((s) => [box(0.72, 0.03, 0.9, LAWN, s * 0.94, COURT, 0.72), box(0.74, 0.06, 0.04, LEAF, s * 0.94, COURT, 0.26), box(0.74, 0.06, 0.04, LEAF, s * 0.94, COURT, 1.18), turned([[0.2, 0], [0.2, 0.05], [0.17, 0.05], [0.17, 0.02]], CHALK, s * 0.94, COURT + 0.02, 0.72, { sides: 14, open: true }), turned([[0.17, 0], [0.17, 0.03]], WATER, s * 0.94, COURT + 0.02, 0.72, { sides: 14 }), turned([[0.03, 0], [0.05, 0.03], [0.012, 0.06], [0.012, 0.22], [0.05, 0.27]], GOLD, s * 0.94, COURT + 0.04, 0.72, { sides: 7 }), cone(s * 0.68, 0.4, COURT + 0.02, 0.38), cone(s * 1.2, 0.4, COURT + 0.02, 0.38), cone(s * 1.2, 1.04, COURT + 0.02, 0.38)]),
  ...banner(-0.52, 1.08, 1.1, 0.2), ...banner(0.52, 1.08, 1.1, 0.2), ...statue(0, 1.12, CHALK),
];

const HALLS: Readonly<Record<string, readonly Part[]>> = { england: ENGLAND, turkiye: TURKIYE, france: FRANCE, germany: GERMANY, mongolia: MONGOLIA, china: CHINA, japan: JAPAN, russia: RUSSIA };

export const DISCOVERY_HALLS: readonly Recipe[] = [...Object.entries(HALLS).map(([nation, parts]): Recipe => ({ id: `hero_hall:${nation}@4`, parts })), { id: 'building:hero_hall@4', parts: ENGLAND }];
