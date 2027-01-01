/**
 * The Great Works of China and Japan (decision 0092), each drawn from the
 * outline of the place it is named after, whole and in its best days.
 */
import type { Part } from './asset-recipes.js';
import { GLOW, GREY_DARK, MARBLE, MARBLE_DARK, WATER } from './civic-parts.js';
import { LAWN, balustrade, globe, group } from './discovery-parts.js';
import { BLACKWOOD, COURT, GOLD, LOG, LOG_DARK, TILE_GREY, VERMILION, WHITEWASH, beast, box, gable, lantern, lanternStone, pair, pine, sweep, taper, turned } from './hero-hall-recipes.js';
import { along, bed, carpet, drape, faces, grounds, hoop, pane, stairs, tree, wall } from './great-work-parts.js';

const TILE_DARK = '#3e444c';
const LOESS = '#d6b482';
const LOESS_DARK = '#b18e5f';
const DESERT = '#d9c08c';
const GLAZE = '#e0a52e';
const GLAZE_DARK = '#b97c22';
const REDWOOD = '#b23a2a';
const CITY_BRICK = '#8d8f8c';
const CITY_BRICK_DARK = '#73756f';
const BRONZE = '#a07f3c';
const BRONZE_DARK = '#7a6233';
const HERON = '#c4cdd2';
const HERON_EDGE = '#f4f3ee';
const FOOTING = '#a39d90';
const FOOTING_DARK = '#8a8478';
const VERDIGRIS = '#5c9a86';
const VERDIGRIS_DARK = '#45786a';
const SOOT = '#2f3236';
const BARK = '#77604b';
const MOSS = '#86a35c';

/** A roof whose eaves curve up at the corners, from `w` by `d` to `top`, `h` tall: a sheet on each side, its edge and the ridges of its hips. */
function flared(x: number, z: number, w: number, d: number, h: number, y: number, color: string, edge: string, top: readonly [number, number], lift = 0.08): Part[] {
  const cuts = [-1, -0.8, -0.45, 0, 0.45, 0.8, 1];
  const up = (t: number): number => lift * Math.abs(t) ** 3;
  return [
    box(w * 0.9, 0.03, d * 0.9, edge, x, y - 0.012, z),
    ...faces(x, z, 0, 0, y, (_len, side) => {
      const [half, deep, topHalf, topDeep] = side % 2 === 1 ? [d / 2, w / 2, top[1] / 2, top[0] / 2] : [w / 2, d / 2, top[0] / 2, top[1] / 2];
      const low = cuts.map((t) => [t * half!, up(t), deep!] as const), high = cuts.map((t) => [t * topHalf!, h, topDeep!] as const);
      const mid = cuts.map((t) => [t * (half! * 0.52 + topHalf! * 0.48), h * 0.36 + up(t) * 0.3, deep! * 0.52 + topDeep! * 0.48] as const);
      return [{ loft: [low, mid, high], color, p: [0, 0, 0] } as Part, { loft: [low.map(([px, py, pz]) => [px, py - 0.035, pz] as const), low], color: edge, p: [0, 0, 0.001] } as Part];
    }),
    ...pair((s) => pair((t) => {
      const x0 = (s * w) / 2, z0 = (t * d) / 2, x1 = (s * top[0]) / 2, z1 = (t * top[1]) / 2;
      const len = Math.hypot(x1 - x0, z1 - z0), ry = (Math.atan2(x0 - x1, z0 - z1) * 180) / Math.PI, tilt = (Math.atan2(h - lift, len) * 180) / Math.PI;
      return [box(0.035, 0.035, Math.hypot(len, h - lift), edge, x + (x0 + x1) / 2, y + (h + lift) / 2 + 0.006, z + (z0 + z1) / 2, { ry, rx: tilt }), taper(0.04, 0.04, 0.012, 0.012, 0.1, edge, x + x0, y + lift - 0.01, z + z0, { ry, rx: 28 })];
    })),
  ];
}
/** A hip-and-gable roof: a flared skirt, and on it a gable whose ridge runs along x, its ends in their own colour. */
const irimoya = (x: number, z: number, w: number, d: number, h: number, y: number, color: string, edge: string, ends: string, ry = 0): Part[] => group([
  ...flared(0, 0, w, d, h * 0.42, 0, color, edge, [w * 0.72, d * 0.56], 0.05), gable(w * 0.76, h * 0.6, d * 0.58, color, 0, h * 0.41, 0), gable(w * 0.775, h * 0.46, d * 0.4, ends, 0, h * 0.43, 0), box(w * 0.78, 0.05, 0.06, edge, 0, h * 0.99, 0), ...pair((s) => [box(0.05, 0.1, 0.07, edge, s * w * 0.385, h * 0.99, 0)]),
], x, y, z, ry);
/** A small gable set in a roof's slope, its white face toward the camera. */
const chidori = (x: number, y: number, z: number, w: number, h: number, color: string, face: string = WHITEWASH): Part[] => [gable(0.34, h, w, color, x, y, z - 0.13, { ry: 90 }), gable(0.35, h * 0.72, w * 0.72, face, x, y + 0.006, z - 0.13, { ry: 90 }), box(0.03, 0.03, 0.03, GOLD, x, y + h * 0.36, z + 0.05)];
/** A bank of stones that curves up like a fan: the footing of a castle. */
const footing = (x: number, z: number, w: number, d: number, h: number, base = COURT, inset = 0.17, color: string = FOOTING): Part[] => [
  taper(w, d, w - inset * 1.3, d - inset * 1.3, h * 0.45, color, x, base, z), taper(w - inset * 1.3, d - inset * 1.3, w - inset * 2, d - inset * 2, h * 0.55, color, x, base + h * 0.45, z),
  ...faces(x, z, w - inset * 1.1, d - inset * 1.1, base, (len, side) => along(Math.max(2, Math.round(len / 0.3)), len * 0.92, (px, i) => [box(0.12, 0.07, 0.03, (i + side) % 2 ? FOOTING_DARK : '#b6b0a2', px, h * (0.18 + ((i * 7) % 5) * 0.13), 0.035 - h * (((i * 7) % 5) * 0.02), { rx: -10 })])),
];
/** A cherry in blossom. */
const cherry = (x: number, z: number, s = 1, base = COURT): Part[] => [box(0.05 * s, 0.3 * s, 0.05 * s, LOG_DARK, x, base, z, { rz: 6 }), ...([[-0.07, 0.24, 0.02, 0.16], [0.09, 0.28, 0.05, 0.14], [0, 0.37, -0.05, 0.15]] as const).map(([dx, dy, dz, r], i) => turned([[r * 0.4 * s, 0], [r * s, r * 0.6 * s], [r * 0.8 * s, r * 1.2 * s], [0, r * 1.6 * s]], i === 1 ? '#f6cdd8' : '#efb3c4', x + dx * s, base + dy * s, z + dz * s, { sides: 7 }))];
/** A garden pine: pads of green on a leaning trunk. */
const niwaki = (x: number, z: number, s = 1, base = COURT): Part[] => [box(0.04 * s, 0.36 * s, 0.04 * s, BARK, x, base, z, { rz: 14 }), ...([[-0.02, 0.18, 0.09, 0.12], [-0.14, 0.27, -0.03, 0.13], [-0.06, 0.38, 0, 0.11]] as const).map(([dx, dy, dz, r]) => turned([[r * 0.7 * s, 0], [r * s, 0.03 * s], [r * 0.6 * s, 0.075 * s], [0, 0.09 * s]], '#44704a', x + dx * s, base + dy * s, z + dz * s, { sides: 8 }))];
const rock = (x: number, z: number, s = 1, base = COURT): Part => turned([[0.09 * s, 0], [0.1 * s, 0.05 * s], [0.05 * s, 0.14 * s], [0, 0.16 * s]], '#8f918c', x, base, z, { sides: 5, ry: x * 97 });

