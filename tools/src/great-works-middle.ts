/**
 * The Great Works of Türkiye, Mongolia and Russia (decision 0092), each drawn
 * from the outline of the place it is named after, whole and in its best days.
 * The houses of prayer are drawn as architecture only: no holy sign is
 * pictured, and their finials are plain gilt.
 */
import type { Part } from './asset-recipes.js';
import { GLASS, GLOW, GREY, GREY_DARK, MARBLE, MARBLE_DARK, TRIM, WATER, column } from './civic-parts.js';
import { CHALK, GRAVEL, LAWN, awning, balustrade, clock, cone, crate, flag, globe, group, lamp } from './discovery-parts.js';
import { COURT, FELT, GOLD, KHAN_BLUE, LACQUER, LOG, LOG_DARK, TILE_GREEN, TILE_GOLD, TURQUOISE, WHITEWASH, box, gable, ger, onion, pair, sweep, taper, tug, turned } from './hero-hall-recipes.js';
import {
  along, arched, around, bed, cap, carpet, crest, cypress, drape, faces, figure, fountain, grounds, halfDome, halfDrum, hip, pane, range, spout, stairs, tree, wall,
} from './great-work-parts.js';

const LEAD_BLUE = '#8c9eae';
const LEAD_PALE = '#9fb0bd';
const ASHLAR = '#e2dccd';
const ASHLAR_DARK = '#c4bba7';
const ROSE_WALL = '#d8957a';
const ROSE_DEEP = '#b9705a';
const TILE_BLUE = '#2f77ad';
const EARTH = '#cdb184';
const EARTH_DARK = '#a98d62';
const STEPPE = '#a5ab63';
const SILVER = '#f0f4f7';
const SILVER_DARK = '#c2ccd6';
const PINE_LOG = '#b88650';
const SCALE_GREEN = '#4f8d5f';
const SCALE_RED = '#b84a35';
const PALACE_YELLOW = '#f2cf68';
const TOWER_RED = '#b4533f';

/* ------------------------------------------------------------------ Türkiye */

/** A pencil minaret of an imperial mosque: a fluted shaft, its balconies on carved corbels, a tall lead cone. */
const minaret = (x: number, z: number, h: number, balconies: number, color: string = ASHLAR, r = 0.075): Part[] => {
  const shaft = h * 0.74;
  return [
    turned([[r * 1.75, 0], [r * 1.75, h * 0.1], [r * 1.1, h * 0.17]], color, x, COURT, z, { sides: 8 }), turned([[r, 0], [r * 0.88, shaft - h * 0.1]], color, x, COURT + h * 0.1, z, { sides: 9 }),
    ...Array.from({ length: balconies }, (_, i) => { const y = COURT + h * (0.74 - (balconies - 1 - i) * 0.165); return [turned([[r * 0.9, 0], [r * 1.65, 0.07], [r * 1.65, 0.12]], TRIM, x, y - 0.07, z, { sides: 9 }), turned([[r * 1.5, 0], [r * 1.5, 0.025]], ASHLAR_DARK, x, y + 0.05, z, { sides: 9 })]; }).flat(),
    turned([[r * 0.74, 0], [r * 0.72, h * 0.09]], color, x, COURT + shaft, z, { sides: 9 }), turned([[r * 0.98, 0], [r * 0.66, h * 0.09], [0.008, h * 0.2]], LEAD_BLUE, x, COURT + shaft + h * 0.09, z, { sides: 9 }), turned([[0.014, 0], [0.024, 0.03], [0.012, 0.05], [0.018, 0.075], [0.004, 0.16]], GOLD, x, COURT + shaft + h * 0.285, z, { sides: 6 }),
  ];
};
/** A small dome on its own ring, in few faces. */
const cupolaSmall = (x: number, z: number, r: number, y: number, ring: string = ASHLAR, k = 0.78): Part[] => [turned([[r * 1.08, 0], [r * 1.08, r * 0.3]], ring, x, y, z, { sides: 8 }), ...cap(x, z, r, y + r * 0.3, LEAD_BLUE, k, 0.08, 8)];

/** A gate between two pointed towers, the Tower of Justice, and court behind court down to the kiosk of blue tiles. */
const TOPKAPI: Part[] = [
  ...grounds('#d9cfb8', GREY_DARK), ...carpet(-0.62, 2.42, 0.4),
  // The outer wall and the Gate of Salutation.
  ...pair((s) => [
    ...wall(s * 0.5, 1.52, s * 2.3, 1.52, 0.56, 0.14, ASHLAR_DARK, { merlon: ASHLAR_DARK }), ...wall(s * 2.3, 1.52, s * 2.3, -2.3, 0.44, 0.12, ASHLAR_DARK, { merlon: ASHLAR_DARK }), ...wall(0, -2.32, s * 2.3, -2.32, 0.4, 0.12, ASHLAR_DARK, { merlon: ASHLAR_DARK }),
    turned([[0.27, 0], [0.24, 0.1], [0.23, 1.18]], ASHLAR, s * 0.46, COURT, 1.56, { sides: 8 }), turned([[0.23, 0], [0.29, 0.07], [0.29, 0.17]], TRIM, s * 0.46, COURT + 1.12, 1.56, { sides: 8 }), turned([[0.3, 0], [0.16, 0.34], [0.012, 0.76]], LEAD_BLUE, s * 0.46, COURT + 1.28, 1.56, { sides: 8 }), turned([[0.022, 0], [0.04, 0.04], [0.02, 0.07], [0.03, 0.1], [0.006, 0.24]], GOLD, s * 0.46, COURT + 2.01, 1.56, { sides: 6 }),
    ...[0.28, 0.76].map((y) => box(0.05, 0.16, 0.02, GLASS, s * 0.46, COURT + y, 1.775)), ...drape(s * 1.36, COURT + 0.12, 1.6, 0.18, 0.34),
  ]),
  box(0.66, 0.96, 0.36, ASHLAR, 0, COURT, 1.54), box(0.5, 0.82, 0.04, TILE_GREEN, 0, COURT + 0.04, 1.715), ...arched(0, COURT, 1.735, 0.34, 0.56, '#5a3a26', TRIM), box(0.36, 0.13, 0.03, GOLD, 0, COURT + 0.66, 1.735), box(0.3, 0.075, 0.04, '#234b3a', 0, COURT + 0.687, 1.735), ...crest(0, 1.54, 0.64, 0.36, COURT + 0.96, ASHLAR, 0.13),
  // The court of ceremonies: lawns, paths under cypresses, a fountain.
  ...pair((s) => [bed(s * 0.78, 0.42, 1.02, 1.8, LAWN, 0.03), ...[0.38, 0.98].flatMap((x, i) => [1.12, 0.48, -0.2].flatMap((z, k) => ((i + k) % 2 === 0 ? cypress(s * x, z, 0.92) : tree(s * x, z, 0.72))))]), ...fountain(-0.72, 0.16, 0.17, COURT + 0.02, 0.28, MARBLE), ...fountain(0.72, 0.16, 0.17, COURT + 0.02, 0.28, MARBLE),
  // The kitchens on the right: a row of domes and the tall smoking cones.
  box(0.7, 0.5, 2.3, ASHLAR, 1.82, COURT, 0.24), box(0.75, 0.045, 2.35, TRIM, 1.82, COURT + 0.47, 0.24), ...along(6, 2.2, (z, i) => [...cupolaSmall(1.62, 0.24 + z, 0.145, COURT + 0.5), box(0.2, 0.16, 0.2, ASHLAR, 2.0, COURT + 0.5, 0.24 + z), { ...turned([[0.13, 0], [0.075, 0.3], [0.06, 0.42]], LEAD_BLUE, 2.0, COURT + 0.66, 0.24 + z, { sides: 8 }), ...(i % 2 === 0 ? { smoke: true } : {}) }, turned([[0.075, 0], [0.075, 0.03], [0.01, 0.1]], TRIM, 2.0, COURT + 1.07, 0.24 + z, { sides: 8 })]),
  ...faces(1.82, 0.24, 0.7, 2.3, COURT, (len) => along(8, len, (x, i) => arched(x, 0.02, 0, 0.15, 0.34, i === 5 ? GLOW : '#6d5a47', TRIM)), [3]),
  // The council hall under three domes, and the Tower of Justice above it.
  box(1.3, 0.62, 0.62, ASHLAR, -1.5, COURT, -0.62), box(1.36, 0.05, 0.68, TRIM, -1.5, COURT + 0.58, -0.62), ...[-1.94, -1.5, -1.06].flatMap((x) => cupolaSmall(x, -0.62, 0.2, COURT + 0.62)), taper(1.42, 0.4, 1.34, 0.16, 0.12, LEAD_BLUE, -1.5, COURT + 0.5, -0.2), ...along(6, 1.36, (x) => [...column(-1.5 + x, -0.06, 0.46, COURT, MARBLE, 0.026)]), ...along(5, 1.2, (x) => arched(-1.5 + x, COURT + 0.06, -0.305, 0.13, 0.32, TILE_BLUE, GOLD)),
  box(0.42, 1.55, 0.42, ASHLAR, -1.72, COURT, -1.2), box(0.47, 0.05, 0.47, TRIM, -1.72, COURT + 1.5, -1.2), ...faces(-1.72, -1.2, 0.42, 0.42, COURT, () => [box(0.05, 0.15, 0.02, GLASS, 0, 0.98, 0), box(0.05, 0.15, 0.02, GLASS, 0, 1.25, 0)]), box(0.34, 0.4, 0.34, GLOW, -1.72, COURT + 1.55, -1.2), ...faces(-1.72, -1.2, 0.4, 0.4, COURT + 1.55, () => [-0.19, -0.065, 0.065, 0.19].flatMap((x) => column(x, -0.01, 0.38, 0, CHALK, 0.02))), box(0.5, 0.06, 0.5, TRIM, -1.72, COURT + 1.93, -1.2),
  taper(0.5, 0.5, 0.34, 0.34, 0.12, LEAD_BLUE, -1.72, COURT + 1.98, -1.2), turned([[0.2, 0], [0.13, 0.4], [0.012, 0.92]], LEAD_BLUE, -1.72, COURT + 2.08, -1.2, { sides: 8 }), turned([[0.022, 0], [0.04, 0.04], [0.02, 0.07], [0.03, 0.1], [0.006, 0.24]], GOLD, -1.72, COURT + 2.98, -1.2, { sides: 6 }),
  // The Gate of Felicity: a broad gilded eave on slender columns, a dome above.
  ...wall(-0.6, -0.86, -0.84, -0.86, 0.5, 0.1, ASHLAR), ...wall(0.52, -0.86, 1.46, -0.86, 0.5, 0.1, ASHLAR, { cope: TRIM }), box(0.94, 0.66, 0.2, ASHLAR, 0, COURT, -0.86), ...arched(0, COURT, -0.75, 0.28, 0.5, '#5a3a26', GOLD), ...pair((s) => [box(0.17, 0.42, 0.02, TILE_BLUE, s * 0.32, COURT + 0.12, -0.752), ...[-0.72, -0.42].map((z) => column(s * 0.54, z, 0.62, COURT, MARBLE, 0.028)).flat(), ...column(s * 0.2, -0.42, 0.62, COURT, MARBLE, 0.028)]),
  box(1.3, 0.07, 0.72, '#9a3d30', 0, COURT + 0.66, -0.64), box(1.42, 0.03, 0.84, GOLD, 0, COURT + 0.72, -0.64), taper(1.46, 0.88, 0.9, 0.36, 0.14, LEAD_BLUE, 0, COURT + 0.75, -0.64), turned([[0.2, 0], [0.2, 0.08]], TRIM, 0, COURT + 0.86, -0.64, { sides: 10 }), ...cap(0, -0.64, 0.19, COURT + 0.94, LEAD_BLUE, 0.85, 0.2, 10),
  // The third court: the audience hall under its wide eaves, the library, the private rooms and their many domes.
  bed(0, -1.6, 1.7, 1.2, LAWN, 0.02), box(0.86, 0.08, 0.6, MARBLE, 0, COURT, -1.5), box(0.6, 0.42, 0.36, WHITEWASH, 0, COURT + 0.08, -1.5), ...faces(0, -1.5, 0.6, 0.36, COURT + 0.08, (len) => along(Math.max(1, Math.round(len / 0.2)), len, (x) => arched(x, 0.05, 0, 0.1, 0.28, TILE_BLUE, GOLD))), ...along(4, 1.04, (x) => pair((t) => column(x, -1.5 + t * 0.27, 0.42, COURT + 0.08, MARBLE, 0.022))), box(1.02, 0.03, 0.76, GOLD, 0, COURT + 0.49, -1.5), hip(0, -1.5, 0.98, 0.72, 0.3, COURT + 0.52, LEAD_BLUE, 0.08),
  box(1.2, 0.56, 0.86, ASHLAR, -1.62, COURT, -1.86), ...[-2.0, -1.62, -1.24].flatMap((x, i) => [-1.66, -2.06].flatMap((z, k) => cupolaSmall(x, z, 0.13 + ((i + k) % 2) * 0.03, COURT + 0.56))), ...along(5, 1.1, (x, i) => pane(-1.62 + x, COURT + 0.28, -1.425, 0.07, 0.14, i === 2 ? GLOW : GLASS, TRIM)),
  // The kiosk of blue tiles on its terrace over the water, with the golden arbour.
  box(1.5, 0.2, 1.24, MARBLE, 1.44, COURT, -1.62), ...group(stairs(0, 0, 0.4, 0.2, 0.2, 3, MARBLE, 0), 0.69, COURT, -1.62, -90), box(0.46, 0.21, 0.36, TRIM, 1.0, COURT, -1.2), box(0.38, 0.216, 0.28, WATER, 1.0, COURT, -1.2),
  turned([[0.44, 0], [0.44, 0.46]], WHITEWASH, 1.58, COURT + 0.2, -1.72, { sides: 8 }), ...around(1.58, -1.72, 0.41, 8, (x, z, d) => group([box(0.2, 0.34, 0.02, TILE_BLUE, 0, 0.05, 0), ...arched(0, 0.08, 0.005, 0.12, 0.28, GLASS, GOLD)], x, COURT + 0.2, z, d)), ...around(1.58, -1.72, 0.54, 8, (x, z) => column(x, z, 0.46, COURT + 0.2, MARBLE, 0.02), 22.5), turned([[0.68, 0], [0.68, 0.03]], GOLD, 1.58, COURT + 0.66, -1.72, { sides: 8 }), turned([[0.68, 0], [0.32, 0.13], [0.3, 0.2]], LEAD_BLUE, 1.58, COURT + 0.69, -1.72, { sides: 8 }), ...cap(1.58, -1.72, 0.29, COURT + 0.88, LEAD_BLUE, 0.9, 0.22, 12),
  ...pair((s) => pair((t) => [box(0.018, 0.3, 0.018, GOLD, 1.02 + s * 0.12, COURT + 0.2, -1.94 + t * 0.12)])), ...cap(1.02, -1.94, 0.18, COURT + 0.5, GOLD, 0.7, 0.1, 8),
  // Outside the gate: planes, the fountain house, the side's flags.
  ...pair((s) => [...tree(s * 0.98, 2.02, 1.15), ...tree(s * 1.62, 2.1, 0.95), ...tree(s * 2.16, 1.98, 1.1), ...cypress(s * 0.62, 2.22, 0.7)]),
];

