/**
 * The towns of Samarkand, Malacca, Kilwa and Kano (decision 0093), each drawn
 * from the outline of what the city was known for, in its best days.
 */
import type { Part } from './asset-recipes.js';
import { GLASS } from './civic-parts.js';
import { CHALK, CHALK_DARK, LAWN, awning, cask, crate, group, sack } from './discovery-parts.js';
import { COURT, GOLD, LOG, LOG_DARK, THATCH, THATCH_DARK, TURQUOISE, box, gable, pair, taper, turned } from './hero-hall-recipes.js';
import { along, arched, around, bed, cap, drape, faces, hoop, lancet, ribs, stairs, tree } from './great-work-parts.js';
import { baobab, camel, dhow, flatHouse, foam, hearth, palm, person, poplar, roundShip, sea, stall } from './city-state-parts.js';

const WHITE = '#ffffff';
const rad = (deg: number): number => (deg * Math.PI) / 180;

/* --------------------------------------------------------------- Samarkand */

const BAKED = '#dcb982';
const BAKED_DARK = '#bb935f';
const TILE = '#2f7fae';
const TILE_DEEP = '#23527f';
/** The middle of the observatory, its radius, and where its ground floor stands. */
const OZ = -0.42, OR = 0.72, OY = 0.26;

/** A ribbed dome of turquoise tiles on a tall drum. */
const ribbed = (x: number, z: number, r: number, y: number): Part[] => {
  const line = [[r, 0], [r * 1.08, r * 0.3], [r * 0.96, r * 0.7], [r * 0.6, r * 1.1], [r * 0.12, r * 1.36]] as const;
  return [turned([[r * 0.94, 0], [r * 0.94, r * 0.7]], BAKED, x, y, z, { sides: 14 }), turned([[r * 0.98, 0], [r * 0.98, r * 0.24]], TILE_DEEP, x, y + r * 0.26, z, { sides: 14 }), turned([...line, [0, r * 1.42]], TURQUOISE, x, y + r * 0.7, z, { sides: 14 }), ...ribs(x, y + r * 0.7, z, line, 12, r * 0.1, '#55bdb8'), turned([[0.014, 0], [0.022, 0.03], [0.005, 0.12]], GOLD, x, y + r * 2.1, z, { sides: 6 })];
};