/* -------------------------------------------------------------------- China */

/** A gate tower of the pass: storeys of red posts under grey upturned roofs. */
const gateTower = (x: number, z: number, w: number, d: number, y: number, storeys: number): Part[] => Array.from({ length: storeys }, (_, i): Part[] => {
  const k = 1 - i * 0.17, fw = w * k, fd = d * k, h = 0.3 - i * 0.02, base = y + i * 0.44;
  return [
    box(fw * 0.8, h, fd * 0.72, i === 0 ? REDWOOD : '#c9553c', x, base, z), ...faces(x, z, fw * 0.8, fd * 0.72, base, (len) => along(Math.max(1, Math.round(len / 0.17)), len * 0.92, (px) => pane(px, 0.06, 0, 0.09, h * 0.55, i === 1 ? GLOW : '#4a2f22', GOLD))),
    ...along(5 - i, fw, (px) => pair((s) => [box(0.04, h, 0.04, VERMILION, x + px, base, z + s * fd * 0.46)])), box(fw * 1.02, 0.05, fd * 1.04, '#3f7d6a', x, base + h - 0.045, z), ...pair((s) => (i === 0 ? [] : [box(fw * 1.02, 0.06, 0.025, VERMILION, x, base, z + s * fd * 0.5)])),
    ...(i === storeys - 1 ? irimoya(x, z, fw + 0.4, fd + 0.38, 0.42, base + h, TILE_GREY, TILE_DARK, REDWOOD) : flared(x, z, fw + 0.36, fd + 0.34, 0.15, base + h, TILE_GREY, TILE_DARK, [fw * 0.84, fd * 0.8], 0.07)),
  ];
}).flat();
/** A camel of the caravan with its packs. */
const camel = (x: number, z: number, ry: number, pack: string): Part[] => group([
  box(0.13, 0.14, 0.32, '#b98a55', 0, 0.2, 0), ...[-0.07, 0.08].map((dz) => taper(0.1, 0.1, 0.04, 0.04, 0.09, '#a87a48', 0, 0.33, dz)), box(0.07, 0.2, 0.07, '#b98a55', 0, 0.24, 0.2, { rx: 24 }), box(0.06, 0.07, 0.15, '#b98a55', 0, 0.42, 0.3), ...pair((s) => [box(0.1, 0.13, 0.17, pack, s * 0.1, 0.19, 0), box(0.035, 0.21, 0.035, '#a87a48', s * 0.04, 0, 0.13), box(0.035, 0.21, 0.035, '#a87a48', s * 0.04, 0, -0.13)]),
], x, COURT, z, ry, 0.9);

/** The pass at the end of the wall: a fort within walls, towers over its gates, and the wall running off both sides. */
const JIAYUGUAN: Part[] = [
  ...grounds(DESERT, LOESS_DARK), ...carpet(1.36, 2.42, 0.44), bed(0, -0.6, 2.4, 2.4, '#c9ab76', 0.012),
  // The long wall across the front, beyond the paving's edge on both sides, with its beacon towers.
  ...pair((s) => [
    ...wall(s * 0.55, 1.12, s * 2.44, 1.12, 0.66, 0.26, LOESS, { merlon: LOESS }), ...[0.9, 1.3, 1.66].map((x) => box(0.05, 0.6, 0.3, LOESS_DARK, s * x, COURT, 1.12)),
    taper(0.62, 0.56, 0.5, 0.46, 1.02, LOESS, s * 2.08, COURT, 1.12), ...faces(s * 2.08, 1.12, 0.52, 0.48, COURT + 1.02, (len) => along(3, len, (x) => [box(0.1, 0.09, 0.05, LOESS, x, 0, -0.02)])), box(0.2, 0.16, 0.18, REDWOOD, s * 2.08, COURT + 1.02, 1.12), ...sweep(0.36, 0.32, 0.16, TILE_GREY, TILE_DARK, s * 2.08, COURT + 1.18, 1.12), ...drape(s * 2.08, COURT + 0.4, 1.39, 0.18, 0.4),
  ]),
  taper(1.36, 0.6, 1.26, 0.5, 0.72, LOESS, 0, COURT, 1.12), ...faces(0, 1.12, 1.24, 0.5, COURT + 0.72, (len) => along(Math.round(len / 0.17), len, (x) => [box(0.09, 0.08, 0.04, LOESS, x, 0, -0.02)])), taper(0.42, 0.08, 0.4, 0.06, 0.52, CITY_BRICK, 0, COURT, 1.4), ...drawnGate(0, COURT, 1.435, 0.26, 0.42), box(0.34, 0.09, 0.03, GOLD, 0, COURT + 0.55, 1.4), box(0.28, 0.05, 0.036, '#2f4f6e', 0, COURT + 0.57, 1.4), ...gateTower(0, 1.12, 0.94, 0.44, COURT + 0.72, 3),
  // The inner fort: high walls, a tower over the far gate, houses of brick on the corners.
  ...pair((s) => [
    ...wall(s * 0.4, 0.34, s * 1.3, 0.34, 0.86, 0.24, LOESS, { merlon: LOESS }), ...wall(s * 1.3, 0.34, s * 1.3, -2.0, 0.86, 0.24, LOESS, { merlon: LOESS }), ...wall(s * 0.4, -2.0, s * 1.3, -2.0, 0.86, 0.24, LOESS, { merlon: LOESS }),
    ...[0.34, -2.0].flatMap((z) => [taper(0.52, 0.52, 0.46, 0.46, 0.92, LOESS, s * 1.3, COURT, z), box(0.4, 0.28, 0.4, CITY_BRICK, s * 1.3, COURT + 0.92, z), ...faces(s * 1.3, z, 0.4, 0.4, COURT + 0.92, (len) => [...along(2, len, (x) => pane(x, 0.09, 0, 0.06, 0.09)), ...along(3, len, (x) => [box(0.08, 0.07, 0.04, CITY_BRICK, x, 0.28, -0.02)])])]),
    ...[-0.35, -0.85, -1.35].map((z) => box(0.28, 0.8, 0.06, LOESS_DARK, s * 1.3, COURT, z)), ...wall(s * 1.84, 0.98, s * 1.84, -2.3, 0.34, 0.1, LOESS_DARK, { merlon: LOESS_DARK }), ...wall(0, -2.32, s * 1.84, -2.32, 0.34, 0.1, LOESS_DARK, { merlon: LOESS_DARK }),
  ]),
  ...[0.34, -2.0].flatMap((z) => [taper(0.98, 0.42, 0.9, 0.34, 0.9, LOESS, 0, COURT, z), ...drawnGate(0, COURT, z + 0.2, 0.26, 0.42), ...gateTower(0, z, 0.8, 0.38, COURT + 0.9, z > 0 ? 2 : 3)]),
  // Inside: the commander's hall, the well, the garrison's tents of cloth.
  box(0.8, 0.07, 0.5, MARBLE_DARK, 0, COURT, -1.14), box(0.62, 0.26, 0.34, REDWOOD, 0, COURT + 0.07, -1.14), ...along(4, 0.72, (x) => [box(0.035, 0.26, 0.035, VERMILION, x, COURT + 0.07, -0.93)]), ...irimoya(0, -1.14, 0.94, 0.62, 0.32, COURT + 0.33, TILE_GREY, TILE_DARK, REDWOOD), ...pair((s) => [taper(0.3, 0.3, 0.04, 0.04, 0.24, '#e9dfc6', s * 0.72, COURT, -0.62), taper(0.3, 0.3, 0.04, 0.04, 0.24, '#e9dfc6', s * 0.72, COURT, -1.12), box(0.02, 0.62, 0.02, LOG_DARK, s * 0.3, COURT, -0.3), box(0.16, 0.2, 0.014, '#ffffff', s * 0.3 + 0.09, COURT + 0.4, -0.3, { team: true })]),
  // The caravan at the gate, and thorn on the sand.
  ...camel(-0.74, 1.76, 62, '#a5432f'), ...camel(-1.24, 1.96, 72, '#3f6f8f'), ...camel(-1.76, 2.08, 80, '#8a6a3a'), box(0.09, 0.2, 0.08, '#4f6f9e', -0.46, COURT, 1.66), turned([[0.045, 0], [0.04, 0.06], [0, 0.08]], '#d9a77a', -0.46, COURT + 0.2, 1.66, { sides: 6 }), turned([[0.09, 0], [0, 0.05]], '#d9c48a', -0.46, COURT + 0.26, 1.66, { sides: 7 }),
  ...([[0.9, 1.86, 0.8], [1.5, 2.12, 1], [2.1, 1.8, 0.8], [-2.2, 0.4, 0.8], [2.18, -0.2, 0.7], [-2.16, -1.4, 0.9], [2.2, -1.9, 0.8]] as const).map(([x, z, s]) => turned([[0.05 * s, 0], [0.12 * s, 0.06 * s], [0.04 * s, 0.14 * s]], '#93a062', x, COURT, z, { sides: 6 })), rock(1.2, 1.66, 1.1), rock(-2.1, 1.7, 0.9),
];
/** A gate's arch: the dark way through and its two leaves standing open. */
function drawnGate(x: number, y: number, z: number, w: number, h: number): Part[] { return [box(w, h - w / 2, 0.03, '#3b2a20', x, y, z), turned([[w / 2, 0], [w / 2, 0.03]], '#3b2a20', x, y + h - w / 2, z - 0.015, { rx: 90, sides: 12 }), ...pair((s) => [box(0.02, h - w / 2, 0.13, REDWOOD, x + s * w * 0.52, y, z + 0.06, { ry: s * 24 })])]; }