/** The cascade of domes, the court of arcades and the six minarets. */
const SULTAN_AHMED: Part[] = [
  ...grounds(ASHLAR, GREY_DARK), ...pair((s) => [bed(s * 2.02, -0.15, 0.7, 4.3, LAWN, 0.03)]), ...carpet(0.4, 2.42, 0.42),
  // The prayer hall: walls in rows of windows, galleries down its sides.
  box(2.8, 0.1, 2.56, ASHLAR_DARK, 0, COURT, -0.96), box(2.62, 0.86, 2.4, ASHLAR, 0, COURT + 0.08, -0.96), box(2.68, 0.05, 2.46, TRIM, 0, COURT + 0.91, -0.96), box(2.5, 0.05, 2.28, LEAD_PALE, 0, COURT + 0.94, -0.96),
  ...faces(0, -0.96, 2.62, 2.4, COURT + 0.08, (len, side) => [...(side === 0 ? [] : along(9, len * 0.94, (x, i) => arched(x, 0.05, 0, 0.13, 0.28, i === 2 ? GLOW : '#7a746a', TRIM))), ...along(11, len * 0.94, (x, i) => arched(x, 0.42, 0, 0.09, 0.17, i === 6 ? GLOW : GLASS)), ...along(11, len * 0.94, (x) => arched(x, 0.64, 0, 0.09, 0.15, GLASS)), ...along(4, len * 1.28, (x) => [box(0.09, 0.9, 0.07, ASHLAR, x, 0, 0.01), ...cupolaSmall(x, -0.02, 0.055, 0.9)])]),
  // The first step of the cascade: corner domes and the small half domes.
  ...pair((s) => pair((t) => cupolaSmall(s * 0.98, -0.96 + t * 0.88, 0.22, COURT + 0.98))),
  ...[0, 1, 2, 3].flatMap((i) => { const a = (i * Math.PI) / 2, sx = Math.round(Math.sin(a)), sz = Math.round(Math.cos(a)); return group([
    ...[-58, 0, 58].flatMap((deg) => { const b = (deg * Math.PI) / 180; return [...halfDrum(Math.sin(b) * 0.4, 0.98, 0.1 + Math.cos(b) * 0.4, 0.2, 0.14, ASHLAR, deg), ...halfDome(Math.sin(b) * 0.4, 1.12, 0.1 + Math.cos(b) * 0.4, 0.21, LEAD_BLUE, deg)]; }),
    ...halfDrum(0, 0.98, 0.06, 0.52, 0.34, ASHLAR), ...[-66, -44, -22, 0, 22, 44, 66].map((deg) => { const b = (deg * Math.PI) / 180; return box(0.07, 0.12, 0.02, GLASS, Math.sin(b) * 0.518, 1.16, 0.06 + Math.cos(b) * 0.518, { ry: deg }); }), ...halfDome(0, 1.32, 0.06, 0.55, LEAD_BLUE, 0, 0.74),
  ], sx * 0.6, COURT, -0.96 + sz * 0.6, i * 90); }),
  // The great dome on its drum between four turrets.
  box(1.3, 0.62, 1.3, ASHLAR, 0, COURT + 0.94, -0.96), box(1.34, 0.045, 1.34, TRIM, 0, COURT + 1.52, -0.96), ...pair((s) => pair((t) => [turned([[0.13, 0], [0.13, 0.8]], ASHLAR, s * 0.62, COURT + 0.95, -0.96 + t * 0.62, { sides: 8 }), turned([[0.15, 0], [0.15, 0.04]], TRIM, s * 0.62, COURT + 1.72, -0.96 + t * 0.62, { sides: 8 }), ...cap(s * 0.62, -0.96 + t * 0.62, 0.135, COURT + 1.76, LEAD_BLUE, 1, 0.12, 8)])),
  turned([[0.66, 0], [0.66, 0.2]], ASHLAR, 0, COURT + 1.56, -0.96, { sides: 20 }), ...around(0, -0.96, 0.664, 20, (x, z, d) => [box(0.09, 0.13, 0.02, GLASS, x, COURT + 1.6, z, { ry: d })]), turned([[0.7, 0], [0.7, 0.04]], TRIM, 0, COURT + 1.75, -0.96, { sides: 20 }), ...cap(0, -0.96, 0.67, COURT + 1.78, LEAD_BLUE, 0.82, 0.3, 20),
  // The court: arcades under a ring of small domes, the fountain in the middle.
  bed(0, 1.1, 2.3, 1.4, MARBLE, 0.02),
  ...pair((s) => [box(0.34, 0.5, 1.62, ASHLAR, s * 1.14, COURT, 1.1), ...along(6, 1.56, (z) => cupolaSmall(s * 1.14, 1.1 + z, 0.115, COURT + 0.5)), ...faces(s * 1.14, 1.1, 0.34, 1.62, COURT, (len, side) => along(7, len, (x) => ((side === 1) === (s === 1) ? [...pane(x, 0.08, 0, 0.09, 0.13, GLASS, TRIM), ...arched(x, 0.28, 0, 0.08, 0.13, GLASS)] : arched(x, 0.02, 0, 0.16, 0.38, '#8d8470', TRIM))), [1, 3])]),
  box(2.62, 0.5, 0.34, ASHLAR, 0, COURT, 1.76), ...along(9, 2.5, (x, i) => (i === 4 ? [] : cupolaSmall(x, 1.76, 0.115, COURT + 0.5))), ...along(11, 2.5, (x, i) => (Math.abs(i - 5) < 2 ? [] : [...pane(x, COURT + 0.08, 1.93, 0.1, 0.14, GLASS, TRIM), ...arched(x, COURT + 0.29, 1.93, 0.08, 0.14, GLASS)])), box(2.66, 0.04, 0.38, TRIM, 0, COURT + 0.48, 1.76), ...along(9, 2.3, (x, i) => (i === 4 ? [] : arched(x, COURT + 0.02, 0.255, 0.17, 0.42, '#8d8470', TRIM))), ...along(8, 2.0, (x) => cupolaSmall(x, 0.36, 0.115, COURT + 0.54)), box(2.3, 0.54, 0.2, ASHLAR, 0, COURT, 0.33),
  box(0.52, 0.82, 0.42, ASHLAR, 0, COURT, 1.78), box(0.56, 0.05, 0.46, TRIM, 0, COURT + 0.79, 1.78), ...cupolaSmall(0, 1.78, 0.17, COURT + 0.82), ...arched(0, COURT, 1.995, 0.26, 0.58, '#5a3a26', TRIM), box(0.22, 0.07, 0.03, GOLD, 0, COURT + 0.66, 1.995), ...stairs(0, 2.0, 0.6, COURT + 0.1, 0.2, 3, TRIM), ...arched(0, COURT, 0.44, 0.24, 0.5, '#5a3a26', GOLD),
  ...around(0, 1.08, 0.2, 6, (x, z) => column(x, z, 0.32, COURT + 0.04, CHALK, 0.018), 30), turned([[0.24, 0], [0.24, 0.05]], TRIM, 0, COURT, 1.08, { sides: 6 }), turned([[0.13, 0], [0.13, 0.22]], '#cfe0e6', 0, COURT + 0.05, 1.08, { sides: 6 }), turned([[0.26, 0], [0.26, 0.05]], TRIM, 0, COURT + 0.36, 1.08, { sides: 6 }), ...cap(0, 1.08, 0.22, COURT + 0.41, LEAD_BLUE, 0.8, 0.1, 6),
  // The six minarets.
  ...pair((s) => [...minaret(s * 1.44, -2.12, 3.5, 3), ...minaret(s * 1.44, 0.26, 3.5, 3), ...minaret(s * 1.44, 1.84, 2.85, 2)]),
  // The gardens along both sides, the side's flags at the gate.
  ...pair((s) => [...[-1.9, -0.9, 0.1, 1.1, 2.0].flatMap((z, i) => (i % 2 === 0 ? tree(s * 2.08, z, 1) : [...cypress(s * 1.92, z, 0.95), ...cypress(s * 2.22, z + 0.3, 0.8)])), ...fountain(s * 1.98, 1.55, 0.18, COURT + 0.02, 0.3, MARBLE), ...flag(s * 0.62, 2.18, COURT, 0.86, 0.32)]),
];