/** The observatory of the astronomer prince: a drum of three storeys in glazed tiles, and the great arc the stars were measured on. */
export const SAMARKAND: Part[] = [
  // The hill it stands on, gardens and water below.
  turned([[1.16, 0], [1.1, 0.06], [0.86, OY]], '#b9a86a', 0, 0.06, OZ + 0.16, { sides: 22 }), turned([[0.88, 0], [0.84, 0.03]], '#e6d2a4', 0, OY + 0.02, OZ + 0.06, { sides: 22 }),
  // Three storeys of arches, blue and turquoise, each with its cornice.
  turned([[OR, 0], [OR, 1.08]], BAKED, 0, OY, OZ, { sides: 28 }), ...[0.0, 0.34, 0.68, 1.02].map((y, i) => turned([[OR + 0.03, 0], [OR + 0.03, i === 0 ? 0.05 : 0.07]], i === 3 ? TILE_DEEP : i === 0 ? CHALK_DARK : TILE, 0, OY + y, OZ, { sides: 28 })),
  ...[0.075, 0.425, 0.765].flatMap((y, f) => around(0, OZ, OR * Math.cos(rad(180 / 28)), 28, (px, pz, deg, i) => (f < 2 && (i === 0 || i === 27) ? [] : group(lancet(0, 0, 0, 0.095, 0.235, f === 0 ? '#7a5a3a' : i % 2 === 0 ? TILE_DEEP : GLASS, f === 1 ? '#f1e6c8' : i % 2 === 0 ? TURQUOISE : TILE), px, OY + y, pz, deg)), 180 / 28)),
  ...around(0, OZ, OR + 0.012, 14, (px, pz, deg) => [box(0.05, 0.05, 0.012, GOLD, px, OY + 1.03, pz, { ry: deg })]), ...around(0, OZ, OR - 0.01, 28, (px, pz, deg) => [box(0.09, 0.06, 0.03, BAKED, px, OY + 1.08, pz, { ry: deg }), box(0.05, 0.035, 0.034, TURQUOISE, px, OY + 1.14, pz, { ry: deg })], 180 / 28),
  turned([[OR - 0.05, 0], [OR - 0.05, 0.012]], '#e8d5ab', 0, OY + 1.08, OZ, { sides: 28 }), hoop(0, OY + 1.095, OZ, 0.52, 0.02, TILE, { sides: 28 }),
  // On its roof: the armillary sphere, a quadrant, the astronomers.
  turned([[0.13, 0], [0.13, 0.05], [0.05, 0.06], [0.04, 0.16]], CHALK, -0.02, OY + 1.09, OZ, { sides: 10 }), hoop(-0.02, OY + 1.45, OZ, 0.21, 0.018, GOLD, { rx: 90 }), hoop(-0.02, OY + 1.45, OZ, 0.2, 0.016, '#c48a35', { rz: 90 }), hoop(-0.02, OY + 1.45, OZ, 0.205, 0.018, GOLD, { rx: 24, rz: 12 }), turned([[0, -0.05], [0.05, 0], [0, 0.05]], TILE, -0.02, OY + 1.45, OZ, { sides: 8 }),
  box(0.02, 0.3, 0.02, LOG_DARK, 0.4, OY + 1.09, OZ + 0.1), box(0.02, 0.02, 0.3, GOLD, 0.4, OY + 1.32, OZ + 0.1, { rx: 30 }), ...person(0.3, OZ + 0.24, '#2f6fa8', OY + 1.09), ...person(-0.36, OZ + 0.1, '#e9e2d0', OY + 1.09), ...person(-0.28, OZ - 0.24, '#7a3b45', OY + 1.09),
  // The tall portal, and the marble arc running out of it down into the rock.
  box(0.5, 1.2, 0.16, BAKED, 0, OY, OZ + OR - 0.02), box(0.44, 1.12, 0.02, TILE_DEEP, 0, OY + 0.04, OZ + OR + 0.06), ...pair((s) => [box(0.05, 1.2, 0.18, TURQUOISE, s * 0.235, OY, OZ + OR - 0.02), ...drape(s * 0.42, OY + 0.36, OZ + OR - 0.08, 0.1, 0.4)]), ...lancet(0, OY, OZ + OR + 0.056, 0.32, 1.0, '#3a2f2a', GOLD), box(0.54, 0.05, 0.2, GOLD, 0, OY + 1.18, OZ + OR - 0.02),
  ...(() => {
    const r = 0.86, z1 = 1.24, y1 = 0.085;
    return Array.from({ length: 9 }, (_, i) => { const a = rad(4 + i * 7.6), l = r * rad(7.6) + 0.012; return [...pair((s) => [box(0.05, 0.035, l, '#fbf8f0', s * 0.075, y1 + r * (1 - Math.cos(a)), z1 - r * Math.sin(a), { rx: (a * 180) / Math.PI })]), box(0.09, 0.02, l, BAKED_DARK, 0, y1 + r * (1 - Math.cos(a)), z1 - r * Math.sin(a), { rx: (a * 180) / Math.PI }), ...pair((s) => [box(0.012, 0.012, 0.012, GOLD, s * 0.075, y1 + 0.035 + r * (1 - Math.cos(a)), z1 - r * Math.sin(a))])]; }).flat();
  })(),
  ...pair((s) => [box(0.05, 0.1, 0.6, BAKED_DARK, s * 0.14, COURT, 0.98)]), box(0.33, 0.1, 0.05, BAKED_DARK, 0, COURT, 1.28),
  // The porcelain pavilion on the left.
  bed(-0.8, 0.92, 0.84, 0.8, LAWN, 0.03), box(0.48, 0.07, 0.42, CHALK, -0.82, COURT, 0.86), box(0.36, 0.34, 0.3, '#eef3f6', -0.82, COURT + 0.07, 0.86), ...faces(-0.82, 0.86, 0.36, 0.3, COURT + 0.07, (w) => [...lancet(0, 0, 0, 0.12, 0.25, TILE_DEEP, TILE), ...pair((s) => [box(0.05, 0.2, 0.012, TILE, s * (w / 2 - 0.05), 0.07, 0)])]), box(0.42, 0.04, 0.36, TILE, -0.82, COURT + 0.4, 0.86), ...ribbed(-0.82, 0.86, 0.14, COURT + 0.43),
  ...poplar(-1.18, 0.62, 0.72), ...poplar(-1.18, 1.22, 0.62), ...poplar(-0.42, 1.24, 0.5), ...poplar(-1.18, -1.16, 0.8), ...poplar(-0.98, -1.26, 0.66), ...poplar(1.18, -1.18, 0.78), ...poplar(1.0, -1.27, 0.62), ...tree(-1.17, -0.3, 0.8), ...tree(1.17, -0.44, 0.8), ...tree(1.14, -0.8, 0.7),
  // The paper mill on its stream, sheets drying in the sun.
  sea(0.44, 0.58, 0.56, 1.37, '#58aac4'), box(0.4, 0.3, 0.3, '#e2cfa4', 0.86, COURT, 0.72), gable(0.46, 0.13, 0.36, BAKED_DARK, 0.86, COURT + 0.3, 0.72), ...along(3, 0.36, (px) => [box(0.04, 0.08, 0.012, GLASS, 0.86 + px, COURT + 0.13, 0.87)]), { ...box(0.05, 0.16, 0.05, BAKED, 1.0, COURT + 0.36, 0.66), smoke: true },
  hoop(0.6, COURT + 0.13, 0.72, 0.15, 0.03, LOG, { rz: 90, sides: 12 }), ...Array.from({ length: 8 }, (_, i): Part => box(0.05, 0.13, 0.012, LOG_DARK, 0.6, COURT + 0.13, 0.72, { rx: i * 45 })), ...[1.02, 1.18].flatMap((z) => [box(0.5, 0.01, 0.01, LOG_DARK, 0.92, COURT + 0.17, z), ...pair((s) => [box(0.014, 0.18, 0.014, LOG_DARK, 0.92 + s * 0.25, COURT, z)]), ...along(5, 0.48, (px) => [box(0.075, 0.11, 0.008, WHITE, 0.92 + px, COURT + 0.06, z)])]),
  ...person(0.72, 1.28, '#7a3b45'), ...person(1.12, 1.1, '#4a6d8a'), ...person(-0.34, 0.8, '#e9e2d0'), ...camel(-0.72, 1.3, 172, 0.85),
];