/** A bronze crane, its neck stretched. */
const crane = (x: number, z: number, ry: number, color: string = BRONZE): Part[] => group([box(0.02, 0.24, 0.02, color, -0.025, 0, 0), box(0.02, 0.24, 0.02, color, 0.025, 0, 0.01), turned([[0, 0], [0.06, 0.05], [0.07, 0.16], [0.03, 0.26], [0, 0.29]], color, 0, 0.26, -0.14, { rx: 72, sides: 7 }), box(0.03, 0.2, 0.03, color, 0, 0.32, 0.13, { rx: 12 }), box(0.035, 0.035, 0.07, color, 0, 0.51, 0.18), taper(0.018, 0.018, 0.004, 0.004, 0.11, color, 0, 0.53, 0.21, { rx: 84 })], x, COURT, z, ry);
/** A long gallery at a garden's side, open to the front. */
const corridor = (x: number, z: number, len: number): Part[] => group([box(len, 0.06, 0.4, MARBLE, 0, 0, 0), box(len - 0.08, 0.32, 0.04, WHITEWASH, 0, 0.06, -0.13), ...along(Math.round(len / 0.3), len - 0.04, (px) => [box(0.035, 0.32, 0.035, VERMILION, px, 0.06, 0.13)]), taper(len + 0.14, 0.56, len + 0.02, 0.05, 0.2, GLAZE, 0, 0.38, 0), box(len + 0.06, 0.04, 0.05, GLAZE_DARK, 0, 0.57, 0)], x, COURT, z, x > 0 ? -90 : 90);