/** One vast shallow dome between two half domes, rose walls with heavy buttresses, four minarets of four kinds. */
const HAGIA_SOPHIA: Part[] = [
  ...grounds('#d6cdb9', GREY_DARK), ...carpet(1.36, 2.42, 0.44), ...pair((s) => [bed(s * 1.4, 1.98, 1.7, 0.72, LAWN, 0.03)]),
  // Aisles and galleries under lead, the walls in rows of windows.
  box(2.72, 0.98, 2.7, ROSE_WALL, 0, COURT, -0.62), ...[0.44, 0.95].map((y) => box(2.77, 0.045, 2.75, TRIM, 0, COURT + y, -0.62)), box(2.66, 0.06, 2.64, LEAD_BLUE, 0, COURT + 0.97, -0.62),
  ...faces(0, -0.62, 2.72, 2.7, COURT, (len, side) => (side === 0 ? [] : [...along(9, len * 0.96, (x, i) => arched(x, 0.1, 0, 0.12, 0.27, i === 6 ? GLOW : GLASS, '#e7b79f')), ...along(9, len * 0.96, (x, i) => arched(x, 0.56, 0, 0.13, 0.3, i === 2 ? GLOW : GLASS, '#e7b79f'))])),
  // The porch: two low halls across the front, its doors, small buttresses that lean on it.
  box(2.72, 0.7, 0.42, ROSE_WALL, 0, COURT, 0.94), taper(2.8, 0.5, 2.7, 0.2, 0.16, LEAD_BLUE, 0, COURT + 0.7, 0.92), box(2.5, 0.42, 0.26, ROSE_DEEP, 0, COURT, 1.24), taper(2.56, 0.34, 2.46, 0.14, 0.1, LEAD_BLUE, 0, COURT + 0.42, 1.23),
  ...along(9, 2.4, (x, i) => (i === 4 ? [] : arched(x, COURT, 1.375, 0.15, 0.32, '#5a3a26', TRIM))), box(0.42, 0.6, 0.36, ROSE_WALL, 0, COURT, 1.24), gable(0.42, 0.14, 0.5, LEAD_BLUE, 0, COURT + 0.59, 1.24, { ry: 90 }), ...arched(0, COURT, 1.425, 0.24, 0.46, '#5a3a26', GOLD), ...along(8, 2.4, (x) => arched(x, COURT + 0.44, 1.155, 0.12, 0.2, GLASS, '#e7b79f')),
  ...[-1.08, -0.42, 0.42, 1.08].flatMap((x) => [box(0.16, 0.78, 0.2, ROSE_DEEP, x, COURT, 1.32), taper(0.18, 0.24, 0.12, 0.04, 0.2, LEAD_BLUE, x, COURT + 0.78, 1.3), box(0.11, 0.1, 0.5, ROSE_DEEP, x, COURT + 0.98, 0.96, { rx: 24 })]),
  // Half domes to the front and the back, each with its two smaller ones.
  ...[0, 180].flatMap((ry) => group([
    ...pair((s) => [...halfDrum(s * 0.48, 1.0, 0.36, 0.34, 0.16, ROSE_WALL, s * 40), ...halfDome(s * 0.48, 1.16, 0.36, 0.36, LEAD_BLUE, s * 40, 0.7)]),
    ...halfDrum(0, 1.0, 0.14, 0.74, 0.34, ROSE_WALL), ...[-60, -36, -12, 12, 36, 60].map((deg) => { const b = (deg * Math.PI) / 180; return box(0.1, 0.15, 0.02, GLASS, Math.sin(b) * 0.742, 1.15, 0.14 + Math.cos(b) * 0.742, { ry: deg }); }), ...halfDome(0, 1.33, 0.12, 0.78, LEAD_BLUE, 0, 0.66),
  ], 0, COURT, -0.62, ry).map((p): Part => ({ ...p, p: [p.p![0], p.p![1], p.p![2] + (ry === 0 ? 0.52 : -0.52)] }))),
  // The square that carries the dome: great arches filled with windows left and right, four mighty buttresses.
  box(1.62, 0.72, 1.56, ROSE_WALL, 0, COURT + 0.98, -0.62), box(1.68, 0.06, 1.62, TRIM, 0, COURT + 1.66, -0.62),
  ...faces(0, -0.62, 1.62, 1.56, COURT + 0.98, () => [turned([[0.56, 0], [0.56, 0.03]], '#e7b79f', 0, 0.06, -0.01, { rx: 90, sides: 20 }), ...along(7, 0.94, (x, i) => (Math.abs(i - 3) === 3 ? [] : arched(x, 0.12, 0.02, 0.08, 0.17, GLASS))), ...along(5, 0.66, (x) => arched(x, 0.35, 0.02, 0.08, 0.15, GLASS))], [1, 3]),
  ...pair((s) => pair((t) => [box(0.62, 1.46, 0.36, ROSE_DEEP, s * 1.12, COURT, -0.62 + t * 0.66), taper(0.68, 0.42, 0.46, 0.2, 0.12, LEAD_BLUE, s * 1.08, COURT + 1.46, -0.62 + t * 0.66), box(0.34, 1.72, 0.34, ROSE_DEEP, s * 0.92, COURT, -0.62 + t * 0.66), taper(0.4, 0.4, 0.2, 0.2, 0.11, LEAD_BLUE, s * 0.92, COURT + 1.72, -0.62 + t * 0.66), ...[0.5, 1.12].map((y) => box(0.02, 0.15, 0.07, GLASS, s * 1.43, COURT + y, -0.62 + t * 0.66))])),
  // The dome: forty windows shown by a ring of them, ribs of lead, shallow and vast.
  turned([[0.82, 0], [0.8, 0.17]], ROSE_WALL, 0, COURT + 1.7, -0.62, { sides: 24 }), ...around(0, -0.62, 0.806, 24, (x, z, d) => [box(0.075, 0.12, 0.02, GLASS, x, COURT + 1.74, z, { ry: d })]), ...around(0, -0.62, 0.825, 24, (x, z, d) => [box(0.05, 0.19, 0.06, ROSE_DEEP, x, COURT + 1.7, z, { ry: d })], 7.5), turned([[0.86, 0], [0.86, 0.035]], TRIM, 0, COURT + 1.87, -0.62, { sides: 24 }),
  turned([[0.83, 0], [0.76, 0.16], [0.6, 0.31], [0.36, 0.43], [0, 0.49]], LEAD_BLUE, 0, COURT + 1.9, -0.62, { sides: 24 }), ...around(0, -0.62, 1, 12, (x, z, d) => [[0.795, 0.08, 66, 0.19], [0.68, 0.24, 42, 0.23], [0.48, 0.375, 26, 0.26]].map(([r, y, lean, len]) => box(0.022, 0.018, len!, LEAD_PALE, x * r!, COURT + 1.9 + y!, -0.62 + (z + 0.62) * r!, { ry: d, rx: lean! }))),
  turned([[0.03, 0], [0.06, 0.05], [0.03, 0.1], [0.045, 0.15], [0.022, 0.19], [0.006, 0.42]], GOLD, 0, COURT + 2.37, -0.62, { sides: 8 }),
  // Four minarets of three reigns: one slender in brick, the others white.
  ...minaret(1.72, 0.86, 2.7, 1, '#b3624c', 0.07), ...minaret(-1.72, 0.86, 2.75, 1, ASHLAR, 0.085), ...minaret(-1.72, -2.06, 2.85, 1, ASHLAR, 0.1), ...minaret(1.72, -2.06, 2.85, 1, ASHLAR, 0.1),
  // Around it: domed tombs, the fountain under its wide eaves, planes and cypresses.
  ...[[2.02, -0.3, 0.27], [2.05, -1.1, 0.23]].flatMap(([x, z, r]) => [turned([[r!, 0], [r!, 0.44]], ASHLAR, x!, COURT, z!, { sides: 8 }), turned([[r! * 1.1, 0], [r! * 1.1, 0.04]], TRIM, x!, COURT + 0.42, z!, { sides: 8 }), ...cap(x!, z!, r!, COURT + 0.46, LEAD_BLUE, 0.85, 0.12, 10), ...around(x!, z!, r! * 0.93, 8, (px, pz, d) => group(arched(0, 0.1, 0, 0.08, 0.22, TILE_BLUE, TRIM), px, COURT, pz, d))]),
  turned([[0.17, 0], [0.17, 0.32]], MARBLE, -1.42, COURT, 1.94, { sides: 8 }), ...around(-1.42, 1.94, 0.25, 8, (x, z) => column(x, z, 0.34, COURT, CHALK, 0.018)), turned([[0.42, 0], [0.42, 0.025]], GOLD, -1.42, COURT + 0.34, 1.94, { sides: 8 }), turned([[0.42, 0], [0.18, 0.13]], LEAD_BLUE, -1.42, COURT + 0.365, 1.94, { sides: 8 }), ...cap(-1.42, 1.94, 0.17, COURT + 0.48, LEAD_BLUE, 0.9, 0.14, 8),
  ...fountain(1.42, 1.94, 0.26, COURT + 0.02, 0.44, MARBLE), ...pair((s) => [...tree(s * 2.14, 2.12, 1.05), ...tree(s * 0.78, 2.14, 0.8), ...cypress(s * 2.2, 1.5, 0.9), ...flag(s * 0.42, 1.72, COURT, 0.9, 0.34)]), ...tree(-2.1, -0.2, 1.1), ...tree(-2.14, -1.0, 0.95), ...cypress(-2.1, 0.36, 0.9), ...cypress(2.18, 0.34, 0.85), ...tree(0.5, -2.24, 0.7), ...tree(-0.5, -2.24, 0.7),
];

/* ----------------------------------------------------------------- Mongolia */