/* ----------------------------------------------------------------- Malacca */

const CARVED = '#9a5a34';
const CARVED_DARK = '#6b3b22';
const METAL_RED = '#c0452f';
const METAL_DARK = '#93301f';
const RIVER = '#5b9a93';
/** The palace floor stands on pillars this high. */
const FLOOR = COURT + 0.2;

/** A steep roof of red metal, gilt along its ridge, its gables to the sides; `cross` turns them to the camera. */
const redRoof = (x: number, y: number, z: number, w: number, d: number, h: number, cross = false): Part[] => group([
  taper(w * 1.02, d * 1.12, w * 0.98, d * 0.74, h * 0.3, METAL_DARK, 0, 0, 0), gable(w, h * 0.78, d * 0.74, METAL_RED, 0, h * 0.27, 0), gable(w + 0.012, h * 0.5, d * 0.48, '#e2b65a', 0, h * 0.29, 0), box(w * 0.96, 0.022, 0.026, GOLD, 0, h * 1.03, 0),
  ...pair((s) => [box(0.018, h * 0.42, 0.022, GOLD, s * (w / 2 + 0.004), h * 0.98, 0, { rz: -s * 22 }), ...pair((k) => [box(0.016, 0.1, 0.016, GOLD, s * (w / 2 + 0.006), h * 0.26, k * d * 0.42, { rz: -s * 40 })])]),
], x, y, z, cross ? 90 : 0);