/** Five storeys of golden roofs, their corners swept up like wings, on a white terrace. */
const YELLOW_CRANE_TOWER: Part[] = [
  ...grounds('#dbd2bd', GREY_DARK), ...pair((s) => [bed(s * 1.42, 1.62, 1.7, 1.36, LAWN, 0.02), bed(s * 2.14, -0.6, 0.5, 3.0, LAWN, 0.02)]), ...carpet(0.96, 2.42, 0.44),
  // Two terraces edged with white rails, the stair between them.
  box(3.5, 0.17, 3.0, MARBLE_DARK, 0, COURT, -0.78), box(3.56, 0.035, 3.06, MARBLE, 0, COURT + 0.15, -0.78), box(2.8, 0.36, 2.44, MARBLE_DARK, 0, COURT, -0.82), box(2.86, 0.035, 2.5, MARBLE, 0, COURT + 0.34, -0.82), ...stairs(0, 0.38, 0.66, COURT + 0.36, 0.62, 7, MARBLE), ...pair((s) => [box(0.07, 0.1, 0.72, WHITEWASH, s * 0.36, COURT + 0.14, 0.7, { rx: 29 }), ...balustrade(s * 0.92, 0.4, 0.98, COURT + 0.37), ...balustrade(s * 1.1, 0.7, 1.26, COURT + 0.18), ...balustrade(s * 1.4, -0.82, 2.36, COURT + 0.37, 90), ...balustrade(s * 1.74, -0.78, 2.9, COURT + 0.18, 90)]),
  // The tower: red posts, lit windows, five roofs.
  ...[0, 1, 2, 3, 4].flatMap((i): Part[] => {
    const w = 1.7 - i * 0.2, h = 0.42, y = COURT + 0.37 + i * 0.57, last = i === 4;
    return [
      box(w * 0.8, h + 0.04, w * 0.8, '#ead9ae', 0, y, -0.82), ...faces(0, -0.82, w * 0.8, w * 0.8, y, (len, side) => along(3, len, (x, k) => pane(x, i === 0 && k === 1 ? 0 : 0.05, 0, 0.15, h * (i === 0 && k === 1 ? 0.82 : 0.6), i === 0 && k === 1 && side === 0 ? '#4a2a1e' : (i + k + side) % 3 === 0 ? GLOW : '#7a3526', REDWOOD))),
      ...faces(0, -0.82, w, w, y, (len) => [...along(4, len * 1.3, (x) => (Math.abs(x) > len / 2 ? [] : [box(0.045, h + 0.02, 0.045, REDWOOD, x, 0, -0.025)])), ...pair((s) => [box(0.05, h + 0.02, 0.05, REDWOOD, s * (len / 2 - 0.02), 0, -0.02)]), ...(i > 0 ? [box(len, 0.022, 0.022, REDWOOD, 0, 0.1, 0), box(len, 0.03, 0.03, REDWOOD, 0, 0, 0)] : [])]),
      box(w + 0.05, 0.055, w + 0.05, '#3a7a6a', 0, y + h - 0.02, -0.82), ...flared(0, -0.82, w + 0.46, w + 0.46, last ? 0.5 : 0.14, y + h + 0.02, GLAZE, GLAZE_DARK, last ? [0.16, 0.16] : [w * 0.78, w * 0.78], 0.15),
      // A small gable breaks each side of a roof.
      ...faces(0, -0.82, w + 0.22, w + 0.22, y + h + 0.05, () => [gable(0.34, 0.2 - i * 0.012, 0.44 - i * 0.03, GLAZE, 0, 0, -0.12, { ry: 90 }), gable(0.35, 0.14 - i * 0.008, 0.31 - i * 0.02, REDWOOD, 0, 0.004, -0.12, { ry: 90 }), box(0.04, 0.05, 0.36, GLAZE_DARK, 0, 0.18 - i * 0.012, -0.12)]),
      ...(i === 2 ? [box(0.4, 0.14, 0.03, GOLD, 0, y + h - 0.12, -0.82 + w / 2 + 0.03), box(0.34, 0.09, 0.036, '#27405e', 0, y + h - 0.095, -0.82 + w / 2 + 0.03)] : []),
    ];
  }),
  turned([[0.1, 0], [0.13, 0.05], [0.06, 0.12], [0.1, 0.2], [0.04, 0.29], [0.012, 0.46]], GOLD, 0, COURT + 3.58, -0.82, { sides: 10 }),
  // The garden: galleries at both sides, the gate of three ways, the two cranes, pines and rocks.
  ...pair((s) => [
    ...corridor(s * 2.06, 0.9, 1.7), taper(0.32, 0.32, 0.26, 0.26, 0.09, GREY_DARK, s * 0.72, COURT, 1.42), ...group(crane(0, 0, -s * 30), s * 0.72, 0.09, 1.42, 0, 1.15), box(0.055, 0.8, 0.055, REDWOOD, s * 0.3, COURT, 2.02), box(0.055, 0.58, 0.055, REDWOOD, s * 0.72, COURT, 2.02), ...sweep(0.56, 0.26, 0.15, GLAZE, GLAZE_DARK, s * 0.56, COURT + 0.6, 2.02), box(0.46, 0.08, 0.05, '#3a7a6a', s * 0.54, COURT + 0.5, 2.02),
    ...pine(s * 1.2, 2.1, 0.95), ...pine(s * 1.5, 1.24, 0.8), ...pine(s * 2.2, -1.96, 1), ...pine(s * 2.2, -0.7, 0.85), rock(s * 1.3, 1.62, 1.3), rock(s * 1.46, 1.72, 0.9), ...lanternStone(s * 0.5, 1.12), ...lantern(s * 0.5, COURT + 0.42, -0.02),
    box(0.024, 0.9, 0.024, LOG_DARK, s * 0.98, COURT + 0.36, 0.3), box(0.18, 0.52, 0.016, '#ffffff', s * 0.98, COURT + 0.68, 0.32, { team: true }), box(0.22, 0.024, 0.03, GOLD, s * 0.98, COURT + 1.2, 0.31),
  ]),
  box(0.68, 0.1, 0.06, '#3a7a6a', 0, COURT + 0.7, 2.02), ...sweep(0.86, 0.34, 0.2, GLAZE, GLAZE_DARK, 0, COURT + 0.8, 2.02),
];

/** Bronze legs, a dragon wound on each: the stand of an instrument on its block of marble. */
const stand = (r: number, h: number): Part[] => [taper(r * 2.1, r * 2.1, r * 1.9, r * 1.9, 0.09, MARBLE, 0, 0, 0), ...pair((s) => pair((t) => [box(0.035, h, 0.035, BRONZE_DARK, s * r * 0.8, 0.09, t * r * 0.8, { rz: -s * 7 }), turned([[0, 0], [0.032, 0.03], [0, 0.07]], BRONZE, s * r * 0.86, 0.09 + h * 0.55, t * r * 0.8, { sides: 5 })])), box(r * 1.8, 0.03, r * 1.8, BRONZE_DARK, 0, 0.09 + h - 0.02, 0)];
const INSTRUMENTS = {
  /** Rings within rings: the sky's circles. */
  armillary: (r: number): Part[] => [...stand(r * 0.8, 0.12), box(0.05, 0.1, 0.05, BRONZE_DARK, 0, 0.2, 0), hoop(0, 0.24 + r, 0, r, 0.035, BRONZE, { rx: 90 }), hoop(0, 0.24 + r, 0, r * 0.98, 0.035, BRONZE), hoop(0, 0.24 + r, 0, r * 0.94, 0.03, GOLD, { rx: 58, ry: 40 }), hoop(0, 0.24 + r, 0, r * 0.7, 0.028, BRONZE, { rx: 90, ry: 60 }), hoop(0, 0.24 + r, 0, r * 0.66, 0.026, GOLD, { rx: 28 }), box(0.018, r * 2, 0.018, BRONZE_DARK, 0, 0.24, 0, { rx: 0 }), turned([[0, 0], [0.05, 0.04], [0, 0.09]], GOLD, 0, 0.2 + r, 0, { sides: 7 })],
  /** A quarter circle standing on its edge. */
  quadrant: (r: number): Part[] => { const arc = Array.from({ length: 10 }, (_, i) => [Math.cos((i * Math.PI) / 18) * r, Math.sin((i * Math.PI) / 18) * r] as const); return [...stand(r * 0.5, 0.1), ...pair((s) => [{ loft: [[...(s > 0 ? arc : [...arc].reverse()).map(([a, b]) => [a - r * 0.5, 0.22 + b, 0.016 * s] as const), [-r * 0.5, 0.22, 0.016 * s] as const]], cap: true, color: BRONZE } as Part]), ...arc.slice(0, -1).map(([a, b], i) => box(0.035, 0.03, (Math.PI / 18) * r * 1.1, GOLD, a - r * 0.5, 0.21 + b, 0, { ry: 90, rz: 0, rx: 0 + i * 0 })), box(0.03, r * 1.06, 0.045, BRONZE_DARK, -r * 0.5, 0.2, 0), box(r * 1.06, 0.03, 0.045, BRONZE_DARK, 0, 0.2, 0)]; },
  /** A circle lying level with a sighting frame above it. */
  horizon: (r: number): Part[] => [...stand(r * 0.6, 0.08), hoop(0, 0.24, 0, r, 0.05, BRONZE), box(r * 1.9, 0.024, 0.03, BRONZE, 0, 0.23, 0), box(0.03, 0.024, r * 1.9, BRONZE, 0, 0.23, 0), ...pair((s) => [box(0.028, r * 1.7, 0.028, BRONZE_DARK, s * r * 0.42, 0.24, 0, { rz: s * 14 })]), turned([[0, 0], [0.045, 0.04], [0, 0.09]], GOLD, 0, 0.24 + r * 1.62, 0, { sides: 7 })],
  /** A sixth of a circle on a tall column, tipped to the stars. */
  sextant: (r: number): Part[] => { const arc = Array.from({ length: 7 }, (_, i) => { const a = ((i * 10 - 30) * Math.PI) / 180; return [Math.sin(a) * r, Math.cos(a) * r] as const; }); return [taper(r * 1.2, r * 1.2, r, r, 0.09, MARBLE, 0, 0, 0), turned([[0.07, 0], [0.035, 0.08], [0.03, 0.42]], BRONZE_DARK, 0, 0.09, 0, { sides: 8 }), ...group([...pair((s) => [{ loft: [[[0, -r * 0.35, 0.014 * s] as const, ...(s > 0 ? [...arc].reverse() : arc).map(([a, b]) => [a, b - r * 0.35, 0.014 * s] as const)]], cap: true, color: BRONZE } as Part]), ...arc.map(([a, b]) => box(r * 0.2, 0.035, 0.04, GOLD, a, b - r * 0.36, 0)), box(0.03, r * 1.02, 0.04, BRONZE_DARK, 0, -r * 0.35, 0)].map((p): Part => ({ ...p, rz: -24 })), 0, 0.56, 0, 18)]; },
} as const;