/** A serpent of gilt round the tree's trunk, its head bent out over a bowl, the drink pouring. */
const serpent = (deg: number, drink: string, r = 0.13): Part[] => {
  const at = (d: number, rad: number, y: number): [number, number, number] => { const a = (d * Math.PI) / 180; return [Math.sin(a) * rad, y, Math.cos(a) * rad]; };
  const coil = Array.from({ length: 9 }, (_, i) => { const [x, y, z] = at(deg + 200 - i * 25, r, 0.4 + i * 0.085); return box(0.05, 0.05, 0.085, GOLD, x, y, z, { ry: deg + 200 - i * 25 + 90, rx: 40 }); });
  const [hx, hy, hz] = at(deg, 0.3, 1.16), [nx, ny, nz] = at(deg, 0.2, 1.12), [bx, , bz] = at(deg, 0.4, 0);
  return [...coil, box(0.045, 0.045, 0.2, GOLD, nx, ny, nz, { ry: deg, rx: -10 }), box(0.075, 0.06, 0.11, GOLD, hx, hy - 0.01, hz, { ry: deg, rx: 18 }), box(0.02, 0.92, 0.02, drink, bx, 0.18, bz), turned([[0.05, 0], [0.13, 0.07], [0.13, 0.09]], SILVER, bx, 0.12, bz, { sides: 10 }), turned([[0.11, 0], [0.11, 0.012]], drink, bx, 0.205, bz, { sides: 10 })];
};
/** The silver tree of the Khan's court: lions at its roots, serpents that pour four drinks, an angel with a trumpet on its crown. */
const silverTree = (x: number, z: number, s = 1): Part[] => group([
  turned([[0.74, 0], [0.74, 0.07], [0.66, 0.07]], MARBLE, 0, 0, 0, { sides: 20 }), turned([[0.66, 0], [0.62, 0.12]], MARBLE_DARK, 0, 0, 0, { sides: 20 }),
  turned([[0.2, 0], [0.12, 0.12], [0.085, 0.5], [0.075, 1.5], [0.05, 2.05]], SILVER, 0, 0.1, 0, { sides: 9 }), ...['#f4ecd2', '#8a2f52', '#e2a43a', '#e9e4da'].flatMap((d, i) => serpent(45 + i * 90, d)),
  ...around(0, 0, 0.46, 4, (px, pz, d) => group([box(0.12, 0.1, 0.2, SILVER, 0, 0.05, -0.02), box(0.12, 0.13, 0.1, SILVER_DARK, 0, 0.11, 0.09), box(0.07, 0.06, 0.05, SILVER, 0, 0.12, 0.15), box(0.03, 0.03, 0.1, '#f4f1e6', 0, 0.1, 0.2)], px, 0.08, pz, d)),
  // Boughs, silver leaves and fruit.
  ...[[1.5, 0.5, 7, 0.16, 0], [1.74, 0.38, 6, 0.16, 24], [1.96, 0.22, 5, 0.14, 10]].flatMap(([y, r, n, leaf, turn]) => around(0, 0, r!, n!, (px, pz, d, i) => [
    box(0.035, 0.035, r! * 1.02, SILVER_DARK, px / 2, y! - 0.03, pz / 2, { ry: d, rx: -22 }), turned([[0, 0], [leaf! * 0.8, leaf! * 0.4], [leaf!, leaf! * 0.85], [leaf! * 0.6, leaf! * 1.35], [0, leaf! * 1.6]], i % 2 ? SILVER : '#dde6ee', px, y! + 0.03, pz, { sides: 7 }), turned([[0, 0], [0.034, 0.03], [0, 0.065]], i % 3 === 0 ? '#c8374a' : GOLD, px * 1.12, y! - 0.03, pz * 1.12, { sides: 6 }),
  ], turn!)),
  turned([[0, 0], [0.16, 0.08], [0.18, 0.18], [0.1, 0.3], [0, 0.34]], SILVER, 0, 2.08, 0, { sides: 8 }),
  // The angel.
  ...figure(0, 2.38, 0, 0.5, GOLD), ...pair((e) => [taper(0.06, 0.03, 0.22, 0.02, 0.38, GOLD, e * 0.12, 2.6, -0.06, { rz: -e * 34 })]), turned([[0.014, 0], [0.016, 0.26], [0.06, 0.34]], GOLD, 0.03, 2.79, 0.07, { rx: 74, sides: 7 }),
], x, COURT, z, 0, s);
/** An upturned roof whose gable faces the camera. */
const facingRoof = (x: number, z: number, w: number, d: number, h: number, y: number, color: string, ridge: string): Part[] => [
  taper(w, d, w * 0.72, d * 0.94, h * 0.26, color, x, y, z), gable(d * 0.94, h * 0.76, w * 0.72, color, x, y + h * 0.25, z, { ry: 90 }), gable(d * 0.96, h * 0.6, w * 0.56, LACQUER, x, y + h * 0.26, z, { ry: 90 }), box(0.08, 0.06, d * 0.98, ridge, x, y + h * 0.97, z), ...pair((s) => [box(0.05, 0.05, d * 0.99, ridge, x + s * w * 0.48, y + 0.012, z), taper(0.07, 0.07, 0.03, 0.03, 0.14, ridge, x + s * w * 0.48, y + 0.02, z + d * 0.48, { rz: -s * 22 })]), taper(0.08, 0.08, 0.05, 0.12, 0.16, ridge, x, y + h, z + d * 0.45),
];

/** The palace of three naves, and in its court the silver tree. */
const KARAKORUM: Part[] = [
  ...grounds('#cbb58d', EARTH_DARK), bed(0, 0.75, 2.5, 2.3, '#d8ccb2', 0.02), ...carpet(1.5, 2.42, 0.46), ...carpet(-0.62, -0.1, 0.46),
  // Earthen walls and the front gate.
  ...pair((s) => [
    ...wall(s * 0.5, 2.12, s * 2.3, 2.12, 0.36, 0.17, EARTH, { merlon: EARTH }), ...wall(s * 2.3, 2.12, s * 2.3, -2.3, 0.36, 0.17, EARTH, { merlon: EARTH }), ...wall(0, -2.32, s * 2.3, -2.32, 0.36, 0.17, EARTH, { merlon: EARTH }),
    taper(0.42, 0.42, 0.34, 0.34, 0.56, EARTH, s * 2.24, COURT, 2.08), ...sweep(0.52, 0.52, 0.26, TILE_GREEN, GOLD, s * 2.24, COURT + 0.56, 2.08), taper(0.34, 0.4, 0.28, 0.34, 0.6, EARTH, s * 0.5, COURT, 2.12), ...drape(s * 0.5, COURT + 0.12, 2.34, 0.16, 0.32),
  ]),
  ...pair((s) => sweep(0.52, 0.52, 0.26, TILE_GREEN, GOLD, s * 0.5, COURT + 0.6, 2.12)), box(0.62, 0.06, 0.1, LACQUER, 0, COURT + 0.58, 2.12), box(0.62, 0.05, 0.12, GOLD, 0, COURT + 0.64, 2.12),
  // The palace: a high nave between two aisles, three doors to the south.
  box(3.1, 0.16, 1.66, MARBLE_DARK, 0, COURT, -1.36), box(3.0, 0.18, 1.56, MARBLE, 0, COURT, -1.36), ...stairs(0, -0.53, 0.8, COURT + 0.18, 0.24, 3, MARBLE), ...pair((s) => [...balustrade(s * 0.98, -0.58, 1.06, COURT + 0.18)]),
  box(1.02, 1.02, 1.3, LACQUER, 0, COURT + 0.18, -1.4), ...facingRoof(0, -1.38, 1.62, 1.64, 0.78, COURT + 1.18, TILE_GREEN, GOLD), ...along(4, 1.12, (x) => [turned([[0.05, 0], [0.05, 0.98]], '#c23f2f', x, COURT + 0.18, -0.68, { sides: 8 }), box(0.12, 0.06, 0.1, GOLD, x, COURT + 1.1, -0.68)]), box(1.14, 0.1, 0.06, KHAN_BLUE, 0, COURT + 1.06, -0.68), ...arched(0, COURT + 0.18, -0.745, 0.32, 0.62, '#4a2a1e', GOLD), ...pane(0.36, COURT + 0.46, -0.748, 0.13, 0.32, GLOW, GOLD), ...pane(-0.36, COURT + 0.46, -0.748, 0.13, 0.32, GLOW, GOLD), turned([[0.09, 0], [0.09, 0.03]], GOLD, 0, COURT + 1.52, -0.56, { rx: 90, sides: 12 }),
  ...pair((s) => [box(0.76, 0.66, 1.2, WHITEWASH, s * 0.98, COURT + 0.18, -1.42), box(0.78, 0.09, 1.22, KHAN_BLUE, s * 0.98, COURT + 0.74, -1.42), ...facingRoof(s * 1.02, -1.4, 1.06, 1.5, 0.52, COURT + 0.82, TILE_GREEN, GOLD), ...[-0.36, 0, 0.36].map((x) => turned([[0.04, 0], [0.04, 0.64]], '#c23f2f', s * 0.98 + x, COURT + 0.18, -0.76, { sides: 8 })), ...arched(s * 0.98 + 0.18, COURT + 0.18, -0.815, 0.18, 0.4, '#4a2a1e', GOLD), ...arched(s * 0.98 - 0.18, COURT + 0.18, -0.815, 0.18, 0.4, '#4a2a1e', GOLD), ...faces(s * 0.98, -1.42, 0.76, 1.2, COURT + 0.18, (len) => along(3, len, (x) => pane(x, 0.2, 0, 0.16, 0.26, GLOW, LACQUER)), [s === 1 ? 1 : 3])]),
  ...silverTree(0, 0.6, 1.0),
  // Tents of the court at both hands, the stone tortoise, the standards.
  ...pair((s) => [...ger(s * 1.78, 0.18, 0.36, FELT, s === 1 ? KHAN_BLUE : '#a33a2c'), ...ger(s * 1.72, 1.12, 0.4, FELT, s === 1 ? '#a33a2c' : KHAN_BLUE), ...group([box(0.17, 0.24, 0.03, '#a33a2c', 0, 0, 0), box(0.13, 0.2, 0.04, GOLD, 0, 0, 0)], s * 1.72 - s * 0.3, COURT, 1.36, -s * 48), ...tug(s * 1.06, -0.16, '#27272c', 1.35), ...tug(s * 1.24, 1.72, '#e9e2d2', 1.05)]),
  ...group([turned([[0.2, 0], [0.24, 0.07], [0.18, 0.17], [0, 0.23]], GREY, 0, 0.04, 0, { sides: 8 }), box(0.11, 0.1, 0.16, GREY_DARK, 0, 0.08, 0.26), ...pair((s) => pair((t) => [box(0.08, 0.07, 0.1, GREY_DARK, s * 0.19, 0, t * 0.14)])), box(0.16, 0.46, 0.05, '#c4bdae', 0, 0.22, -0.02), box(0.19, 0.08, 0.07, '#c4bdae', 0, 0.66, -0.02)], -0.86, COURT, 1.86, 20, 0.8),
];