/** The sultan's palace of timber on its carved pillars, roof over roof up to the seventh; the river quay and the ships of every nation before it. */
export const MALACCA: Part[] = [
  sea(-1.27, 1.27, 0.86, 1.38, RIVER), ...foam([[-0.2, 1.3], [0.8, 1.0], [-1.0, 0.98]]), box(2.54, 0.125, 0.05, LOG_DARK, 0, 0, 0.85), ...pair((s) => [bed(s * 0.86, 0.28, 0.7, 0.5, '#8fae5a', 0.02)]), box(0.34, 0.014, 0.9, '#e4cf9f', 0, COURT - 0.002, 0.4),
  // The long hall on its pillars.
  ...along(12, 2.1, (x) => [-0.95, -0.6, -0.24].flatMap((z) => [turned([[0.026, 0], [0.02, 0.02], [0.02, FLOOR - COURT]], CARVED_DARK, x, COURT, z, { sides: 6 })])), box(2.16, 0.04, 0.86, CARVED_DARK, 0, FLOOR - 0.02, -0.6), box(2.0, 0.34, 0.6, CARVED, 0, FLOOR, -0.64), box(2.2, 0.022, 0.05, GOLD, 0, FLOOR - 0.012, -0.17),
  ...along(16, 1.96, (x, i) => (Math.abs(x) < 0.2 ? [] : i % 2 === 0 ? lancet(x, FLOOR + 0.05, -0.34, 0.07, 0.2, '#4a2a1a', GOLD) : [box(0.075, 0.24, 0.012, '#b9774a', x, FLOOR + 0.04, -0.338), box(0.045, 0.045, 0.012, GOLD, x, FLOOR + 0.13, -0.334, { rz: 45 })])), ...along(14, 2.1, (x) => (Math.abs(x) < 0.16 ? [] : [turned([[0.016, 0], [0.013, 0.31]], '#b9774a', x, FLOOR + 0.02, -0.19, { sides: 6 })])), ...pair((s) => [box(0.86, 0.016, 0.016, GOLD, s * 0.64, FLOOR + 0.09, -0.18)]),
  taper(2.42, 1.12, 2.08, 0.6, 0.17, METAL_DARK, 0, FLOOR + 0.32, -0.6), box(2.44, 0.018, 0.02, GOLD, 0, FLOOR + 0.322, -0.045),
  // Roof over roof: side halls, gables turned to the camera, and the tower of seven above the throne.
  ...pair((s) => [box(0.62, 0.12, 0.44, CARVED, s * 0.7, FLOOR + 0.46, -0.6), ...redRoof(s * 0.72, FLOOR + 0.55, -0.6, 0.78, 0.6, 0.3), ...redRoof(s * 0.72, FLOOR + 0.42, -0.36, 0.56, 0.42, 0.26, true)]),
  box(0.6, 0.24, 0.52, CARVED, 0, FLOOR + 0.44, -0.6), ...faces(0, -0.6, 0.6, 0.52, FLOOR + 0.48, (w) => along(5, w, (x) => lancet(x, 0, 0, 0.06, 0.13, '#4a2a1a', GOLD)), [0, 1, 3]), taper(0.86, 0.78, 0.6, 0.5, 0.13, METAL_DARK, 0, FLOOR + 0.66, -0.6), ...redRoof(0, FLOOR + 0.45, -0.24, 0.62, 0.44, 0.3, true),
  box(0.44, 0.17, 0.38, CARVED, 0, FLOOR + 0.78, -0.6), ...faces(0, -0.6, 0.44, 0.38, FLOOR + 0.8, (w) => along(4, w, (x) => lancet(x, 0, 0, 0.05, 0.11, '#4a2a1a', GOLD)), [0, 1, 3]), taper(0.64, 0.56, 0.44, 0.36, 0.11, METAL_RED, 0, FLOOR + 0.94, -0.6), box(0.3, 0.13, 0.26, CARVED, 0, FLOOR + 1.04, -0.6), ...redRoof(0, FLOOR + 1.15, -0.6, 0.52, 0.42, 0.3), turned([[0.02, 0], [0.034, 0.04], [0.014, 0.08], [0.022, 0.12], [0.004, 0.26]], GOLD, 0, FLOOR + 1.45, -0.6, { sides: 7 }),
  // The state stair under its own gable, yellow umbrellas and banners beside it.
  ...stairs(0, -0.18, 0.3, FLOOR + 0.02, 0.36, 6, '#b9774a'), ...pair((s) => [box(0.035, 0.12, 0.4, CARVED_DARK, s * 0.17, COURT, 0.0), turned([[0.016, 0], [0.013, 0.5]], GOLD, s * 0.2, COURT, 0.2, { sides: 6 })]), ...redRoof(0, COURT + 0.5, 0.06, 0.4, 0.44, 0.22, true), ...pair((s) => [turned([[0.009, 0], [0.009, 0.42]], LOG_DARK, s * 0.36, COURT, 0.28, { sides: 5 }), turned([[0.13, 0], [0.1, 0.04], [0, 0.1]], '#f2c230', s * 0.36, COURT + 0.39, 0.28, { sides: 10 }), turned([[0.134, 0], [0.134, 0.022]], WHITE, s * 0.36, COURT + 0.375, 0.28, { sides: 10, team: true })]),
  ...pair((s) => [box(0.02, 0.62, 0.02, LOG_DARK, s * 0.6, COURT, 0.12), box(0.1, 0.42, 0.012, WHITE, s * 0.6 + 0.06, COURT + 0.18, 0.12, { team: true }), box(0.02, 0.62, 0.02, LOG_DARK, s * 1.02, COURT, 0.12), box(0.1, 0.42, 0.012, WHITE, s * 1.02 + 0.06, COURT + 0.18, 0.12, { team: true })]),
  // The quay: warehouses, awnings, jars and spice.
  ...pair((s) => [box(0.46, 0.2, 0.24, '#d8c9a4', s * 0.94, COURT, 0.5), taper(0.54, 0.32, 0.4, 0.04, 0.17, THATCH, s * 0.94, COURT + 0.19, 0.5), ...along(3, 0.42, (x) => arched(s * 0.94 + x, COURT, 0.622, 0.08, 0.15, '#4a3526'))]), ...stall(-0.5, 0.62, 0.24, '#d9822b'), ...stall(0.5, 0.62, 0.24, '#b5392c'), ...cask(-0.3, 0.74, COURT, 0.6), ...crate(0.3, 0.74, COURT, 0.08, 14), sack(-0.7, 0.76, COURT, '#e0b34a', 0.6), sack(0.7, 0.75, COURT, '#a94f34', 0.6), ...hearth(0.98, -1.22),
  box(0.12, 0.13, 0.4, LOG, -0.12, 0, 1.03), box(0.12, 0.13, 0.36, LOG, 0.98, 0, 1.0),
  // A junk under ribbed sails, a dhow from the west, a prau.
  ...roundShip(-0.7, 1.14, 4, 1.35), ...along(3, 0.2, (y) => [box(0.016, 0.008, 0.26, CARVED_DARK, -0.58, 0.39 + y * 0.6, 1.14)]), ...dhow(0.5, 1.14, 172, 1.15), ...palm(-1.05, -1.16, 0.62), ...palm(1.05, -1.16, 0.66, COURT, 6, 140), ...palm(-0.7, -1.16, 0.56, COURT, 5, 60), ...palm(0.62, -1.16, 0.6, COURT, 5, 200), ...palm(-1.05, 0.14, 0.44, COURT, 7, 40), ...palm(1.05, 0.2, 0.46, COURT, 7, 180), ...palm(1.05, 0.74, 0.38, COURT, 5, 90),
  ...person(-0.1, 0.46, '#e0b34a'), ...person(0.12, 0.62, '#4a7c59'), ...person(-0.44, 0.78, '#7a3b45'), ...person(0.62, 0.36, '#e9e2d0'),
];

/* ------------------------------------------------------------------- Kilwa */

const LIME = '#f7f2e6';
const LIME_DARK = '#ddd3bd';
const CORAL = '#cbb898';
const REEF = '#3fb0b4';
/** The palace stands on a promontory this high. */
const CLIFF = 0.3;