/** A high brick platform under the open sky, and on it the great bronze instruments. */
const BEIJING_OBSERVATORY: Part[] = [
  ...grounds('#cfc7b2', GREY_DARK), ...pair((s) => bed2(s)), ...carpet(0.96, 2.42, 0.44),
  // The platform: grey city brick in courses, battlements, the gate of the old wall through it.
  taper(3.5, 2.9, 3.32, 2.72, 1.26, CITY_BRICK, -0.42, COURT, -0.86), ...[0.2, 0.44, 0.68, 0.92].map((y) => taper(3.51 - y * 0.143, 2.91 - y * 0.143, 3.5 - y * 0.143, 2.9 - y * 0.143, 0.022, CITY_BRICK_DARK, -0.42, COURT + y, -0.86)), box(3.4, 0.05, 2.8, MARBLE_DARK, -0.42, COURT + 1.24, -0.86), box(3.24, 0.05, 2.64, '#bdb6a4', -0.42, COURT + 1.255, -0.86),
  ...faces(-0.42, -0.86, 3.32, 2.72, COURT + 1.28, (len, side) => (side === 1 ? along(9, len * 0.62, (x) => [box(0.17, 0.15, 0.07, CITY_BRICK, x - len * 0.18, 0, -0.035)]) : along(Math.round(len / 0.27), len, (x) => [box(0.17, 0.15, 0.07, CITY_BRICK, x, 0, -0.035), box(0.045, 0.045, 0.075, '#3c3f40', x, 0.05, -0.035)]))),
  taper(0.72, 0.1, 0.68, 0.08, 0.86, MARBLE_DARK, 0, COURT, 0.55), ...drawnGate(0, COURT, 0.605, 0.4, 0.68), box(0.5, 0.13, 0.03, GOLD, 0, COURT + 0.71, 0.6), box(0.43, 0.08, 0.036, '#27405e', 0, COURT + 0.735, 0.6), ...pair((s) => [...drape(s * 0.86, COURT + 0.4, 0.55, 0.26, 0.6), ...beast(s * 0.5, 0.86, '#b9b2a2')]),
  // The stair up its flank.
  ...Array.from({ length: 12 }, (_, i) => box(0.62, 0.105 * (i + 1), 0.21, i % 2 ? MARBLE_DARK : '#bdb6a4', 1.66, COURT, 0.94 - i * 0.2)), box(0.62, 1.26, 0.72, CITY_BRICK, 1.66, COURT, -1.86), box(0.62, 0.03, 0.72, MARBLE_DARK, 1.66, COURT + 1.26, -1.86), box(0.1, 0.24, 2.76, CITY_BRICK, 1.98, COURT + 0.58, -0.2, { rx: 28 }), box(0.1, 0.4, 0.8, CITY_BRICK, 1.98, COURT + 1.02, -1.86),
  // The instruments.
  ...group(INSTRUMENTS.armillary(0.42), -1.62, COURT + 1.3, 0.02, 24), ...group(INSTRUMENTS.quadrant(0.8), -0.98, COURT + 1.3, -1.72, 8), ...group(INSTRUMENTS.horizon(0.32), 0.76, COURT + 1.3, 0.02, 0), ...group(INSTRUMENTS.sextant(0.62), 0.6, COURT + 1.3, -1.7, -14), ...group(INSTRUMENTS.armillary(0.36), -0.36, COURT + 1.3, -0.72, -30), ...group(INSTRUMENTS.horizon(0.27), -1.68, COURT + 1.3, -1.2, 40),
  ...group([...stand(0.26, 0.1), ...globe(0, 0, 0.16, 0.3, false), hoop(0, 0.68, 0, 0.36, 0.04, GOLD), hoop(0, 0.68, 0, 0.36, 0.035, BRONZE, { rx: 90, ry: 90 })], -0.42, COURT + 1.3, 0.06, 0, 0.95),
  // The yard below: the hall of the calendar, a sundial, the gnomon, cypress and pine.
  box(1.2, 0.09, 0.7, MARBLE, 1.68, COURT, 1.62), box(0.94, 0.34, 0.44, REDWOOD, 1.68, COURT + 0.09, 1.56), ...along(5, 1.1, (x) => [box(0.04, 0.34, 0.04, VERMILION, 1.68 + x, COURT + 0.09, 1.86)]), ...along(3, 0.86, (x, i) => pane(1.68 + x, COURT + 0.13, 1.782, 0.17, 0.24, i === 1 ? '#4a2a1e' : GLOW, GOLD)), ...irimoya(1.68, 1.6, 1.42, 0.9, 0.42, COURT + 0.43, TILE_GREY, TILE_DARK, REDWOOD),
  taper(0.3, 0.3, 0.2, 0.2, 0.22, MARBLE, -0.86, COURT, 1.42), turned([[0.17, 0], [0.17, 0.03]], '#efe9db', -0.86, COURT + 0.3, 1.42, { rx: 42, sides: 14 }), box(0.012, 0.012, 0.26, BRONZE_DARK, -0.86, COURT + 0.32, 1.42, { rx: -48 }), box(0.24, 0.09, 0.9, MARBLE, -1.44, COURT, 1.5), box(0.03, 0.62, 0.09, BRONZE, -1.44, COURT + 0.09, 1.12), box(0.05, 0.012, 0.74, WATER, -1.44, COURT + 0.088, 1.56),
  ...pine(-2.1, 1.1, 1.1), ...pine(-2.08, 1.92, 0.9), ...pine(-1.0, 2.12, 0.8), ...tree(0.66, 2.1, 0.7), ...pine(2.2, 0.9, 0.8), ...tree(-1.86, 2.2, 0.6),
];
function bed2(s: 1 | -1): Part[] { return [bed(s * 1.5, 1.6, 1.6, 1.3, LAWN, 0.018)]; }

/* -------------------------------------------------------------------- Japan */