/** A mare grazing in the park, white as the Khan's own herd. */
const mare = (x: number, z: number, ry: number, color = '#f4f0e6', s = 1): Part[] => group([box(0.09, 0.1, 0.24, color, 0, 0.12, 0), box(0.06, 0.16, 0.07, color, 0, 0.14, 0.14, { rx: 58 }), box(0.05, 0.055, 0.12, color, 0, 0.07, 0.27, { rx: 50 }), box(0.03, 0.14, 0.03, '#d9d0bd', 0, 0.06, -0.13, { rx: 14 }), ...pair((e) => pair((t) => [box(0.025, 0.13, 0.025, color, e * 0.03, 0, t * 0.09)]))], x, COURT, z, ry, s);
/** The palace of gilded cane: a round roof on lacquered pillars, held by cords of silk, that could be packed and carried. */
const canePalace = (x: number, z: number, s = 1): Part[] => group([
  turned([[0.7, 0], [0.7, 0.07]], TRIM, 0, 0, 0, { sides: 16 }), turned([[0.3, 0], [0.3, 0.44]], '#efe0b0', 0, 0.07, 0, { sides: 12 }),
  ...around(0, 0, 0.54, 10, (px, pz, d) => [turned([[0.03, 0], [0.026, 0.5]], GOLD, px, 0.07, pz, { sides: 6 }), box(0.05, 0.07, 0.13, '#d99a2b', px * 1.06, 0.52, pz * 1.06, { ry: d, rx: -14 }), box(0.012, 0.012, 0.64, '#c8453a', px * 1.42, 0.31, pz * 1.42, { ry: d, rx: 52 }), box(0.03, 0.06, 0.03, LOG_DARK, px * 1.8, 0, pz * 1.8)]),
  turned([[0.72, 0], [0.7, 0.05], [0.56, 0.24], [0.34, 0.4], [0.14, 0.5]], '#dcb04e', 0, 0.56, 0, { sides: 20 }), ...around(0, 0, 1, 20, (px, pz, d) => [box(0.018, 0.018, 0.3, '#b98a33', px * 0.625, 0.735, pz * 0.625, { ry: d, rx: 52 }), box(0.018, 0.018, 0.28, '#b98a33', px * 0.445, 0.9, pz * 0.445, { ry: d, rx: 36 })], 9), turned([[0.75, 0], [0.75, 0.04]], '#c8453a', 0, 0.54, 0, { sides: 20 }),
  turned([[0.15, 0], [0.15, 0.09], [0.2, 0.12], [0.05, 0.27], [0.012, 0.4]], '#c8453a', 0, 1.05, 0, { sides: 10 }), turned([[0.02, 0], [0.045, 0.04], [0.01, 0.16]], GOLD, 0, 1.42, 0, { sides: 6 }), ...arched(0, 0.07, 0.3, 0.2, 0.34, '#4a2a1e', '#c8453a'),
], x, COURT, z, 0, s);

/** Walls within walls: the gilded halls on their marble, and the Khan's palace of cane in its park. */
const SHANGDU: Part[] = [
  ...grounds(STEPPE, '#7d8148'), ...carpet(-0.5, 2.42, 0.4, COURT + 0.01), bed(0, 1.0, 0.72, 2.8, GRAVEL, 0.012),
  ...pair((s) => [
    // The outer wall of the city.
    ...wall(s * 0.42, 2.26, s * 2.32, 2.26, 0.3, 0.13, WHITEWASH, { merlon: WHITEWASH }), ...wall(s * 2.32, 2.26, s * 2.32, -2.32, 0.3, 0.13, WHITEWASH, { merlon: WHITEWASH }), ...wall(0, -2.34, s * 2.32, -2.34, 0.3, 0.13, WHITEWASH, { merlon: WHITEWASH }), taper(0.36, 0.36, 0.3, 0.3, 0.46, WHITEWASH, s * 2.28, COURT, 2.22), ...sweep(0.46, 0.46, 0.22, '#3c6fa4', GOLD, s * 2.28, COURT + 0.46, 2.22), taper(0.36, 0.36, 0.3, 0.3, 0.46, WHITEWASH, s * 2.28, COURT, -2.28), ...sweep(0.46, 0.46, 0.22, '#3c6fa4', GOLD, s * 2.28, COURT + 0.46, -2.28),
    // The palace wall within it.
    ...wall(s * 0.4, 0.16, s * 1.86, 0.16, 0.4, 0.14, LACQUER, { cope: TILE_GOLD }), ...wall(s * 1.86, 0.16, s * 1.86, -2.02, 0.4, 0.14, LACQUER, { cope: TILE_GOLD }), ...wall(0, -2.04, s * 1.86, -2.04, 0.4, 0.14, LACQUER, { cope: TILE_GOLD }), box(0.34, 0.6, 0.34, LACQUER, s * 1.84, COURT, 0.14), ...sweep(0.52, 0.52, 0.28, TILE_GOLD, '#c8453a', s * 1.84, COURT + 0.6, 0.14), box(0.24, 0.62, 0.3, LACQUER, s * 0.34, COURT, 0.16),
    // Halls at both hands.
    box(0.62, 0.09, 1.1, MARBLE, s * 1.38, COURT, -0.82), box(0.44, 0.36, 0.86, LACQUER, s * 1.4, COURT + 0.09, -0.82), ...along(4, 0.96, (z) => [box(0.05, 0.36, 0.05, GOLD, s * 1.12, COURT + 0.09, -0.82 + z)]), ...group(sweep(1.16, 0.74, 0.34, TILE_GOLD, '#c8453a', 0, 0, 0), s * 1.38, COURT + 0.44, -0.82, 90),
    taper(0.3, 0.3, 0.25, 0.25, 0.42, WHITEWASH, s * 0.5, COURT, 2.24),
  ]),
  box(1.06, 0.07, 0.28, '#c8453a', 0, COURT + 0.44, 2.24), ...sweep(1.4, 0.54, 0.28, '#3c6fa4', GOLD, 0, COURT + 0.5, 2.24), box(0.5, 0.12, 0.3, LACQUER, 0, COURT + 0.5, 0.16), ...sweep(1.18, 0.6, 0.32, TILE_GOLD, '#c8453a', 0, COURT + 0.62, 0.16),
  // The Pavilion of Great Peace: three storeys, gilt, on a double terrace.
  box(2.0, 0.12, 1.4, WHITEWASH, 0, COURT, -1.16), box(1.76, 0.24, 1.18, MARBLE, 0, COURT, -1.18), ...stairs(0, -0.6, 0.56, COURT + 0.24, 0.34, 4, WHITEWASH), ...pair((s) => balustrade(s * 0.6, -0.62, 0.54, COURT + 0.24)),
  ...[[1.4, 0.84, 0.24, 0.42], [1.06, 0.62, 0.86, 0.36], [0.72, 0.44, 1.4, 0.32]].flatMap(([w, d, y, h], i): Part[] => [box(w!, h!, d!, i === 1 ? '#e8c566' : '#d9a83a', 0, COURT + y!, -1.2), ...along(5 - i, w! + 0.12, (x) => pair((t) => [box(0.055, h!, 0.055, '#c8453a', x, COURT + y!, -1.2 + t * (d! / 2 + 0.05))])), ...along(4 - i, w! * 0.8, (x) => pane(x, COURT + y! + 0.06, -1.2 + d! / 2, 0.12, h! * 0.6, i === 0 && Math.abs(x) < 0.3 ? '#4a2a1e' : GLOW, '#c8453a')), ...sweep(w! + 0.62, d! + 0.56, i === 2 ? 0.44 : 0.26, TILE_GOLD, '#c8453a', 0, COURT + y! + h! - 0.01, -1.2)]), turned([[0.03, 0], [0.06, 0.05], [0.012, 0.2]], GOLD, 0, COURT + 2.12, -1.2, { sides: 6 }),
  // The park: the cane palace, the stream, white mares, trees; and a pavilion by its pond.
  ...canePalace(-1.32, 1.2, 0.82), bed(0.78, 0.62, 0.14, 0.7, WATER, 0.02), bed(1.34, 0.98, 1.24, 0.16, WATER, 0.02), bed(1.96, 1.36, 0.16, 0.9, WATER, 0.02), turned([[0.42, 0], [0.42, 0.016]], WATER, 1.42, COURT, 1.52, { sides: 14 }), box(0.18, 0.07, 0.26, '#c8453a', 1.18, COURT, 0.98),
  box(0.44, 0.06, 0.44, MARBLE, 1.42, COURT, 1.52), ...pair((s) => pair((t) => [box(0.035, 0.34, 0.035, '#c8453a', 1.42 + s * 0.16, COURT + 0.06, 1.52 + t * 0.16)])), ...sweep(0.62, 0.62, 0.3, '#3c6fa4', GOLD, 1.42, COURT + 0.4, 1.52),
  ...mare(-0.6, 0.62, 70), ...mare(-0.62, 1.78, 130), ...mare(-2.02, 0.62, 200, '#f4f0e6'), ...mare(0.92, 1.36, -40), ...mare(2.08, 0.6, 20, '#ece3d0', 0.8), ...[[-2.12, 1.96, 0.8], [-1.96, -1.4, 0.7], [2.08, -0.9, 0.7], [0.72, 1.92, 0.62], [2.12, 1.98, 0.7], [-2.1, 0.28, 0.62], [0.95, -1.76, 0.6], [-0.95, -1.76, 0.6]].flatMap(([x, z, s]) => tree(x!, z!, s, '#6f9a48')),
];

/** An ox in the yoke. */
const ox = (x: number, z: number, i: number): Part[] => { const c = ['#8a6a4a', '#6d4f38', '#a08460', '#4d3d31'][i % 4]!; return group([
  box(0.17, 0.16, 0.36, c, 0, 0.13, 0), box(0.12, 0.13, 0.16, c, 0, 0.2, 0.22), box(0.08, 0.08, 0.06, '#d9c9ac', 0, 0.19, 0.3), ...pair((s) => [taper(0.03, 0.03, 0.01, 0.01, 0.13, '#efe7d2', s * 0.08, 0.3, 0.21, { rz: -s * 48 }), box(0.045, 0.14, 0.05, c, s * 0.055, 0, 0.12), box(0.045, 0.14, 0.05, c, s * 0.055, 0, -0.13)]), box(0.015, 0.15, 0.015, c, 0, 0.1, -0.19),
], x, COURT, z); };
/** A spoked wheel as tall as a man, standing along z. */
const wheel = (x: number, z: number, r: number): Part[] => [turned([[r, -0.045], [r, 0.045], [r * 0.82, 0.045], [r * 0.82, -0.045], [r, -0.045]], LOG_DARK, x, COURT + r, z, { rz: 90, sides: 16, open: true }), turned([[0.075, -0.075], [0.075, 0.075]], GOLD, x, COURT + r, z, { rz: 90, sides: 8 }), ...[0, 45, 90, 135].map((d) => box(0.045, r * 1.74, 0.05, LOG, x, COURT + r - Math.cos((d * Math.PI) / 180) * r * 0.87, z - Math.sin((d * Math.PI) / 180) * r * 0.87, { rx: d }))];