/** A white house of coral stone, bowls of blue porcelain set in its walls. */
const coralHouse = (x: number, z: number, w: number, h: number, d: number, base = CLIFF): Part[] => [
  ...flatHouse(x, z, w, h, d, LIME, { base, top: LIME_DARK, door: '#6b4527' }), ...along(Math.max(2, Math.round(w / 0.14)), w - 0.06, (px) => [turned([[0.016, 0], [0.012, 0.006]], '#3d7fb5', x + px, base + h - 0.035, z + d / 2, { sides: 7, rx: 90 })]),
];

/** The palace on its headland above the sea: the pointed vault, domes and courts, the eight-sided pool, and stairs down to the dhows. */
export const KILWA: Part[] = [
  sea(-1.27, 1.27, -0.2, 1.38, REEF), sea(-1.27, -0.9, -1.38, 0, REEF), sea(-1.27, 1.27, 1.12, 1.38, '#2f93a8'), ...foam([[-1.0, 0.7], [0.2, 1.3], [0.95, 1.12], [-0.5, 1.2]]),
  // The headland: raw coral below, white paving above.
  { loft: [[[-1.0, 0, 0.62], [-0.6, 0, 0.94], [0.5, 0, 0.98], [1.02, 0, 0.7], [1.24, 0, 0.0], [1.24, 0, -1.36], [-0.96, 0, -1.36], [-1.0, 0, 0.62]].reverse(), [[-0.92, CLIFF, 0.56], [-0.56, CLIFF, 0.84], [0.46, CLIFF, 0.88], [0.94, CLIFF, 0.62], [1.18, CLIFF, -0.04], [1.2, CLIFF, -1.34], [-0.9, CLIFF, -1.34], [-0.92, CLIFF, 0.56]].reverse()] as never, color: CORAL, p: [0, 0, 0] },
  { loft: [[[-0.92, CLIFF, 0.56], [-0.56, CLIFF, 0.84], [0.46, CLIFF, 0.88], [0.94, CLIFF, 0.62], [1.18, CLIFF, -0.04], [1.2, CLIFF, -1.34], [-0.9, CLIFF, -1.34]]] as never, cap: true, color: '#e9dcc0', p: [0, 0, 0] },
  ...([[-1.02, 0.3, 0.1], [-0.82, 0.86, 0.09], [0.78, 0.94, 0.1], [1.16, 0.44, 0.08], [-1.04, -0.5, 0.08]] as const).map(([x, z, r]) => turned([[r, 0], [r * 0.8, r * 0.9], [0, r * 1.3]], CORAL, x, 0.08, z, { sides: 7 })),
  // Stairs down to the water.
  ...stairs(0.02, 0.84, 0.3, CLIFF, 0.36, 7, LIME, 0.06), ...pair((s) => [box(0.05, 0.12, 0.05, LIME, 0.02 + s * 0.19, CLIFF, 0.8), turned([[0.02, 0], [0.03, 0.04], [0, 0.06]], '#3d7fb5', 0.02 + s * 0.19, CLIFF + 0.12, 0.8, { sides: 7 })]),
  // The court of audience with its niches and stepped seats, and the pool of eight sides.
  ...[0, 1, 2].map((i) => box(0.66 - i * 0.09, 0.03, 0.05, LIME, 0.56, CLIFF + i * 0.03, 0.42 - i * 0.05)), box(0.74, 0.3, 0.09, LIME, 0.56, CLIFF, 0.24), ...along(6, 0.68, (px) => arched(0.56 + px, CLIFF + 0.07, 0.285, 0.07, 0.16, LIME_DARK, '#cfc3a8')),
  turned([[0.27, 0], [0.27, 0.05]], LIME, -0.5, CLIFF, 0.38, { sides: 8 }), turned([[0.21, 0], [0.21, 0.056]], '#4db7cf', -0.5, CLIFF, 0.38, { sides: 8 }), ...around(-0.5, 0.38, 0.235, 4, (px, pz) => [turned([[0.02, 0], [0.034, 0.03], [0, 0.05]], '#3d7fb5', px, CLIFF + 0.05, pz, { sides: 7 })], 45),
  // The palace block: vaults in a row, domes at the corners, the tall pointed vault in the middle.
  box(1.5, 0.36, 0.72, LIME, 0.08, CLIFF, -0.32), box(1.54, 0.03, 0.76, LIME_DARK, 0.08, CLIFF + 0.34, -0.32), ...along(9, 1.44, (px, i) => (i === 4 ? [] : arched(0.08 + px, CLIFF, 0.042, 0.1, 0.24, '#5b4a3c', '#cfc3a8'))), ...along(16, 1.46, (px) => [turned([[0.018, 0], [0.013, 0.008]], '#3d7fb5', 0.08 + px, CLIFF + 0.305, 0.04, { sides: 7, rx: 90 })]),
  box(0.42, 0.5, 0.14, LIME, 0.08, CLIFF, 0.03), ...arched(0.08, CLIFF, 0.1, 0.19, 0.36, '#6b4527', '#3d7fb5'), box(0.46, 0.03, 0.18, LIME_DARK, 0.08, CLIFF + 0.48, 0.03), ...pair((s) => drape(0.08 + s * 0.3, CLIFF + 0.06, 0.056, 0.09, 0.26)),
  turned([[0.3, 0], [0.3, 0.16]], LIME, 0.08, CLIFF + 0.36, -0.34, { sides: 8 }), turned([[0.31, 0], [0.31, 0.03]], '#3d7fb5', 0.08, CLIFF + 0.48, -0.34, { sides: 8 }), turned([[0.28, 0], [0.23, 0.2], [0.15, 0.46], [0.06, 0.72], [0.012, 0.82]], LIME, 0.08, CLIFF + 0.52, -0.34, { sides: 16 }), ...around(0.08, -0.34, 1, 8, (_x, _z, deg) => { const a = rad(deg); return [taper(0.03, 0.02, 0.008, 0.01, 0.78, LIME_DARK, 0.08 + Math.sin(a) * 0.27, CLIFF + 0.53, -0.34 + Math.cos(a) * 0.27, { rx: -18.2, ry: deg })]; }), turned([[0.02, 0], [0.032, 0.04], [0.006, 0.16]], GOLD, 0.08, CLIFF + 1.32, -0.34, { sides: 6 }),
  ...[-0.5, 0.66].flatMap((x) => [...cap(x, -0.14, 0.14, CLIFF + 0.37, LIME, 0.85, 0.08), ...cap(x, -0.5, 0.14, CLIFF + 0.37, LIME, 0.85, 0.08), hoop(x, CLIFF + 0.375, -0.14, 0.15, 0.02, '#3d7fb5'), hoop(x, CLIFF + 0.375, -0.5, 0.15, 0.02, '#3d7fb5')]), ...[-0.27, 0.43].map((x) => ({ ...turned([[0.1, 0], [0.1, 0.62]], LIME, x, CLIFF + 0.36, -0.63, { sides: 12, rx: 90 }) })),
  // The storehouses round their yard behind, and the town of white roofs.
  ...coralHouse(-0.68, -0.98, 0.36, 0.3, 0.3), ...coralHouse(-0.28, -1.08, 0.32, 0.38, 0.28), ...coralHouse(0.12, -1.02, 0.34, 0.28, 0.3), ...coralHouse(0.52, -1.1, 0.32, 0.4, 0.28), ...coralHouse(0.94, -1.0, 0.34, 0.32, 0.32), ...coralHouse(1.02, -0.5, 0.26, 0.3, 0.3), ...hearth(-0.02, -0.8, CLIFF), ...hearth(0.88, 0.02, CLIFF),
  ...baobab(1.0, 0.24, 0.85, CLIFF), ...palm(-0.76, 0.5, 0.42, CLIFF, 9, 200), ...palm(-0.78, 0.02, 0.5, CLIFF, 6, 200), ...palm(-0.24, 0.66, 0.34, CLIFF, 6, 60), ...palm(0.34, 0.68, 0.4, CLIFF, 7, 120), ...palm(-0.82, -0.6, 0.46, CLIFF, 7, 190), ...palm(1.05, -0.12, 0.42, CLIFF, 5, 0), ...palm(0.3, -1.16, 0.46, CLIFF, 5, 90),
  // Ivory and gold on the way to the ships.
  ...crate(0.26, 0.56, CLIFF, 0.09), sack(0.38, 0.52, CLIFF, '#e0b040', 0.6), ...person(0.1, 0.6, '#f1ead9', CLIFF, '#6b4a35'), ...person(-0.12, 0.46, '#2f6fa8', CLIFF, '#6b4a35'), ...person(0.62, 0.52, '#c2562f', CLIFF, '#6b4a35'), ...person(-0.24, 0.2, '#e07b39', CLIFF, '#6b4a35'),
  ...dhow(-0.64, 1.16, 8, 1.3), ...dhow(0.62, 1.2, 176, 1.15), ...dhow(-1.1, -0.92, 80, 0.9),
];