interface Keep { readonly wall: string; readonly low?: string; readonly tile: string; readonly edge: string; readonly end: string; readonly glass?: string }
const WHITE_KEEP: Keep = { wall: '#f7f5ee', tile: HERON, edge: HERON_EDGE, end: WHITEWASH };
const DARK_KEEP: Keep = { wall: SOOT, low: '#3a342d', tile: VERDIGRIS, edge: VERDIGRIS_DARK, end: GOLD, glass: GLOW };
/** A keep, storey on storey: each [width, depth, height], a roof between them and a hip-and-gable roof on top. */
function keep(x: number, z: number, y: number, storeys: readonly (readonly [number, number, number])[], k: Keep, ridge = 0): Part[] {
  const out: Part[] = [];
  let at = y;
  storeys.forEach(([w, d, h], i) => {
    const next = storeys[i + 1];
    out.push(box(w, h + 0.05, d, k.wall, x, at, z), ...(k.low === undefined ? [] : [box(w + 0.02, h * 0.42, d + 0.02, k.low, x, at, z)]));
    out.push(...faces(x, z, w, d, at, (len) => along(Math.max(2, Math.round(len / 0.21)), len * 0.94, (px, n) => pane(px, h * 0.36, 0, 0.075, h * 0.36, k.glass !== undefined && n % 2 === 0 ? k.glass : '#3b4046', k.low === undefined ? '#d9d5c8' : GOLD))));
    if (next) out.push(...flared(x, z, w + 0.24, d + 0.24, 0.15, at + h, k.tile, k.edge, [next[0] * 1.02, next[1] * 1.02], 0.05));
    else out.push(...irimoya(x, z, w + 0.28, d + 0.28, 0.42, at + h, k.tile, k.edge, k.end, ridge));
    at += h + (next ? 0.13 : 0);
  });
  return out;
}
/** A white wall with its loopholes under a coping of tiles. */
const parapet = (x1: number, z1: number, x2: number, z2: number, base: number, k: Keep, h = 0.2): Part[] => {
  const len = Math.hypot(x2 - x1, z2 - z1), ry = (Math.atan2(-(z2 - z1), x2 - x1) * 180) / Math.PI;
  return group([box(len, h, 0.06, k.wall, 0, 0, 0), gable(len + 0.03, 0.07, 0.15, k.tile, 0, h - 0.01, 0), ...along(Math.max(2, Math.round(len / 0.2)), len, (px, i) => pane(px, h * 0.4, 0.03, 0.03, i % 2 ? 0.07 : 0.035, SOOT))], (x1 + x2) / 2, base, (z1 + z2) / 2, ry);
};
/** Gilt fish on both ends of a ridge. */
const shachi = (x: number, y: number, z: number, reach: number, s = 1): Part[] => pair((e) => [taper(0.06 * s, 0.05 * s, 0.03 * s, 0.03 * s, 0.13 * s, GOLD, x + e * reach, y, z, { rz: -e * 14 }), taper(0.03 * s, 0.03 * s, 0.09 * s, 0.02 * s, 0.07 * s, GOLD, x + e * (reach + 0.03 * s), y + 0.12 * s, z, { rz: -e * 14 })]);

/** The white heron: a keep of many roofs with three smaller keeps, on a high curved base above the cherries. */
const HIMEJI_CASTLE: Part[] = [
  ...grounds('#cdc3a8', GREY_DARK), bed(0, 0, 4.66, 4.66, MOSS, 0.012), bed(0, 1.66, 0.72, 1.5, '#ddd0b0', 0.02), ...carpet(1.02, 2.42, 0.42, COURT + 0.018),
  // The lower terrace and its walls, the gate in front.
  ...footing(0, -0.62, 4.3, 3.3, 0.36), ...pair((s) => [...parapet(s * 0.46, 0.86, s * 1.98, 0.86, COURT + 0.36, WHITE_KEEP), ...group(parapet(-1.5, 0, 1.5, 0, 0, WHITE_KEEP), s * 1.98, COURT + 0.36, -0.62, s * 90)]), ...stairs(0, 0.98, 0.6, COURT + 0.34, 0.4, 5, FOOTING), box(0.86, 0.3, 0.3, '#f7f5ee', 0, COURT + 0.34, 0.84), box(0.88, 0.1, 0.32, BLACKWOOD, 0, COURT + 0.34, 0.84), box(0.32, 0.28, 0.33, BLACKWOOD, 0, COURT + 0.34, 0.84), ...irimoya(0, 0.84, 1.12, 0.56, 0.32, COURT + 0.64, HERON, HERON_EDGE, WHITEWASH), ...pair((s) => drape(s * 0.3, COURT + 0.38, 1.0, 0.13, 0.22)),
  // The high base, and on it the four keeps joined by galleries.
  ...footing(0, -0.92, 3.2, 2.4, 0.5, COURT + 0.34, 0.2),
  ...keep(0.52, -1.02, COURT + 0.84, [[1.6, 1.3, 0.42], [1.42, 1.12, 0.36], [1.18, 0.94, 0.34], [0.94, 0.76, 0.32], [0.74, 0.58, 0.34]], WHITE_KEEP), ...chidori(0.52, COURT + 1.3, -0.29, 0.6, 0.26, HERON), ...pair((s) => chidori(0.52 + s * 0.34, COURT + 1.79, -0.38, 0.38, 0.2, HERON)), ...chidori(0.52, COURT + 2.26, -0.46, 0.46, 0.22, HERON), ...shachi(0.52, COURT + 3.52, -1.02, 0.4, 0.9),
  ...keep(-1.06, -0.3, COURT + 0.84, [[0.66, 0.6, 0.3], [0.56, 0.5, 0.25], [0.42, 0.38, 0.22]], WHITE_KEEP, 90), ...keep(-1.1, -1.62, COURT + 0.84, [[0.68, 0.6, 0.3], [0.56, 0.5, 0.25], [0.42, 0.38, 0.22]], WHITE_KEEP), ...keep(0.98, -0.02, COURT + 0.84, [[0.56, 0.46, 0.26], [0.42, 0.36, 0.22]], WHITE_KEEP),
  box(0.4, 0.3, 0.9, '#f7f5ee', -1.1, COURT + 0.84, -0.96), ...group(irimoya(0, 0, 0.92, 0.6, 0.26, 0, HERON, HERON_EDGE, WHITEWASH), -1.1, COURT + 1.14, -0.96, 90), box(0.72, 0.3, 0.34, '#f7f5ee', -0.48, COURT + 0.84, -0.26), ...irimoya(-0.46, -0.26, 0.86, 0.52, 0.24, COURT + 1.14, HERON, HERON_EDGE, WHITEWASH),
  // Corner turrets on the lower terrace, the climbing way between its walls.
  ...pair((s) => keep(s * 1.78, 0.62, COURT + 0.36, [[0.46, 0.42, 0.26], [0.34, 0.3, 0.2]], WHITE_KEEP)), ...parapet(-0.5, 0.42, 0.72, 0.42, COURT + 0.36, WHITE_KEEP, 0.17),
  // Cherries all round, and lanterns by the way.
  ...pair((s) => [...[[0.86, 1.36, 1], [1.42, 1.7, 1.15], [2.02, 1.42, 1], [2.1, 2.14, 1.1], [1.02, 2.12, 0.95]].flatMap(([x, z, k]) => cherry(s * x!, z!, k)), ...lanternStone(s * 0.48, 1.5), ...lanternStone(s * 0.48, 2.2)]), ...cherry(1.62, -0.42, 0.8, COURT + 0.36), ...cherry(-1.72, 0.0, 0.7, COURT + 0.36),
];