/** The Khan's great white tent on its wagon, twenty-two oxen before it, the camp around. */
const WAGON_PALACE: Part[] = [
  ...grounds(STEPPE, '#7d8148'), ...carpet(0.36, 2.42, 0.36, COURT + 0.004), ...[0.62, -0.62].map((x) => bed(x, 1.2, 0.09, 2.3, '#8f8a52', 0.01)),
  // The wagon.
  ...pair((s) => [...wheel(s * 1.46, 0.02, 0.4), ...wheel(s * 1.46, -0.86, 0.4), ...wheel(s * 1.46, -1.74, 0.4), box(0.1, 0.12, 2.7, LOG_DARK, s * 1.22, COURT + 0.44, -0.86)]), ...[0.02, -0.86, -1.74].map((z) => box(3.0, 0.1, 0.1, LOG_DARK, 0, COURT + 0.35, z)),
  box(2.7, 0.09, 2.6, LOG, 0, COURT + 0.55, -0.86), ...along(12, 2.56, (z) => [box(2.72, 0.02, 0.02, LOG_DARK, 0, COURT + 0.63, -0.86 + z)]), box(2.76, 0.05, 2.66, GOLD, 0, COURT + 0.56, -0.86), ...pair((s) => [box(0.05, 0.16, 2.56, '#a33a2c', s * 1.33, COURT + 0.63, -0.86), ...along(9, 2.5, (z) => [box(0.07, 0.2, 0.05, GOLD, s * 1.33, COURT + 0.63, -0.86 + z)]), box(0.88, 0.16, 0.05, '#a33a2c', s * 0.88, COURT + 0.63, 0.42), ...along(4, 0.8, (x) => [box(0.05, 0.2, 0.07, GOLD, s * 0.88 + x, COURT + 0.63, 0.42)])]),
  ...stairs(0, 0.44, 0.52, COURT + 0.62, 0.36, 5, LOG), ...drape(-0.9, COURT + 0.2, 0.48, 0.34, 0.32), ...drape(0.9, COURT + 0.2, 0.48, 0.34, 0.32),
  // The tent: white felt sewn with gold and blue, its crown open to the sky.
  ...ger(0, -0.86, 1.1, '#f6f1e4', KHAN_BLUE, COURT + 0.64), turned([[1.135, 0], [1.135, 0.1]], GOLD, 0, COURT + 0.98, -0.86, { sides: 14 }), ...around(0, -0.86, 1.118, 14, (x, z, d, i) => (i === 0 ? [] : [box(0.17, 0.17, 0.02, i % 2 ? '#a33a2c' : KHAN_BLUE, x, COURT + 0.74, z, { ry: d }), box(0.09, 0.09, 0.03, GOLD, x, COURT + 0.78, z, { ry: d })])),
  ...around(0, -0.86, 0.8, 14, (x, z, d) => [box(0.05, 0.025, 0.62, GOLD, x, COURT + 1.58, z, { ry: d, rx: 30 })], 12.857), turned([[0.3, 0], [0.34, 0.06], [0.3, 0.1]], GOLD, 0, COURT + 1.96, -0.86, { sides: 14 }), { ...turned([[0.2, 0], [0.2, 0.08]], '#4a3a2c', 0, COURT + 2.02, -0.86, { sides: 10 }), smoke: true },
  box(0.5, 0.66, 0.1, '#a33a2c', 0, COURT + 0.64, 0.25), box(0.38, 0.58, 0.12, GOLD, 0, COURT + 0.64, 0.25), box(0.32, 0.54, 0.14, KHAN_BLUE, 0, COURT + 0.64, 0.25), box(0.02, 0.54, 0.15, GOLD, 0, COURT + 0.64, 0.25), taper(0.6, 0.34, 0.5, 0.2, 0.1, '#f6f1e4', 0, COURT + 1.3, 0.32), ...pair((s) => tug(s * 1.12, 0.26, '#e9e2d2', 1.9)),
  // The driver at the door, and the oxen: eleven abreast, twice.
  ...figure(0.38, COURT + 0.64, 0.4, 0.26, '#3f5f9e'), ...pair((s) => [box(0.06, 0.06, 1.3, LOG_DARK, s * 0.66, COURT + 0.3, 0.98)]),
  ...[1.28, 1.94].flatMap((z, row) => [box(4.3, 0.05, 0.05, LOG_DARK, 0, COURT + 0.34, z + 0.13), ...along(11, 4.36, (x, i) => ox(x, z, i * 3 + row))]),
  // The camp.
  ...pair((s) => [...ger(s * 2.06, -2.02, 0.3, FELT, s === 1 ? '#a33a2c' : KHAN_BLUE), ...ger(s * 2.08, -1.22, 0.28, FELT, s === 1 ? KHAN_BLUE : '#a33a2c'), ...ger(s * 2.06, -0.44, 0.3, '#ddd2b8', '#7d5a3a'), box(0.03, 0.3, 0.03, LOG_DARK, s * 1.92, COURT, 0.14), box(0.03, 0.3, 0.03, LOG_DARK, s * 1.92, COURT, 0.62), box(0.025, 0.025, 0.5, LOG, s * 1.92, COURT + 0.27, 0.38)]), ...mare(2.14, 0.32, -80, '#8a5f3e'), ...mare(-2.14, 0.36, 80, '#3f3530'),
];

/* ------------------------------------------------------------------- Russia */

/** A birch: white bark and light leaves. */
const birch = (x: number, z: number, s = 1): Part[] => [box(0.035 * s, 0.4 * s, 0.035 * s, '#f0ede4', x, COURT, z), box(0.038 * s, 0.03 * s, 0.038 * s, '#3b3836', x, COURT + 0.12 * s, z), turned([[0.05 * s, 0], [0.13 * s, 0.1 * s], [0.12 * s, 0.26 * s], [0, 0.48 * s]], '#9cb85a', x, COURT + 0.24 * s, z, { sides: 7 })];
/** The keel-shaped barrel of a tsar's palace, `d` deep toward the camera: scales on its back, a carved face. */
const barrel = (x: number, y: number, z: number, w: number, h: number, d: number, color: string, face: string = PINE_LOG): Part[] => {
  const half = [[0.86, 0], [1, 0.16], [0.97, 0.34], [0.78, 0.54], [0.44, 0.74], [0.14, 0.9], [0, 1.08]].map(([px, py]) => [px! * w / 2, py! * h] as const);
  const line = [...half.slice(0, -1), half.at(-1)!, ...[...half.slice(0, -1)].reverse().map(([px, py]) => [-px, py] as const)];
  const at = (k: number, pz: number): (readonly [number, number, number])[] => line.map(([px, py]) => [px * k, py * k, pz] as const);
  return [{ loft: [at(1, -d / 2), at(1, d / 2)], color, p: [x, y, z] }, { loft: [at(0.99, d / 2 - 0.01)], cap: true, color: GOLD, p: [x, y, z] }, { loft: [at(0.84, d / 2 + 0.006)], cap: true, color: face, p: [x, y, z] }, { loft: [[...at(0.99, -d / 2 + 0.01)].reverse()], cap: true, color: face, p: [x, y, z] }, turned([[0, 0], [0.026, 0.024], [0.006, 0.12]], GOLD, x, y + h * 1.05, z + d / 2 - 0.03, { sides: 5 })];
};
/** A log tower of the palace: laid logs, bright window frames on every side. */
const logs = (x: number, z: number, w: number, h: number, d: number, base = COURT, frame: string = '#e8dcc0', n = 2, lit = false): Part[] => {
  const courses = Math.max(2, Math.round(h / 0.16));
  return [box(w, h, d, PINE_LOG, x, base, z), ...Array.from({ length: courses }, (_, i) => box(w + (i % 2 ? 0.03 : 0.09), 0.045, d + (i % 2 ? 0.09 : 0.03), i % 2 ? '#a5743f' : '#8d6034', x, base + 0.02 + (i * (h - 0.05)) / courses, z)), box(w + 0.1, 0.045, d + 0.1, '#e8dcc0', x, base + h - 0.03, z),
    ...faces(x, z, w, d, base, (len, side) => along(Math.max(1, Math.min(n, Math.round(len / 0.24))), len * 0.94, (px, i) => [box(0.13, 0.2, 0.05, frame, px, h - 0.3, 0), box(0.075, 0.13, 0.062, lit && side === 0 && i === 0 ? GLOW : GLASS, px, h - 0.265, 0), gable(0.05, 0.06, 0.16, SCALE_RED, px, h - 0.1, 0, { ry: 90 })]))];
};
/** A tent of eight sides in scales, a little gilt dome on its point. */
const tent = (x: number, z: number, r: number, y: number, h: number, color: string): Part[] => [turned([[r * 1.14, 0], [r * 0.94, h * 0.1], [r * 0.12, h]], color, x, y, z, { sides: 8 }), turned([[r * 1.0, 0], [r * 1.0, 0.03]], GOLD, x, y + h * 0.06, z, { sides: 8 }), ...onion(x, z, 0.075, y + h * 0.95, GOLD, WHITEWASH, 0.07)];