/* -------------------------------------------------------------------- Kano */

const EARTH = '#d9a26c';
const EARTH_PALE = '#ecc491';
const EARTH_DARK = '#a86f42';
const INDIGO = '#27356e';

/** Pinnacles of earth at the corners of a flat roof. */
const horns = (x: number, y: number, z: number, w: number, d: number, h: number, color: string = EARTH_PALE): Part[] => pair((a) => pair((b) => [taper(0.06, 0.06, 0.014, 0.014, h, color, x + a * (w / 2 - 0.03), y, z + b * (d / 2 - 0.03))]));
/** A thick house of earth: its walls lean in, horns stand on its corners, spouts and a carved door. */
const earthHouse = (x: number, z: number, w: number, h: number, d: number, color: string = EARTH, horn = 0.1): Part[] => [
  taper(w, d, w * 0.92, d * 0.9, h, color, x, COURT, z), box(w * 0.86, 0.012, d * 0.82, '#b98050', x, COURT + h - 0.004, z), ...pair((s) => [box(w * 0.92, 0.03, 0.026, color, x, COURT + h, z + s * (d * 0.45 - 0.013))]), ...horns(x, COURT + h, z, w * 0.92, d * 0.9, horn, color), ...arched(x + w * 0.16, COURT, z + d / 2 - 0.008, 0.07, 0.14, '#4a3020'), ...along(Math.max(2, Math.round(w / 0.16)), w * 0.8, (px) => [box(0.016, 0.014, 0.07, LOG_DARK, x + px, COURT + h - 0.045, z + d * 0.46)]),
];
/** A granary: a jar of earth on stones under a thatched hat. */
const granary = (x: number, z: number, s = 1): Part[] => group([...around(0, 0, 0.06, 4, (px, pz) => [box(0.03, 0.04, 0.03, '#8a7a68', px, 0, pz)], 45), turned([[0.07, 0], [0.105, 0.06], [0.1, 0.17], [0.07, 0.21]], EARTH_PALE, 0, 0.035, 0, { sides: 10 }), turned([[0.15, 0], [0.07, 0.1], [0.01, 0.16]], THATCH, 0, 0.22, 0, { sides: 10 }), turned([[0.03, 0], [0.012, 0.04]], THATCH_DARK, 0, 0.36, 0, { sides: 6 })], x, COURT, z, 0, s);