/** The dark keep shining with gold, on its great stones between broad moats. */
const OSAKA_CASTLE: Part[] = [
  ...grounds('#cdc3a8', GREY_DARK), bed(0, 0, 4.72, 4.72, WATER, 0.014), box(4.8, 0.13, 0.07, FOOTING, 0, 0, 2.4), box(4.8, 0.13, 0.07, FOOTING, 0, 0, -2.4), box(0.07, 0.13, 4.8, FOOTING, 2.4, 0, 0), box(0.07, 0.13, 4.8, FOOTING, -2.4, 0, 0),
  // The island: walls of huge stones, white-topped, dark turrets at the corners.
  ...footing(0, -0.2, 3.86, 3.66, 0.46, COURT, 0.16), box(3.5, 0.02, 3.3, '#d8ccac', 0, COURT + 0.45, -0.2), box(0.62, 0.36, 0.05, '#b9b3a4', -0.92, COURT + 0.04, 1.6), box(0.5, 0.32, 0.05, '#b9b3a4', 0.98, COURT + 0.06, 1.6),
  ...pair((s) => [...parapet(s * 0.44, 1.4, s * 1.7, 1.4, COURT + 0.46, { ...WHITE_KEEP, tile: VERDIGRIS }), ...group(parapet(-1.6, 0, 1.6, 0, 0, { ...WHITE_KEEP, tile: VERDIGRIS }), s * 1.7, COURT + 0.46, -0.2, s * 90), ...keep(s * 1.52, 1.22, COURT + 0.46, [[0.5, 0.46, 0.28], [0.36, 0.33, 0.22]], DARK_KEEP), ...keep(s * 1.52, -1.62, COURT + 0.46, [[0.5, 0.46, 0.28], [0.36, 0.33, 0.22]], DARK_KEEP)]), ...parapet(1.6, -1.84, -1.6, -1.84, COURT + 0.46, { ...WHITE_KEEP, tile: VERDIGRIS }),
  // The bridge of paradise and the gate.
  ...[-0.3, 0, 0.3].map((t) => box(0.62, 0.05, 0.34, '#c3452f', 0, COURT + 0.1 + (0.3 - Math.abs(t)) * 0.18, 2.06 + t, { rx: t * 32 })), ...pair((s) => [...[-0.42, -0.14, 0.14, 0.42].map((t) => box(0.045, 0.24, 0.045, '#c3452f', s * 0.32, COURT + 0.1 + (0.42 - Math.abs(t)) * 0.16, 2.06 + t)), ...[-0.42, 0.42].map((t) => turned([[0, 0], [0.034, 0.03], [0.02, 0.06], [0, 0.08]], GOLD, s * 0.32, COURT + 0.34, 2.06 + t, { sides: 6 })), ...[-0.24, 0.24].map((t) => box(0.03, 0.03, 0.46, '#c3452f', s * 0.32, COURT + 0.27, 2.06 + t, { rx: t * 26 }))]), ...stairs(0, 1.44, 0.6, COURT + 0.46, 0.3, 4, FOOTING), ...carpet(0.66, 1.42, 0.4, COURT + 0.47),
  box(0.9, 0.34, 0.26, SOOT, 0, COURT + 0.46, 1.4), box(0.34, 0.3, 0.29, '#6a4a2e', 0, COURT + 0.46, 1.4), ...pair((s) => [box(0.05, 0.34, 0.3, GOLD, s * 0.2, COURT + 0.46, 1.4), ...drape(s * 0.33, COURT + 0.5, 1.54, 0.13, 0.24)]), ...irimoya(0, 1.4, 1.16, 0.54, 0.34, COURT + 0.8, VERDIGRIS, VERDIGRIS_DARK, GOLD),
  // The keep: five roofs, gold on black, tigers under the top storey.
  ...footing(0, -0.5, 2.5, 2.14, 0.56, COURT + 0.45, 0.24), ...keep(0, -0.5, COURT + 1.0, [[1.86, 1.5, 0.44], [1.6, 1.28, 0.38], [1.3, 1.04, 0.36], [1.04, 0.84, 0.32], [0.86, 0.7, 0.4]], DARK_KEEP),
  ...pair((s) => [...chidori(s * 0.42, COURT + 1.48, 0.33, 0.5, 0.24, VERDIGRIS, GOLD), ...group(chidori(0, 0, 0, 0.56, 0.26, VERDIGRIS, GOLD), s * 1.0, COURT + 1.48, -0.5, s * 90)]), ...chidori(0, COURT + 1.99, 0.22, 0.62, 0.28, VERDIGRIS, GOLD), ...chidori(0, COURT + 2.48, 0.1, 0.44, 0.2, VERDIGRIS, GOLD), ...shachi(0, COURT + 3.83, -0.5, 0.46, 1.25),
  ...faces(0, -0.5, 0.87, 0.71, COURT + 3.02, (len) => [box(len + 0.04, 0.035, 0.05, GOLD, 0, 0.0, 0), ...pair((s) => tiger(s * len * 0.26, 0.04, s))]), ...faces(0, -0.5, 1.86, 1.5, COURT + 1.0, (len) => [box(len + 0.03, 0.03, 0.03, GOLD, 0, 0.15, 0.004)]),
  // Plum and pine on the island, boats on the moat.
  ...pair((s) => [...niwaki(s * 1.3, 0.7, 1.05, COURT + 0.46), ...cherry(s * 0.92, 0.98, 0.72, COURT + 0.46), ...niwaki(s * 1.44, -0.6, 0.95, COURT + 0.46), ...lanternStone(s * 0.42, 1.02).map((p): Part => ({ ...p, p: [p.p![0], p.p![1] + 0.36, p.p![2]] }))]), ...group([box(0.14, 0.05, 0.42, LOG, 0, 0, 0), taper(0.14, 0.16, 0.05, 0.03, 0.07, LOG, 0, 0.01, 0.22), box(0.1, 0.09, 0.14, '#e8dcc0', 0, 0.05, -0.05)], 1.3, COURT + 0.01, 2.04, 78),
];
/** A crouching tiger in gold leaf on a black panel. */
function tiger(x: number, y: number, s: 1 | -1): Part[] { return [box(0.17, 0.07, 0.03, GOLD, x, y + 0.05, 0), box(0.06, 0.07, 0.036, GOLD, x + s * 0.1, y + 0.09, 0), ...[-0.06, 0.06].map((dx) => box(0.025, 0.06, 0.03, GOLD, x + dx, y, 0)), box(0.09, 0.02, 0.03, GOLD, x - s * 0.11, y + 0.12, 0, { rz: s * 40 })]; }

/** A hall of the palace: raised floor, paper screens, a great brown roof with gold in its gable. */
const palaceHall = (x: number, z: number, w: number, d: number, h: number, ry = 0): Part[] => group([
  box(w + 0.16, 0.08, d + 0.16, LOG, 0, 0, 0), box(w, 0.32, d, '#f3ead2', 0, 0.08, 0), ...faces(0, 0, w, d, 0.08, (len) => [...along(Math.max(2, Math.round(len / 0.2)), len, (px, i) => pane(px, 0.03, 0, 0.14, 0.2, i % 4 === 1 ? GLOW : '#fbf6e6', BLACKWOOD)), ...along(Math.max(2, Math.round(len / 0.4)) + 1, len * 1.16, (px) => (Math.abs(px) > len / 2 + 0.01 ? [] : [box(0.035, 0.32, 0.035, LOG_DARK, px, 0, 0.05)])), box(len, 0.03, 0.02, LOG_DARK, 0, 0.27, 0.01)]),
  ...irimoya(0, 0, w + 0.46, d + 0.46, h, 0.4, '#7b6a5c', '#9a8975', GOLD),
], x, COURT, z, ry);