/** The tsar's timber palace: every tower with a roof of its own. */
const KOLOMENSKOYE: Part[] = [
  ...grounds('#c9b88f', GREY_DARK), bed(0, 0, 4.66, 4.66, '#8fae5e', 0.012), bed(0, 1.7, 0.9, 1.5, '#d9c69c', 0.02), bed(0, -0.4, 3.9, 3.0, '#d9c69c', 0.016), ...carpet(0.98, 2.42, 0.42, COURT + 0.018),
  // The tsar's rooms in the middle under the great square dome.
  ...logs(0, -0.9, 1.2, 1.12, 1.1, COURT, '#e8dcc0', 3, true), turned([[0.92, 0], [1.02, 0.14], [0.94, 0.34], [0.52, 0.62], [0.2, 0.8], [0.13, 0.96]], SCALE_GREEN, 0, COURT + 1.12, -0.9, { sides: 4 }), ...[0.16, 0.36].map((y, i) => turned([[i ? 0.955 : 1.03, 0], [i ? 0.955 : 1.03, 0.03]], GOLD, 0, COURT + 1.12 + y, -0.9, { sides: 4 })), ...onion(0, -0.9, 0.15, COURT + 2.02, GOLD, '#e8dcc0', 0.16),
  ...group(barrel(0, 0, 0, 0.5, 0.42, 0.36, SCALE_RED), 0, COURT + 1.1, -0.36),
  // The queen's rooms, right: two barrels crossed over a tall house.
  ...logs(1.38, -0.62, 0.84, 0.98, 0.84, COURT, '#c9dbe6', 2), ...barrel(1.38, COURT + 0.98, -0.62, 0.86, 0.7, 0.98, '#3f7fae'), ...group(barrel(0, 0, 0, 0.8, 0.62, 0.98, '#3f7fae'), 1.38, COURT + 0.98, -0.62, 90), ...onion(1.38, -0.62, 0.1, COURT + 1.62, GOLD, '#e8dcc0', 0.14),
  ...logs(1.5, -1.76, 0.8, 0.86, 0.8, COURT, '#e8dcc0', 2), ...tent(1.5, -1.76, 0.5, COURT + 0.86, 1.0, SCALE_RED),
  // The prince's rooms, left: a high tent and a stepped roof.
  ...logs(-1.4, -0.7, 0.8, 1.26, 0.8, COURT, '#e0b7a4', 2, true), ...logs(-1.4, -0.7, 0.58, 0.32, 0.58, COURT + 1.28, '#e0b7a4', 1), taper(0.98, 0.98, 0.6, 0.6, 0.12, SCALE_GREEN, -1.4, COURT + 1.24, -0.7), ...tent(-1.4, -0.7, 0.38, COURT + 1.6, 1.0, SCALE_GREEN),
  ...logs(-1.5, -1.8, 0.84, 0.76, 0.74, COURT, '#e8dcc0', 2), ...[0, 1, 2].map((i) => taper(1.0 - i * 0.26, 0.9 - i * 0.25, 0.74 - i * 0.26, 0.64 - i * 0.25, 0.17, i % 2 ? GOLD : SCALE_RED, -1.5, COURT + 0.76 + i * 0.17, -1.8)), ...onion(-1.5, -1.8, 0.11, COURT + 1.24, TURQUOISE, '#e8dcc0', 0.12),
  // Galleries on posts that join them all.
  ...logs(0, -1.98, 2.2, 0.56, 0.46, COURT, '#e8dcc0', 5), hip(0, -1.98, 2.2, 0.46, 0.26, COURT + 0.56, SCALE_GREEN), ...pair((s) => [box(0.36, 0.09, 0.42, '#a5743f', s * 0.78, COURT + 0.5, -0.72), box(0.36, 0.26, 0.42, PINE_LOG, s * 0.78, COURT + 0.58, -0.72), ...arched(s * 0.78, COURT, -0.505, 0.22, 0.4, '#5a3a26', '#e8dcc0'), ...pane(s * 0.78, COURT + 0.64, -0.505, 0.1, 0.13, GLASS, '#e8dcc0'), gable(0.44, 0.2, 0.54, SCALE_RED, s * 0.78, COURT + 0.83, -0.72)]),
  // The red porch: a covered stair under two barrels.
  ...stairs(0, 0.16, 0.5, COURT + 0.5, 0.62, 6, '#c39a63'), box(0.62, 0.5, 0.56, PINE_LOG, 0, COURT, -0.1), ...pair((s) => [...[0.28, 0.74].map((z) => turned([[0.045, 0], [0.028, 0.08], [0.05, 0.2], [0.028, 0.32], [0.045, z < 0.5 ? 0.92 : 0.7]], '#e8dcc0', s * 0.32, COURT, z, { sides: 8 })), turned([[0.045, 0], [0.028, 0.08], [0.045, 0.46]], '#e8dcc0', s * 0.28, COURT + 0.5, 0.14, { sides: 8 }), box(0.04, 0.05, 0.72, SCALE_RED, s * 0.32, COURT + 0.46, 0.5, { rx: 36 })]), ...barrel(0, COURT + 0.94, 0.06, 0.72, 0.52, 0.5, SCALE_GREEN), ...barrel(0, COURT + 0.7, 0.66, 0.74, 0.5, 0.42, SCALE_RED), ...arched(0, COURT + 0.5, 0.188, 0.24, 0.36, '#5a3a26', GOLD),
  // The fence with its gate, apple trees, birches, and a sleigh put by for winter.
  ...pair((s) => [...wall(s * 0.6, 1.72, s * 2.24, 1.72, 0.24, 0.06, '#a5743f'), ...along(9, 1.62, (x) => [taper(0.07, 0.07, 0.02, 0.02, 0.34, PINE_LOG, s * 1.42 + x, COURT, 1.72)]), ...logs(s * 0.46, 1.72, 0.26, 0.6, 0.26, COURT, '#e8dcc0', 1), ...tent(s * 0.46, 1.72, 0.18, COURT + 0.6, 0.42, SCALE_GREEN), ...[[1.0, 0.34], [1.56, 0.62], [2.08, 0.26], [1.12, 1.14], [1.72, 1.24]].flatMap(([x, z], i) => [...tree(s * x!, z!, 0.72, '#6f9a48'), ...[[0.09, 0.27, 0.08], [-0.08, 0.32, 0.1], [0.02, 0.22, 0.12]].map(([dx, dy, dz]) => turned([[0, 0], [0.02, 0.02], [0, 0.04]], i % 2 ? '#d8432f' : '#e3b23f', s * x! + dx!, COURT + dy!, z! + dz!, { sides: 5 }))]), ...birch(s * 2.22, -1.2, 1.1), ...birch(s * 2.24, 2.12, 1), ...birch(s * 1.2, 2.2, 0.9), ...flag(s * 0.92, 2.1, COURT, 0.8, 0.32)]),
];

/** A stair of water: broad steps, each spilling on the next, gilded figures up both edges. */
const waterStair = (x: number, z0: number, z1: number, w: number, y1: number, n: number): Part[] => Array.from({ length: n }, (_, i): Part[] => {
  const d = (z1 - z0) / n, z = z0 + (i + 0.5) * d, y = (y1 * (n - i)) / n;
  return [box(w + 0.16, y - 0.02, d + 0.002, '#dcd3bd', x, COURT, z), box(w, y + 0.002, d + 0.002, i % 2 ? '#7fc0dc' : '#8ecbe4', x, COURT, z), box(w, y * 0.98, 0.02, '#eef8fc', x, COURT, z + d / 2 + 0.004), ...pair((s) => [box(0.11, y + 0.05, d * 0.7, CHALK, x + s * (w / 2 + 0.08), COURT, z), ...(i % 2 === 0 ? figure(x + s * (w / 2 + 0.08), COURT + y + 0.05, z, 0.24) : [...spout(x + s * (w / 2 + 0.08), COURT + y + 0.05, z, 0.26)])])];
}).flat();

/** A stair of water with its golden figures before a long yellow palace, and the great jet over the pool. */
const PETERHOF: Part[] = [
  ...grounds('#e0d4b8', GREY_DARK), ...pair((s) => [bed(s * 1.5, 0.86, 1.6, 2.9, LAWN, 0.03)]),
  // The terrace and the palace on it.
  box(4.72, 0.72, 1.36, '#dcd3bd', 0, COURT, -1.7), box(4.76, 0.05, 1.4, CHALK, 0, COURT + 0.7, -1.7), ...pair((s) => [...balustrade(s * 1.86, -1.05, 0.94, COURT + 0.74)]), ...along(13, 4.5, (x) => (Math.abs(x) < 1.35 ? [] : arched(x, COURT + 0.1, -1.018, 0.2, 0.44, '#b8ad93', CHALK))),
  ...range(0, -2.0, 1.7, 0.74, 0.62, PALACE_YELLOW, SILVER_DARK, { base: COURT + 0.75, floors: 2, frame: CHALK, trim: CHALK, step: 0.17, pitch: 0.32, sides: [0, 2] }), ...along(6, 1.72, (x) => [box(0.05, 0.72, 0.03, CHALK, x, COURT + 0.75, -1.685)]), box(0.56, 0.8, 0.1, PALACE_YELLOW, 0, COURT + 0.75, -1.68), ...[-0.24, -0.08, 0.08, 0.24].flatMap((x) => column(x, -1.6, 0.7, COURT + 0.75, CHALK, 0.026)), gable(0.12, 0.18, 0.64, CHALK, 0, COURT + 1.52, -1.64, { ry: 90 }), gable(0.13, 0.11, 0.4, GOLD, 0, COURT + 1.545, -1.64, { ry: 90 }), ...[-0.16, 0, 0.16].flatMap((x) => arched(x, COURT + 0.84, -1.625, 0.09, 0.3, x === 0 ? GLOW : GLASS, CHALK)), ...flag(0, -2.0, COURT + 1.75, 0.6, 0.36),
  ...pair((s) => [
    ...range(s * 1.32, -2.04, 0.96, 0.42, 0.44, PALACE_YELLOW, SILVER_DARK, { base: COURT + 0.75, frame: CHALK, trim: CHALK, step: 0.16, pitch: 0.16, sides: [0, 2] }), ...along(6, 0.94, (x) => [box(0.035, 0.4, 0.02, CHALK, s * 1.32 + x, COURT + 0.75, -1.815)]),
    box(0.62, 0.7, 0.7, PALACE_YELLOW, s * 2.02, COURT + 0.75, -1.98), box(0.68, 0.045, 0.76, CHALK, s * 2.02, COURT + 1.41, -1.98), ...faces(s * 2.02, -1.98, 0.62, 0.7, COURT + 0.75, (len) => [...along(3, len * 0.92, (x) => [...arched(x, 0.06, 0, 0.09, 0.26, GLASS, CHALK), ...pane(x, 0.42, 0, 0.08, 0.15, GLASS, CHALK)]), ...pair((e) => [box(0.05, 0.68, 0.03, CHALK, e * (len / 2 - 0.03), 0, 0.005)])]),
    turned([[0.28, 0], [0.26, 0.2]], CHALK, s * 2.02, COURT + 1.45, -1.98, { sides: 10 }), ...around(s * 2.02, -1.98, 0.262, 8, (x, z, d) => [box(0.06, 0.13, 0.02, GLASS, x, COURT + 1.49, z, { ry: d })]),
  ]),
  // The chapel's five gilt domes on the right; the gilt dome of the arms, with its vane, on the left.
  ...onion(2.02, -1.98, 0.21, COURT + 1.62, GOLD, CHALK, 0.1), ...pair((s) => pair((t) => onion(2.02 + s * 0.24, -1.98 + t * 0.27, 0.08, COURT + 1.42, GOLD, CHALK, 0.14))),
  turned([[0.3, 0], [0.32, 0.08], [0.24, 0.26], [0.12, 0.36], [0.09, 0.44]], GOLD, -2.02, COURT + 1.65, -1.98, { sides: 10 }), turned([[0, 0], [0.05, 0.045], [0, 0.09]], GOLD, -2.02, COURT + 2.08, -1.98, { sides: 7 }), box(0.2, 0.12, 0.02, GOLD, -2.02, COURT + 2.18, -1.98), box(0.02, 0.16, 0.02, GOLD, -2.02, COURT + 2.12, -1.98),
  // The cascade: two stairs of water with the grotto between them.
  ...pair((s) => waterStair(s * 0.98, -1.02, 0.42, 0.46, 0.72, 7)), box(1.34, 0.72, 0.6, '#d3c8ac', 0, COURT, -0.78), box(1.4, 0.05, 0.66, CHALK, 0, COURT + 0.7, -0.78), box(1.3, 0.34, 0.52, '#d3c8ac', 0, COURT, -0.24), box(1.36, 0.045, 0.56, CHALK, 0, COURT + 0.33, -0.24), ...along(5, 1.28, (x) => [...arched(x, COURT + 0.38, -0.475, 0.15, 0.28, '#6f7f86', CHALK), box(0.15, 0.33, 0.02, '#cfeaf5', x, COURT + 0.01, 0.028)]), ...balustrade(0, -0.5, 1.3, COURT + 0.75), bed(0, -0.24, 1.2, 0.42, '#8ecbe4', 0.36), ...along(4, 1.1, (x) => figure(x, COURT + 0.37, -0.04, 0.2)), ...spout(0, COURT + 0.37, -0.22, 0.44),
  // The pool: the hero who opens the lion's jaws, and the tallest jet.
  turned([[1.02, 0], [1.02, 0.07]], '#dcd3bd', 0, COURT, 0.94, { sides: 24 }), turned([[0.92, 0], [0.92, 0.078]], WATER, 0, COURT, 0.94, { sides: 24 }), turned([[0.24, 0], [0.16, 0.12], [0.14, 0.24]], '#a79d88', 0, COURT + 0.04, 0.98, { sides: 7 }), ...figure(-0.05, COURT + 0.27, 0.96, 0.5), box(0.13, 0.13, 0.24, '#c98f2c', 0.1, COURT + 0.28, 1.04, { rx: -24 }), box(0.15, 0.15, 0.1, GOLD, 0.1, COURT + 0.42, 1.12), turned([[0.03, 0], [0.026, 1.1], [0.05, 1.45], [0.13, 1.62], [0.1, 1.66], [0.02, 1.72]], '#f4fbfe', 0.1, COURT + 0.5, 1.16, { sides: 8 }), ...around(0.1, 1.16, 0.1, 6, (x, z, d) => [box(0.02, 0.5, 0.02, '#e6f4fa', x, COURT + 1.62, z, { ry: d, rx: 7 })]),
  ...around(0, 0.94, 0.74, 8, (x, z, d, i) => (i === 4 ? [] : [...spout(x, COURT + 0.06, z, 0.4), ...(i % 2 ? figure(x * 1.3, COURT + 0.06, 0.94 + (z - 0.94) * 1.3, 0.2) : [])])),
  // The canal to the sea, jets along it, and the side's carpet on both banks.
  box(0.72, 0.05, 0.66, '#dcd3bd', 0, COURT, 2.1), box(0.58, 0.082, 0.66, WATER, 0, COURT, 2.1), ...pair((s) => [...carpet(1.2, 2.42, 0.2, COURT + 0.03, s * 1.42), ...[1.98, 2.3].flatMap((z) => [turned([[0.05, 0], [0.09, 0.05]], CHALK, s * 0.46, COURT, z, { sides: 8 }), ...spout(s * 0.46, COURT + 0.05, z, 0.34)]), ...[0.1, 0.9, 1.7].flatMap((z) => cypress(s * 2.22, z, 0.8)), ...[0.5, 1.3, 2.1].flatMap((z) => [cone(s * 1.98, z, COURT, 0.32)]), bed(s * 1.84, 0.4, 0.3, 0.5, '#d8527a', 0.05), bed(s * 1.84, 1.5, 0.3, 0.5, '#e3b23f', 0.05), ...tree(s * 0.92, 2.22, 0.55)]),
];