/** The great walls of earth and their gate, the king's house behind, the dye pits, and iron smelted under the hill. */
export const KANO: Part[] = [
  box(0.42, 0.014, 1.5, '#e6bf8d', 0, COURT - 0.002, 0.62),
  // The wall: broad at its foot, narrow at its top, with a walk behind the parapet.
  ...pair((s) => [
    taper(0.92, 0.26, 0.9, 0.13, 0.5, EARTH, s * 0.72, COURT, 1.1), ...along(9, 0.9, (x) => [taper(0.07, 0.05, 0.03, 0.03, 0.07, EARTH_PALE, s * 0.72 + x, COURT + 0.49, 1.12)]), box(0.88, 0.012, 0.06, '#e6bf8d', s * 0.72, COURT + 0.49, 1.075),
    taper(0.26, 2.3, 0.13, 2.26, 0.44, EARTH, s * 1.13, COURT, -0.1), ...along(20, 2.24, (z) => [taper(0.05, 0.07, 0.03, 0.03, 0.07, EARTH_PALE, s * 1.14, COURT + 0.43, -0.1 + z)]),
    turned([[0.2, 0], [0.16, 0.56], [0.13, 0.6]], EARTH, s * 1.07, COURT, 1.06, { sides: 12 }), ...around(s * 1.07, 1.06, 0.115, 7, (px, pz) => [taper(0.05, 0.05, 0.014, 0.014, 0.09, EARTH_PALE, px, COURT + 0.59, pz)]),
  ]),
  taper(2.3, 0.24, 2.26, 0.12, 0.44, EARTH, 0, COURT, -1.22), ...along(20, 2.2, (x) => [taper(0.07, 0.05, 0.03, 0.03, 0.07, EARTH_PALE, x, COURT + 0.43, -1.22)]),
  // The gate: a deep block of earth, patterned over its arch, horns on its corners.
  taper(0.72, 0.5, 0.64, 0.42, 0.82, EARTH_PALE, 0, COURT, 1.04), box(0.6, 0.012, 0.36, '#b98050', 0, COURT + 0.815, 1.04), ...pair((s) => [box(0.63, 0.05, 0.035, EARTH_PALE, 0, COURT + 0.81, 1.04 + s * 0.19)]), ...horns(0, COURT + 0.82, 1.04, 0.64, 0.42, 0.2), taper(0.07, 0.05, 0.016, 0.016, 0.2, EARTH_PALE, 0, COURT + 0.85, 1.23),
  ...arched(0, COURT, 1.272, 0.26, 0.44, '#3f2a1c', EARTH_DARK), ...group([...pair((s) => [box(0.09, 0.4, 0.014, EARTH, s * 0.24, 0.05, 0)]), ...along(6, 0.5, (px) => [box(0.045, 0.045, 0.014, WHITE, px, 0.53, 0, { rz: 45 })]), box(0.52, 0.016, 0.016, EARTH_DARK, 0, 0.51, 0), box(0.52, 0.016, 0.016, EARTH_DARK, 0, 0.62, 0)], 0, COURT, 1.27, 0).map((p): Part => ({ ...p, rx: -5 })), ...pair((s) => drape(s * 0.24, COURT + 0.14, 1.285, 0.09, 0.3)), ...pair((s) => [box(0.018, 0.4, 0.018, LOG_DARK, s * 0.2, COURT + 0.86, 0.94), box(0.012, 0.13, 0.19, WHITE, s * 0.2, COURT + 1.12, 1.03, { team: true })]),
  // The king's house: court before hall, a dome of earth over the throne.
  taper(1.0, 0.56, 0.92, 0.5, 0.56, EARTH_PALE, 0.02, COURT, -0.72), box(0.86, 0.012, 0.42, '#b98050', 0.02, COURT + 0.555, -0.72), ...horns(0.02, COURT + 0.56, -0.72, 0.92, 0.5, 0.17), ...along(3, 0.6, (x) => [taper(0.05, 0.04, 0.014, 0.014, 0.12, EARTH_PALE, 0.02 + x, COURT + 0.56, -0.49)]), taper(0.46, 0.4, 0.42, 0.36, 0.3, EARTH_PALE, 0.02, COURT + 0.55, -0.74), ...horns(0.02, COURT + 0.85, -0.74, 0.42, 0.36, 0.13), turned([[0.17, 0], [0.15, 0.1], [0.08, 0.17], [0, 0.19]], EARTH, 0.02, COURT + 0.84, -0.74, { sides: 12 }), turned([[0.03, 0], [0.036, 0.03], [0, 0.06]], '#f4efe2', 0.02, COURT + 1.02, -0.74, { sides: 7 }),
  ...group([...arched(0, 0, 0.012, 0.2, 0.34, '#3f2a1c', WHITE), ...pair((s) => [...[0.24, 0.38].flatMap((x) => [box(0.085, 0.085, 0.014, WHITE, s * x, 0.3, 0, { rz: 45 }), box(0.045, 0.045, 0.02, '#8a3a2a', s * x, 0.328, 0, { rz: 45 }), box(0.05, 0.13, 0.014, '#3f2a1c', s * x, 0.05, 0.006)])]), box(0.86, 0.022, 0.018, WHITE, 0, 0.44, -0.012), ...along(9, 0.8, (px) => [box(0.03, 0.03, 0.016, '#27356e', px, 0.475, -0.014, { rz: 45 })])], 0.02, COURT, -0.45),
  // Houses along the lanes, granaries, a shade tree.
  ...earthHouse(-0.82, -0.36, 0.36, 0.32, 0.32), ...earthHouse(-0.78, -0.86, 0.34, 0.4, 0.34, EARTH_PALE), ...earthHouse(0.82, -0.06, 0.34, 0.34, 0.32, EARTH_PALE), ...earthHouse(0.84, -0.46, 0.32, 0.3, 0.28), ...earthHouse(-0.8, 0.76, 0.34, 0.3, 0.26, EARTH_PALE), ...granary(-0.52, 0.0), ...granary(-0.34, 0.12, 0.85), ...granary(0.52, -0.12, 0.95), ...tree(0.42, 0.24, 1.15, '#5f8240'), ...baobab(-0.34, -0.3, 0.8),
  // The dye pits, blue cloth on the lines.
  bed(-0.74, 0.34, 0.6, 0.44, '#d9ab78', 0.012), ...[-0.94, -0.74, -0.54].flatMap((x, i) => [0.24, 0.44].flatMap((z, k) => [turned([[0.075, 0], [0.07, 0.03]], '#d8c3a0', x, COURT, z, { sides: 10 }), turned([[0.054, 0], [0.054, 0.034]], (i + k) % 3 === 0 ? '#4b6fb0' : INDIGO, x, COURT, z, { sides: 10 })])), ...pair((s) => [box(0.014, 0.24, 0.014, LOG_DARK, -0.74 + s * 0.27, COURT, 0.57)]), box(0.56, 0.008, 0.008, LOG_DARK, -0.74, COURT + 0.23, 0.57), ...along(4, 0.5, (x, i) => [box(0.1, 0.16, 0.01, i % 2 === 0 ? INDIGO : '#5f86c4', -0.74 + x, COURT + 0.07, 0.57)]),
  // The hill where iron was first smelted here, its furnaces smoking; the market inside the gate.
  turned([[0.34, 0], [0.3, 0.2], [0.23, 0.34], [0.19, 0.36]], '#a9774d', 0.84, COURT, -0.92, { sides: 12 }), turned([[0.2, 0], [0.17, 0.02]], '#8fa255', 0.84, COURT + 0.36, -0.92, { sides: 12 }), ...([[0.8, -0.96], [0.93, -0.86]] as const).map(([x, z]): Part => ({ ...turned([[0.06, 0], [0.045, 0.12], [0.03, 0.16]], '#7d4a30', x, COURT + 0.36, z, { sides: 9 }), smoke: true })), box(0.03, 0.03, 0.02, '#ff9a3c', 0.93, COURT + 0.37, -0.808),
  ...stall(0.56, 0.56, 0.26, '#d9822b', -8), ...stall(0.86, 0.68, 0.24, '#e9dcc0', 6), ...awning(0.84, 0.38, 0.26, 0.16, 0.2, COURT, '#e9dcc0'), sack(0.36, 0.62, COURT, '#e3d3ab', 0.6), sack(0.44, 0.7, COURT, '#c98a5a', 0.6), ...crate(0.7, 0.44, COURT, 0.08),
  ...camel(0.12, 0.44, 100, 0.95), ...person(-0.1, 0.62, INDIGO, COURT, '#6b4a35'), ...person(0.24, 0.62, '#f1ead9', COURT, '#6b4a35'), ...person(-0.4, 0.5, '#5f86c4', COURT, '#6b4a35'), ...person(-0.12, -0.24, '#f1ead9', COURT, '#6b4a35'), ...person(0.18, 0.0, '#8a3a2a', COURT, '#6b4a35'),
];