/** Low palaces linked like geese in flight, golden gables, a garden round its pond, and moats. */
const NIJO_CASTLE: Part[] = [
  ...grounds('#ddd2b6', GREY_DARK), ...pair((s) => [bed(s * 1.42, 2.16, 1.96, 0.42, WATER, 0.02), box(1.98, 0.06, 0.05, FOOTING, s * 1.42, COURT, 1.94)]), bed(-2.2, -0.24, 0.36, 4.3, WATER, 0.02), box(0.05, 0.06, 4.3, FOOTING, -2.0, COURT, -0.24), ...carpet(0.6, 2.42, 0.4),
  // Walls with their turret over the moat, and the great carved gate.
  ...pair((s) => [box(1.62, 0.12, 0.2, FOOTING, s * 1.2, COURT, 1.78), ...parapet(s * 0.44, 1.78, s * 1.98, 1.78, COURT + 0.12, WHITE_KEEP, 0.24)]), box(0.2, 0.12, 3.9, FOOTING, 2.24, COURT, -0.2), ...group(parapet(-1.95, 0, 1.95, 0, 0, WHITE_KEEP, 0.24), 2.24, COURT + 0.12, -0.2, 90), box(0.2, 0.12, 3.9, FOOTING, -1.88, COURT, -0.2), ...group(parapet(-1.95, 0, 1.95, 0, 0, WHITE_KEEP, 0.24), -1.88, COURT + 0.12, -0.2, -90), ...parapet(2.2, -2.24, -1.9, -2.24, COURT + 0.08, WHITE_KEEP, 0.24),
  ...footing(-1.68, 1.66, 0.84, 0.76, 0.3, COURT, 0.08), ...keep(-1.68, 1.66, COURT + 0.3, [[0.64, 0.56, 0.32], [0.46, 0.4, 0.26]], { ...WHITE_KEEP, tile: TILE_GREY, edge: HERON_EDGE }), ...footing(2.04, 1.66, 0.6, 0.6, 0.24, COURT, 0.07), ...keep(2.04, 1.66, COURT + 0.24, [[0.44, 0.44, 0.26], [0.32, 0.32, 0.2]], { ...WHITE_KEEP, tile: TILE_GREY, edge: HERON_EDGE }),
  ...pair((s) => [box(0.09, 0.62, 0.09, BLACKWOOD, s * 0.32, COURT, 1.74), box(0.07, 0.5, 0.07, BLACKWOOD, s * 0.32, COURT, 1.52), box(0.07, 0.5, 0.07, BLACKWOOD, s * 0.32, COURT, 1.96), ...drape(s * 0.56, COURT + 0.1, 1.86, 0.12, 0.24)]), box(0.86, 0.12, 0.12, GOLD, 0, COURT + 0.56, 1.74), box(0.6, 0.1, 0.13, '#3a7a6a', 0, COURT + 0.57, 1.74), ...along(5, 0.56, (x, i) => [turned([[0.03, 0], [0.03, 0.02]], ['#d8527a', '#f0ede4', '#2f6fa8'][i % 3]!, x, COURT + 0.62, 1.802, { rx: 90, sides: 7 })]), ...irimoya(0, 1.74, 1.16, 0.66, 0.4, COURT + 0.68, '#6b5241', '#8a745e', GOLD), ...karahafu(0, COURT + 0.72, 2.07, 0.52),
  // The five halls, each set back from the last.
  ...palaceHall(1.36, 0.78, 1.0, 0.72, 0.62), ...palaceHall(0.86, -0.02, 1.02, 0.72, 0.58), ...palaceHall(0.34, -0.78, 1.0, 0.7, 0.56), ...palaceHall(-0.3, -1.42, 0.92, 0.66, 0.52), ...palaceHall(1.52, -1.16, 0.84, 0.8, 0.54, 90), box(0.5, 0.2, 0.26, '#f3ead2', 1.02, COURT + 0.04, 0.4), box(0.5, 0.2, 0.26, '#f3ead2', 0.5, COURT + 0.04, -0.4), box(0.42, 0.2, 0.26, '#f3ead2', -0.02, COURT + 0.04, -1.08), ...karahafu(1.36, COURT + 0.42, 1.34, 0.5), ...pair((s) => [box(0.05, 0.4, 0.05, LOG_DARK, 1.36 + s * 0.24, COURT, 1.34)]),
  // The garden: a pond with its islands of rock, clipped pines, a waterfall, stones to step on.
  bed(-0.98, 0.18, 1.6, 2.2, MOSS, 0.014), ...([[-0.96, 0.42, 0.56], [-1.26, -0.12, 0.42], [-0.62, 0.02, 0.36], [-1.3, 0.86, 0.32]] as const).map(([x, z, r]) => turned([[r, 0], [r, 0.022]], WATER, x, COURT, z, { sides: 14 })), turned([[0.2, 0], [0.15, 0.06], [0, 0.08]], MOSS, -0.98, COURT + 0.01, 0.32, { sides: 8 }), ...niwaki(-0.94, 0.32, 0.9, COURT + 0.06), ...([[-0.44, 0.44, 1], [-0.56, 0.78, 0.8], [-1.62, 0.3, 1.2], [-1.6, 0.02, 0.8], [-0.94, -0.46, 1.3], [-1.12, -0.52, 1.6], [-1.3, -0.5, 1.1], [-0.36, -0.12, 0.9], [-1.0, 1.12, 0.8], [-1.16, 0.3, 0.7]] as const).map(([x, z, s]) => rock(x, z, s)), box(0.09, 0.2, 0.04, '#e6f4fa', -1.12, COURT + 0.02, -0.4), box(0.14, 0.05, 0.4, '#a9a595', -0.72, COURT + 0.04, 0.3, { ry: 62 }),
  ...niwaki(-1.6, 0.66, 1.1), ...niwaki(-0.42, 1.12, 1), ...niwaki(-1.62, -0.72, 1.15), ...niwaki(-0.96, -0.86, 0.95), ...cherry(-1.5, -1.76, 0.95), ...cherry(1.96, -2.0, 0.8), ...cherry(1.92, 0.2, 0.75), ...lanternStone(-0.36, 1.42), ...lanternStone(0.46, 1.36), ...niwaki(0.6, -1.9, 0.95), ...cherry(-0.2, -2.04, 0.7),
];
/** The flowing gable of a Japanese gate, gilt along its edge. */
function karahafu(x: number, y: number, z: number, w: number): Part[] {
  const line = Array.from({ length: 13 }, (_, i) => { const t = i / 6 - 1; return [-(t * w) / 2, 0.15 * Math.cos((t * Math.PI) / 1) * 0.5 + 0.075 + 0.05 * Math.abs(t) ** 3] as const; });
  return [{ loft: [line.map(([px, py]) => [px, py, -0.3] as const), line.map(([px, py]) => [px, py, 0] as const)], color: '#6b5241', p: [x, y, z] }, { loft: [line.map(([px, py]) => [px, py - 0.045, 0] as const), line.map(([px, py]) => [px, py, 0] as const)].map((row) => [...row].reverse()), color: GOLD, p: [x, y, z + 0.004] }, { loft: [[...line.map(([px, py]) => [px * 0.94, py - 0.045, 0] as const).reverse()]], cap: true, color: '#3a2c22', p: [x, y, z - 0.01] }, turned([[0.035, 0], [0.035, 0.03]], GOLD, x, y + 0.03, z, { rx: 90, sides: 8 })];
}

export const EAST: Readonly<Record<string, readonly Part[]>> = {
  jiayuguan: JIAYUGUAN, yellow_crane_tower: YELLOW_CRANE_TOWER, beijing_observatory: BEIJING_OBSERVATORY,
  himeji_castle: HIMEJI_CASTLE, osaka_castle: OSAKA_CASTLE, nijo_castle: NIJO_CASTLE,
};