/** A window of the tower: brick, with white stone round it and a small gable. */
const cased = (x: number, y: number, z: number, h = 0.24, glass: string = GLASS): Part[] => [box(0.17, h + 0.05, 0.028, CHALK, x, y - 0.025, z), box(0.09, h, 0.04, glass, x, y, z), gable(0.03, 0.07, 0.2, CHALK, x, y + h + 0.02, z, { ry: 90 })];

/** The stepped tower with its clocks, on a broad arcaded base, where the navigators were taught. */
const SUKHAREV_TOWER: Part[] = [
  ...grounds('#cfc4ab', GREY_DARK), ...carpet(1.86, 2.42, 0.5), ...along(8, 4.6, (x) => [bed(x, 1.7, 0.02, 1.4, '#b5a98e', 0.01)]),
  // The arcade, and the school above it behind its open gallery.
  box(3.5, 0.62, 2.3, TOWER_RED, 0, COURT, -0.62), box(3.58, 0.07, 2.38, CHALK, 0, COURT + 0.6, -0.62), ...faces(0, -0.62, 3.5, 2.3, COURT, (len, side) => [...along(side % 2 ? 5 : 7, len * 0.97, (x, i) => (side === 0 && i === 3 ? [] : arched(x, 0, 0.004, 0.3, 0.46, '#5b4034', CHALK))), ...along(side % 2 ? 6 : 8, len * 1.08, (x) => [box(0.07, 0.6, 0.05, CHALK, x, 0, 0.012)])]),
  ...faces(0, -0.62, 3.46, 2.26, COURT + 0.67, (len) => balustrade(0, -0.04, len - 0.04, 0)), box(2.86, 0.7, 1.66, TOWER_RED, 0, COURT + 0.67, -0.66), box(2.94, 0.06, 1.74, CHALK, 0, COURT + 1.33, -0.66), ...faces(0, -0.66, 2.86, 1.66, COURT + 0.67, (len, side) => [...along(side % 2 ? 4 : 7, len * 0.95, (x, i) => (side === 0 && i === 3 ? [] : cased(x, 0.2, 0.004, 0.26, i === 5 && side === 0 ? GLOW : GLASS))), ...pair((s) => [box(0.09, 0.68, 0.05, CHALK, s * (len / 2 - 0.045), 0, 0.01)])]),
  taper(2.94, 1.74, 2.2, 1.0, 0.22, SCALE_GREEN, 0, COURT + 1.39, -0.66), ...pair((s) => pair((t) => [box(0.12, 0.2, 0.12, CHALK, s * 1.38, COURT + 1.39, -0.66 + t * 0.78), taper(0.13, 0.13, 0.01, 0.01, 0.26, SCALE_GREEN, s * 1.38, COURT + 1.59, -0.66 + t * 0.78)])),
  // The great outside stair.
  ...stairs(0, 0.5, 0.9, COURT + 0.66, 1.36, 9, '#ddd2ba'), ...pair((s) => [box(0.08, 0.16, 1.5, CHALK, s * 0.48, COURT + 0.28, 1.16, { rx: 26 }), box(0.16, 0.3, 0.16, CHALK, s * 0.5, COURT, 1.9), turned([[0, 0], [0.07, 0.06], [0, 0.14]], CHALK, s * 0.5, COURT + 0.3, 1.9, { sides: 8 }), ...drape(s * 0.3, COURT + 0.84, 0.184, 0.14, 0.38)]), ...arched(0, COURT + 0.67, 0.176, 0.26, 0.5, '#4a2f22', CHALK), ...carpet(0.2, 0.5, 0.44, COURT + 0.67),
  // The tower in three steps.
  box(1.24, 0.8, 1.2, TOWER_RED, 0, COURT + 1.4, -0.66), box(1.32, 0.06, 1.28, CHALK, 0, COURT + 2.16, -0.66), ...faces(0, -0.66, 1.24, 1.2, COURT + 1.4, (len, side) => [...along(3, len * 0.9, (x, i) => cased(x, 0.32, 0.004, 0.26, i === 1 && side === 0 ? GLOW : GLASS)), ...pair((s) => [box(0.09, 0.78, 0.05, CHALK, s * (len / 2 - 0.045), 0, 0.01)])]), ...crest(0, -0.66, 1.24, 1.2, COURT + 2.22, CHALK, 0.17),
  turned([[0.58, 0], [0.58, 0.74]], TOWER_RED, 0, COURT + 2.2, -0.66, { sides: 8 }), turned([[0.63, 0], [0.63, 0.055]], CHALK, 0, COURT + 2.9, -0.66, { sides: 8 }), ...around(0, -0.66, 0.54, 8, (x, z, d, i) => group(i % 2 === 0 ? clock(0, 0.36, 0, 0.17) : cased(0, 0.2, 0, 0.3), x, COURT + 2.2, z, d)),
  turned([[0.42, 0], [0.42, 0.4]], TOWER_RED, 0, COURT + 2.95, -0.66, { sides: 8 }), turned([[0.48, 0], [0.48, 0.05]], CHALK, 0, COURT + 3.32, -0.66, { sides: 8 }), ...around(0, -0.66, 0.39, 8, (x, z, d) => group(arched(0, 0.05, 0, 0.14, 0.27, GLASS, CHALK), x, COURT + 2.95, z, d)),
  turned([[0.5, 0], [0.4, 0.1], [0.07, 0.86]], SCALE_GREEN, 0, COURT + 3.36, -0.66, { sides: 8 }), turned([[0.1, 0], [0.1, 0.04], [0.05, 0.06], [0.08, 0.13], [0.02, 0.2], [0.008, 0.42]], GOLD, 0, COURT + 4.2, -0.66, { sides: 8 }), ...around(0, -0.66, 0.36, 4, (x, z, d) => group([box(0.13, 0.15, 0.12, CHALK, 0, 0, 0), box(0.07, 0.09, 0.13, GLASS, 0, 0.03, 0.004), gable(0.13, 0.08, 0.17, SCALE_GREEN, 0, 0.15, 0, { ry: 90 })], x, COURT + 3.46, z, d)),
  // On the gallery: the school's globe, a telescope and a quadrant; below: the market, birches, lamps.
  ...globe(1.52, 0.3, COURT + 0.67, 0.13), ...group([...[0, 120, 240].map((d) => box(0.016, 0.24, 0.016, LOG_DARK, Math.sin((d * Math.PI) / 180) * 0.05, 0, Math.cos((d * Math.PI) / 180) * 0.05, { ry: d, rx: -16 })), turned([[0.022, 0], [0.028, 0.2], [0.038, 0.34]], '#b98a3e', 0, 0.2, -0.12, { rx: 58, sides: 8 })], -1.5, COURT + 0.67, 0.3, -24),
  ...pair((s) => [...awning(s * 1.18, 1.28, 0.62, 0.42, COURT + 0.5, COURT), box(0.56, 0.18, 0.26, '#a5743f', s * 1.18, COURT, 1.24), ...along(5, 0.5, (x, i) => [turned([[0, 0], [0.035, 0.02], [0.025, 0.055], [0, 0.065]], ['#d8432f', '#e3b23f', '#9cb85a'][i % 3]!, s * 1.18 + x, COURT + 0.18, 1.26, { sides: 6 })]), ...awning(s * 1.98, 1.34, 0.56, 0.42, COURT + 0.46, COURT, '#e3c98e'), ...crate(s * 1.9, 1.3, COURT, 0.18, 14), ...crate(s * 2.1, 1.34, COURT, 0.15, -20), ...birch(s * 2.2, 0.72, 1), ...birch(s * 2.2, 2.14, 1.15), ...birch(s * 1.5, 2.2, 0.95), ...birch(s * 2.2, -2.1, 1.1), ...lamp(s * 0.76, 2.2, COURT, 0.4), ...flag(s * 1.7, 0.44, COURT + 0.67, 0.72, 0.3)]),
];

export const MIDDLE: Readonly<Record<string, readonly Part[]>> = {
  topkapi_palace: TOPKAPI, sultan_ahmed_mosque: SULTAN_AHMED, hagia_sophia: HAGIA_SOPHIA,
  karakorum: KARAKORUM, shangdu: SHANGDU, wagon_palace: WAGON_PALACE,
  kolomenskoye: KOLOMENSKOYE, peterhof: PETERHOF, sukharev_tower: SUKHAREV_TOWER,
};
