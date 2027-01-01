/**
 * The Great Works of England, France and Germany (decision 0092), each drawn
 * from the outline of the place it is named after, whole and in its best days.
 */
import type { Part } from './asset-recipes.js';
import { GLASS, GLOW, GREY, GREY_DARK, MARBLE, MARBLE_DARK, TRIM, WATER, column } from './civic-parts.js';
import { CHALK, CHALK_DARK, GRAVEL, LAWN, LEAF, LEADEN, PANE, balustrade, clock, cone, dormer, flag, group, lamp } from './discovery-parts.js';
import { COURT, GOLD, LEAD, LOG_DARK, SLATE, TILE_RED, WHITEWASH, box, gable, lilies, pair, taper, turned } from './hero-hall-recipes.js';
import {
  along, arched, around, bed, carpet, crest, crown, drape, faces, figure, fountain, grounds, hip, lancet, pane, range, ribs, stairs, tower, tree, wall,
} from './great-work-parts.js';

const KEEP = '#ece7da';
const RAG = '#b9b2a2';
const RAG_DARK = '#9d9688';
const BRICK_RED = '#a9543f';
const BRICK_DEEP = '#8c4232';
const TUFA = '#efe7d4';
const BLUE_SLATE = '#495f86';
const SANDSTONE = '#dcc89f';
const SANDSTONE_DARK = '#b8a176';
const RED_STONE = '#bd6a50';
const RED_STONE_DARK = '#9a4f3c';
const COPPER = '#5f9d86';
const TURF = '#7fa35a';
const HILL = '#8a9a5c';

/* ------------------------------------------------------------------ England */

/** A square corner turret of the White Tower: its own battlements under a lead cap with a gilt vane. */
const leadTurret = (x: number, z: number, w: number, h: number): Part[] => [
  box(w, h, w, KEEP, x, COURT, z), ...crest(x, z, w, w, COURT + h, KEEP, 0.13), turned([[w * 0.42, 0], [w * 0.5, 0.06], [w * 0.4, 0.17], [w * 0.14, 0.24], [0.012, 0.33]], LEAD, x, COURT + h, z, { sides: 8 }),
  ...faces(x, z, w, w, COURT, () => arched(0, h - 0.3, 0, 0.07, 0.2, GLASS)), box(0.014, 0.2, 0.014, GOLD, x, COURT + h + 0.3, z), box(0.1, 0.05, 0.012, GOLD, x + 0.05, COURT + h + 0.41, z), turned([[0, 0], [0.028, 0.025], [0, 0.05]], GOLD, x, COURT + h + 0.33, z, { sides: 6 }),
];
/** A small house of timber and plaster against a wall. */
const cottage = (x: number, z: number, ry: number, w = 0.42): Part[] => group([
  box(w, 0.22, 0.28, WHITEWASH, 0, 0, 0), ...along(4, w + 0.06, (px) => [box(0.022, 0.22, 0.02, LOG_DARK, px, 0, 0.14)]), box(w, 0.022, 0.02, LOG_DARK, 0, 0.1, 0.14), gable(w + 0.06, 0.2, 0.36, TILE_RED, 0, 0.21, 0), box(0.06, 0.34, 0.06, BRICK_DEEP, w * 0.32, 0.1, -0.06),
], x, COURT, z, ry);
const raven = (x: number, z: number, ry: number): Part[] => group([box(0.035, 0.035, 0.08, '#23242a', 0, 0.03, 0, { rx: -16 }), box(0.03, 0.03, 0.03, '#23242a', 0, 0.065, 0.045), box(0.01, 0.01, 0.025, '#5b5b60', 0, 0.075, 0.07), box(0.012, 0.03, 0.012, '#23242a', 0, 0, 0)], x, COURT, z, ry);

/** The white keep with its four corner turrets, inside its ring wall and moat. */
const TOWER_OF_LONDON: Part[] = [
  ...grounds(GREY, GREY_DARK), bed(0, 0, 4.72, 4.72, WATER, 0.012), box(4.06, COURT + 0.06, 4.06, RAG_DARK, 0, 0, 0), box(3.98, COURT + 0.075, 3.98, TURF, 0, 0, 0),
  // The bridge over the moat and its gate towers.
  box(0.72, 0.1, 0.62, RAG, 0, COURT - 0.03, 2.13), ...carpet(0.95, 2.42, 0.4, COURT + 0.08), ...pair((s) => [box(0.05, 0.1, 0.6, RAG_DARK, s * 0.36, COURT + 0.05, 2.12), ...tower(s * 0.36, 1.84, 0.21, 0.95, RAG, { merlon: RAG, slits: 5, base: COURT + 0.05 })]),
  box(0.5, 0.72, 0.26, RAG, 0, COURT + 0.05, 1.84), ...arched(0, COURT + 0.05, 1.975, 0.28, 0.44, '#4a3a2c', TRIM), ...crest(0, 1.84, 0.4, 0.26, COURT + 0.77, RAG, 0.12), ...drape(0, COURT + 0.53, 1.985, 0.2, 0.17),
  // The curtain wall and its round towers.
  ...pair((s) => [
    ...wall(s * 0.55, 1.86, s * 1.86, 1.86, 0.5, 0.14, RAG, { merlon: RAG, base: COURT + 0.05 }), ...wall(s * 1.86, 1.86, s * 1.86, -1.86, 0.5, 0.14, RAG, { merlon: RAG, base: COURT + 0.05 }), ...wall(0, -1.86, s * 1.86, -1.86, 0.5, 0.14, RAG, { merlon: RAG, base: COURT + 0.05 }),
    ...tower(s * 1.84, 1.84, 0.27, 0.78, RAG, { merlon: RAG, slits: 6, base: COURT + 0.05 }), ...tower(s * 1.84, -1.84, 0.27, 0.82, RAG, { merlon: RAG, slits: 6, base: COURT + 0.05 }),
    ...tower(s * 1.88, 0.62, 0.2, 0.68, RAG_DARK, { merlon: RAG, slits: 5, base: COURT + 0.05 }), ...tower(s * 1.88, -0.66, 0.2, 0.68, RAG_DARK, { merlon: RAG, slits: 5, base: COURT + 0.05 }),
  ]),
  // The White Tower.
  box(1.94, 0.12, 1.74, RAG, 0, COURT + 0.05, -0.32), box(1.76, 1.42, 1.56, KEEP, 0, COURT + 0.05, -0.32), box(1.79, 0.035, 1.59, TRIM, 0, COURT + 0.56, -0.32), box(1.79, 0.035, 1.59, TRIM, 0, COURT + 1.02, -0.32),
  ...faces(0, -0.32, 1.76, 1.56, COURT + 0.05, (len, side) => [
    ...along(5, len * 0.94, (x) => [box(0.07, 1.36, 0.05, KEEP, x, 0, 0.012)]),
    ...along(4, len * 0.75, (x, i) => [...(side === 0 && (i === 1 || i === 2) ? [] : arched(x, 0.18, 0.004, 0.09, 0.24, GLASS, TRIM)), ...arched(x, 0.62, 0.004, 0.09, 0.26, GLASS, TRIM), ...arched(x, 1.08, 0.004, 0.09, 0.22, side === 0 && i === 2 ? GLOW : GLASS, TRIM)]),
  ]),
  ...crest(0, -0.32, 1.76, 1.56, COURT + 1.47, KEEP), box(1.5, 0.05, 1.3, LEADEN, 0, COURT + 1.46, -0.32),
  ...pair((s) => [...leadTurret(s * 0.82, 0.4, 0.34, 1.86), ...leadTurret(s * 0.82, -1.04, 0.34, 1.86)]),
  box(0.46, 0.34, 0.3, KEEP, 0, COURT + 0.05, 0.55), ...stairs(0, 0.7, 0.4, COURT + 0.2, 0.26, 4, RAG, COURT + 0.05), ...arched(0, COURT + 0.2, 0.705, 0.2, 0.3, '#4a3a2c', TRIM), ...flag(0, -0.32, COURT + 1.5, 1.05, 0.44),
  // The green: houses under the wall, trees and the ravens.
  ...group([...cottage(-1.42, 1.0, 90), ...cottage(-1.42, 0.42, 90, 0.5), ...cottage(1.42, 0.95, -90, 0.5), ...tree(1.35, 0.25, 0.9), ...tree(-1.38, -0.5, 1), ...tree(1.4, -0.95, 1.05), ...tree(-1.3, -1.4, 0.9), ...raven(0.62, 1.1, 40), ...raven(0.78, 1.28, -70), ...raven(-0.6, 1.32, 200)], 0, 0.075, 0),
];

/** A square tower of the wards with its battlements and windows. */
const wardTower = (x: number, z: number, w: number, h: number): Part[] => [box(w, h, w, RAG, x, COURT, z), box(w + 0.05, 0.05, w + 0.05, TRIM, x, COURT + h - 0.05, z), ...crest(x, z, w + 0.03, w + 0.03, COURT + h, RAG, 0.13), ...faces(x, z, w, w, COURT, () => [...lancet(0, h * 0.62, 0, 0.08, 0.2, GLASS, TRIM), ...lancet(0, h * 0.26, 0, 0.08, 0.2, GLASS, TRIM)])];
/** A pinnacle of a chapel. */
const pinnacle = (x: number, y: number, z: number, h = 0.26, color: string = KEEP): Part[] => [box(0.05, h * 0.5, 0.05, color, x, y, z), taper(0.06, 0.06, 0.008, 0.008, h * 0.55, color, x, y + h * 0.48, z)];

/** The round tower on its mound between two walled wards. */
const WINDSOR_CASTLE: Part[] = [
  ...grounds('#c2b9a4', GREY_DARK), bed(0, 0, 4.7, 4.7, TURF), bed(-1.35, 0.3, 1.45, 3.1, GRAVEL, 0.03), bed(1.35, -0.2, 1.4, 2.7, GRAVEL, 0.03), bed(1.35, -0.2, 0.86, 1.5, LAWN, 0.04), bed(0, 1.55, 0.95, 1.7, GRAVEL, 0.03), ...carpet(0.72, 2.42, 0.42, COURT + 0.024),
  // The mound, its garden and the round tower.
  turned([[1.0, 0], [0.96, 0.08], [0.66, 0.52], [0.62, 0.56]], HILL, 0, COURT, -0.2, { sides: 20 }), ...around(0, -0.2, 0.83, 11, (x, z, _d, i) => (i === 0 ? [] : [turned([[0.05, 0], [0.09, 0.05], [0, 0.17]], i % 2 ? LEAF : '#5c8a3f', x, COURT + 0.24, z, { sides: 6 })])),
  ...stairs(0, 0.36, 0.26, COURT + 0.6, 0.5, 8, RAG), ...pair((s) => [box(0.04, 0.09, 0.62, RAG, s * 0.15, COURT + 0.3, 0.6, { rx: 48 })]),
  turned([[0.6, 0], [0.56, 0.1], [0.55, 0.66]], RAG, 0, COURT + 0.54, -0.2, { sides: 20 }), turned([[0.6, 0], [0.6, 0.05]], TRIM, 0, COURT + 1.16, -0.2, { sides: 20 }), ...crown(0, -0.2, 0.6, COURT + 1.21, RAG, 18),
  turned([[0.42, 0], [0.42, 0.3]], RAG, 0, COURT + 1.18, -0.2, { sides: 16 }), ...crown(0, -0.2, 0.44, COURT + 1.48, RAG, 14), ...around(0, -0.2, 0.555, 12, (x, z, deg, i) => [box(0.055, 0.17, 0.02, i % 5 === 1 ? GLOW : GLASS, x, COURT + 0.9, z, { ry: deg }), box(0.05, 0.12, 0.02, GLASS, x, COURT + 0.66, z, { ry: deg })]),
  ...arched(0, COURT + 0.6, 0.352, 0.16, 0.28, '#4a3a2c', TRIM), ...tower(0.36, -0.52, 0.12, 1.74, RAG, { merlon: RAG, sides: 8 }), ...flag(0, -0.2, COURT + 1.48, 1.0, 0.5),
  // The lower ward: the chapel with its pinnacles and tall windows.
  box(0.62, 0.62, 1.9, KEEP, -1.42, COURT, 0.02), gable(1.94, 0.24, 0.6, LEADEN, -1.42, COURT + 0.6, 0.02, { ry: 90 }), box(1.02, 0.5, 0.46, KEEP, -1.42, COURT, -0.1), gable(1.04, 0.2, 0.46, LEADEN, -1.42, COURT + 0.48, -0.1),
  gable(0.05, 0.3, 0.64, KEEP, -1.42, COURT + 0.6, 0.97, { ry: 90 }), ...lancet(-1.42, COURT + 0.26, 0.975, 0.3, 0.46, '#6f8fb0', TRIM), ...[-0.08, 0.08].map((x) => box(0.02, 0.36, 0.045, KEEP, -1.42 + x, COURT + 0.26, 0.98)), ...arched(-1.42, COURT, 0.975, 0.13, 0.22, '#4a3a2c', TRIM),
  ...pair((s) => [0.92, 0.6, 0.28, -0.42, -0.7, -0.92].flatMap((z) => [box(0.09, 0.56, 0.06, KEEP, -1.42 + s * 0.35, COURT, z), ...pinnacle(-1.42 + s * 0.35, COURT + 0.55, z)])), ...[1, 3].flatMap((side) => faces(-1.42, 0.02, 0.62, 1.9, COURT, () => [-0.78, -0.45, 0.58, 0.82].flatMap((x) => lancet(side === 1 ? -x : x, 0.16, 0, 0.13, 0.38, '#6f8fb0')), [side])),
  // The upper ward: the royal ranges round the quadrangle.
  ...range(1.35, -1.78, 1.6, 0.62, 0.42, RAG, LEADEN, { floors: 2, pitch: 0.12, trim: TRIM, frame: TRIM, sides: [0, 2] }), ...crest(1.35, -1.78, 1.6, 0.42, COURT + 0.62, RAG),
  ...range(2.0, -0.35, 0.4, 0.62, 2.5, RAG, LEADEN, { floors: 2, pitch: 0.12, trim: TRIM, frame: TRIM, sides: [1, 3] }), ...crest(2.0, -0.35, 0.4, 2.5, COURT + 0.62, RAG),
  ...range(1.4, 0.98, 1.0, 0.56, 0.36, RAG, LEADEN, { floors: 2, pitch: 0.12, trim: TRIM, frame: TRIM, sides: [0, 2] }), ...crest(1.4, 0.98, 1.0, 0.36, COURT + 0.56, RAG),
  ...wardTower(2.0, 1.02, 0.5, 0.95), ...wardTower(2.0, -1.78, 0.5, 1.0), ...wardTower(2.02, -0.4, 0.44, 0.84), ...wardTower(0.62, -1.78, 0.42, 0.88), ...figure(1.35, COURT + 0.03, -0.2, 0.26, COPPER, MARBLE_DARK),
  // Walls and towers of the lower ward, and the gate.
  ...wall(-2.16, 1.9, -2.16, -1.9, 0.44, 0.13, RAG, { merlon: RAG }), ...wall(-2.16, -1.9, 0.5, -1.9, 0.44, 0.13, RAG, { merlon: RAG }), ...wall(-2.16, 1.94, -0.45, 1.94, 0.44, 0.13, RAG, { merlon: RAG }), ...wall(0.45, 1.94, 2.02, 1.94, 0.44, 0.13, RAG, { merlon: RAG }), ...wall(2.14, 1.94, 2.14, 1.2, 0.44, 0.13, RAG, { merlon: RAG }),
  ...tower(-2.12, 1.88, 0.26, 0.86, RAG, { roof: SLATE, spire: 0.42, slits: 6 }), ...tower(-2.14, 0.2, 0.2, 0.72, RAG, { merlon: RAG, slits: 5 }), ...tower(-2.12, -1.86, 0.24, 0.8, RAG, { merlon: RAG, slits: 6 }), ...tower(2.12, 1.92, 0.2, 0.68, RAG, { merlon: RAG, slits: 5 }),
  ...pair((s) => [turned([[0.21, 0], [0.2, 0.9]], RAG, s * 0.36, COURT, 1.94, { sides: 8 }), ...crown(s * 0.36, 1.94, 0.22, COURT + 0.9, RAG, 8), ...lancet(s * 0.36, COURT + 0.5, 2.135, 0.06, 0.18, GLASS, TRIM), ...lancet(s * 0.36, COURT + 0.18, 2.135, 0.06, 0.18, GLASS, TRIM)]),
  box(0.4, 0.74, 0.28, RAG, 0, COURT, 1.94), ...crest(0, 1.94, 0.36, 0.28, COURT + 0.74, RAG, 0.12), ...arched(0, COURT, 2.085, 0.26, 0.38, '#4a3a2c', TRIM), ...drape(0, COURT + 0.46, 2.095, 0.18, 0.2),
  ...tree(-0.75, 1.45, 0.9), ...tree(0.78, 1.42, 0.95), ...tree(-0.72, -1.4, 1), ...tree(-1.75, -1.35, 0.95), ...tree(-1.8, 1.4, 0.8), ...tree(1.55, 1.52, 0.75),
];

/** A twisted chimney of moulded brick, one of many. */
const twisted = (x: number, z: number, y: number, h = 0.36, smoke = false): Part[] => [
  box(0.08, 0.06, 0.08, BRICK_DEEP, x, y, z), ...Array.from({ length: 4 }, (_, i) => box(0.052, h / 4 + 0.005, 0.052, i % 2 ? BRICK_RED : '#bb6a50', x, y + 0.05 + (i * h) / 4, z, { ry: i * 24 })), { ...turned([[0.034, 0], [0.05, 0.03], [0.05, 0.06], [0.034, 0.07]], BRICK_DEEP, x, y + 0.05 + h, z, { sides: 8 }), ...(smoke ? { smoke: true } : {}) },
];
/** An octagonal turret of brick with a lead cap. */
const brickTurret = (x: number, z: number, r: number, h: number): Part[] => [
  turned([[r, 0], [r, h]], BRICK_RED, x, COURT, z, { sides: 8 }), ...[0.34, 0.66, 0.97].map((k) => turned([[r * 1.08, 0], [r * 1.08, 0.035]], TRIM, x, COURT + h * k, z, { sides: 8 })),
  turned([[r * 1.05, 0], [r * 1.12, 0.06], [r * 0.95, 0.17], [r * 0.4, 0.27], [0.015, 0.36]], LEAD, x, COURT + h + 0.03, z, { sides: 8 }), box(0.012, 0.16, 0.012, GOLD, x, COURT + h + 0.36, z), box(0.09, 0.055, 0.012, GOLD, x + 0.045, COURT + h + 0.45, z), ...[0.18, 0.46, 0.76].map((k) => box(0.05, 0.13, 0.02, GLASS, x, COURT + h * k, z + r * 0.925)),
];
/** A knot garden: clipped scrolls round a coloured bed. */
const knot = (x: number, z: number, w: number, d: number, flower: string): Part[] => [
  bed(x, z, w, d, LEAF, 0.05), bed(x, z, w - 0.08, d - 0.08, GRAVEL, 0.055), ...pair((s) => pair((t) => [bed(x + s * w * 0.22, z + t * d * 0.22, w * 0.3, d * 0.3, LEAF, 0.09), bed(x + s * w * 0.22, z + t * d * 0.22, w * 0.3 - 0.07, d * 0.3 - 0.07, flower, 0.1)])), cone(x, z, COURT + 0.03, 0.34),
];

/** A palace of red brick behind its great gatehouse: the clock, the hall and a forest of twisted chimneys. */
const HAMPTON_COURT: Part[] = [
  ...grounds(GRAVEL, GREY_DARK), ...carpet(0.75, 2.42, 0.44), bed(0, -0.55, 2.5, 0.9, GREY, 0.02),
  // The ranges round the base court.
  ...pair((s) => [
    ...range(s * 1.4, 0.42, 1.5, 0.66, 0.5, BRICK_RED, '#7c5348', { floors: 2, trim: TRIM, frame: TRIM, step: 0.21, sides: [0, 2] }), ...crest(s * 1.4, 0.42, 1.52, 0.52, COURT + 0.66, BRICK_RED),
    ...range(s * 1.92, -0.85, 0.52, 0.66, 2.2, BRICK_RED, '#7c5348', { floors: 2, trim: TRIM, frame: TRIM, sides: [1, 3] }), ...crest(s * 1.92, -0.85, 0.54, 2.2, COURT + 0.66, BRICK_RED),
    ...[0.95, 1.05, 1.62, 1.72].map((x, i) => twisted(s * x, 0.36, COURT + 0.78, 0.34 + (i % 2) * 0.07, s === 1 && i === 2)).flat(), ...[-0.45, -0.56, -1.2, -1.31].map((z, i) => twisted(s * 1.92, z, COURT + 0.8, 0.36 + (i % 2) * 0.06)).flat(),
    ...group([gable(0.05, 0.36, 0.5, TRIM, 0, 0.62, 0.262, { ry: 90 }), gable(0.06, 0.29, 0.4, BRICK_RED, 0, 0.63, 0.264, { ry: 90 }), ...pane(0, 0.68, 0.29, 0.08, 0.12, GLASS, TRIM)], s * 2.0, COURT, 0.42),
  ]),
  // The great hall behind the court, its lantern and its tall windows.
  box(2.7, 0.92, 0.66, BRICK_RED, -0.1, COURT, -1.72), box(2.76, 0.05, 0.72, TRIM, -0.1, COURT + 0.88, -1.72), ...crest(-0.1, -1.72, 2.74, 0.7, COURT + 0.93, BRICK_RED), gable(2.62, 0.62, 0.62, '#6d5a4c', -0.1, COURT + 0.9, -1.72),
  ...along(6, 2.5, (x, i) => [...lancet(x - 0.1, COURT + 0.34, -1.388, 0.17, 0.44, i === 3 ? GLOW : '#6f8fb0', TRIM), box(0.07, 0.96, 0.08, BRICK_DEEP, x + 0.11, COURT, -1.38), ...pinnacle(x + 0.11, COURT + 0.95, -1.38, 0.3, TRIM)]),
  turned([[0.17, 0], [0.17, 0.2]], TRIM, -0.1, COURT + 1.42, -1.72, { sides: 6 }), turned([[0.22, 0], [0.14, 0.12], [0.03, 0.3], [0.01, 0.42]], LEAD, -0.1, COURT + 1.62, -1.72, { sides: 6 }), ...around(-0.1, -1.72, 0.155, 6, (x, z, d) => [box(0.09, 0.13, 0.02, GLOW, x, COURT + 1.46, z, { ry: d })]),
  // The clock gate between the courts.
  box(0.62, 1.1, 0.4, BRICK_RED, 0, COURT, -1.12), ...pair((s) => brickTurret(s * 0.33, -0.95, 0.12, 1.24)), ...arched(0, COURT, -0.915, 0.28, 0.4, '#4a3a2c', TRIM), ...clock(0, COURT + 0.78, -0.91, 0.17), hip(0, -1.12, 0.6, 0.4, 0.22, COURT + 1.1, LEAD),
  // The great gatehouse.
  box(1.14, 1.32, 0.62, BRICK_RED, 0, COURT, 0.5), box(1.2, 0.05, 0.68, TRIM, 0, COURT + 1.28, 0.5), box(1.18, 0.04, 0.66, TRIM, 0, COURT + 0.62, 0.5), ...crest(0, 0.5, 1.16, 0.64, COURT + 1.33, BRICK_RED),
  ...pair((s) => [...brickTurret(s * 0.56, 0.8, 0.16, 1.62), ...brickTurret(s * 0.56, 0.2, 0.14, 1.5), ...[0.72, 1.02].flatMap((y) => pane(s * 0.29, COURT + y, 0.815, 0.09, 0.17, y > 1 && s === 1 ? GLOW : GLASS, TRIM)), turned([[0.07, 0], [0.07, 0.02]], '#d89a72', s * 0.29, COURT + 0.44, 0.812, { rx: 90, sides: 12 })]),
  ...arched(0, COURT, 0.815, 0.34, 0.5, '#4a3a2c', TRIM), box(0.36, 0.5, 0.1, TRIM, 0, COURT + 0.68, 0.84), box(0.3, 0.42, 0.115, GLASS, 0, COURT + 0.72, 0.84), ...[-0.06, 0.06].map((x) => box(0.02, 0.42, 0.125, TRIM, x, COURT + 0.72, 0.84)), box(0.3, 0.02, 0.125, TRIM, 0, COURT + 0.92, 0.84), box(0.2, 0.11, 0.13, GOLD, 0, COURT + 0.555, 0.83),
  ...flag(0, 0.5, COURT + 1.33, 0.85, 0.42),
  // The garden.
  ...pair((s) => [...knot(s * 1.0, 1.55, 0.9, 0.86, s === 1 ? '#d8527a' : '#e3b23f'), ...knot(s * 1.98, 1.55, 0.68, 0.86, s === 1 ? '#e8e2d2' : '#7a5aa8'), ...tree(s * 2.22, 2.16, 0.7), ...[0.5, 0.95, 1.4, 1.8].map((x) => cone(s * x, 2.2, COURT, 0.36))]),
];

/* ------------------------------------------------------------------- France */

/** A chimney of the château: white stone inlaid with slate. */
const whiteStack = (x: number, z: number, y: number, h: number): Part[] => [box(0.12, h, 0.09, TUFA, x, y, z), box(0.05, h * 0.4, 0.1, BLUE_SLATE, x, y + h * 0.3, z), box(0.15, 0.035, 0.12, TUFA, x, y + h * 0.82, z), gable(0.13, 0.05, 0.1, TUFA, x, y + h, z)];
/** An open lantern: posts, a little dome and a spire. */
const openLantern = (x: number, z: number, r: number, y: number, h: number, roof: string, spire: number, n = 8): Part[] => [
  turned([[r * 1.15, 0], [r * 1.15, 0.04]], TUFA, x, y, z, { sides: n }), turned([[r * 0.5, 0], [r * 0.5, h]], TUFA, x, y + 0.03, z, { sides: 8 }), ...around(x, z, r * 0.92, n, (px, pz) => [box(0.035, h, 0.035, TUFA, px, y + 0.03, pz)], 180 / n), turned([[r * 1.15, 0], [r * 1.15, 0.04]], TUFA, x, y + 0.03 + h, z, { sides: n }),
  turned([[r, 0], [r * 0.8, spire * 0.24], [r * 0.3, spire * 0.42], [0.012, spire]], roof, x, y + 0.07 + h, z, { sides: 8 }), turned([[0.02, 0], [0.03, 0.03], [0.007, 0.12]], GOLD, x, y + 0.05 + h + spire, z, { sides: 5 }),
];

/** Four round towers about a keep, and on its roof a forest of chimneys round the lantern. */
const CHAMBORD: Part[] = [
  ...grounds(GRAVEL, GREY_DARK), bed(0, 1.98, 4.72, 0.72, WATER, 0.03), ...pair((s) => [bed(s * 2.2, -0.25, 0.32, 3.9, WATER, 0.03), box(1.98, 0.06, 0.06, TUFA, s * 1.38, COURT, 1.6)]),
  box(0.66, 0.09, 0.84, TUFA, 0, COURT - 0.01, 2.0), ...pair((s) => balustrade(s * 0.33, 2.0, 0.76, COURT + 0.07, 90)), ...carpet(0.6, 2.42, 0.4, COURT + 0.075), box(0.6, 0.078, 1.1, GRAVEL, 0, COURT, 1.1),
  // The outer ranges with their low round towers.
  ...pair((s) => [
    ...range(s * 1.2, 1.24, 1.42, 0.4, 0.4, TUFA, BLUE_SLATE, { trim: TRIM, frame: CHALK_DARK, pitch: 0.24, sides: [0, 2] }), ...range(s * 1.78, 0.1, 0.38, 0.4, 2.0, TUFA, BLUE_SLATE, { trim: TRIM, frame: CHALK_DARK, pitch: 0.24, sides: [1, 3] }),
    ...tower(s * 1.78, 1.24, 0.34, 0.62, TUFA, { roof: BLUE_SLATE, spire: 0.58, slits: 8 }), ...tower(s * 1.78, -1.7, 0.36, 0.95, TUFA, { roof: BLUE_SLATE, spire: 0.7, slits: 8 }), ...range(s * 1.3, -1.72, 0.7, 0.72, 0.4, TUFA, BLUE_SLATE, { floors: 2, trim: TRIM, frame: CHALK_DARK, sides: [0, 2] }),
    ...bedOf(s * 1.02, 0.5),
  ]),
  // The keep and its four towers.
  box(2.0, 1.08, 2.0, TUFA, 0, COURT, -0.7), ...[0.36, 0.72, 1.04].map((y) => box(2.04, 0.035, 2.04, CHALK_DARK, 0, COURT + y, -0.7)),
  ...faces(0, -0.7, 2.0, 2.0, COURT, (_len, side) => [...along(5, 1.24, (x, i) => [...(side === 0 && i === 2 ? [] : pane(x, 0.09, 0, 0.1, 0.2, GLASS, CHALK_DARK)), ...pane(x, 0.44, 0, 0.1, 0.2, i === 3 && side === 0 ? GLOW : GLASS, CHALK_DARK), ...pane(x, 0.8, 0, 0.1, 0.18, GLASS, CHALK_DARK)]), ...along(6, 1.24, (x) => [box(0.035, 1.05, 0.03, CHALK, x, 0, 0)])]),
  ...arched(0, COURT, 0.31, 0.22, 0.32, '#4a3a2c', GOLD), ...lilies(0, COURT + 0.4, 0.325),
  ...pair((s) => pair((t) => [
    ...tower(s * 0.95, -0.7 + t * 0.95, 0.44, 1.12, TUFA, { band: CHALK_DARK, sides: 16 }), ...[0.36, 0.72].map((y) => turned([[0.47, 0], [0.47, 0.035]], CHALK_DARK, s * 0.95, COURT + y, -0.7 + t * 0.95, { sides: 16 })),
    ...around(s * 0.95, -0.7 + t * 0.95, 0.448, 8, (x, z, d) => [0.09, 0.44, 0.8].map((y) => box(0.08, 0.19, 0.02, GLASS, x, COURT + y, z, { ry: d }))),
    turned([[0.52, 0], [0.4, 0.3], [0.12, 0.74], [0.1, 0.78]], BLUE_SLATE, s * 0.95, COURT + 1.12, -0.7 + t * 0.95, { sides: 16 }), ...openLantern(s * 0.95, -0.7 + t * 0.95, 0.1, COURT + 1.86, 0.12, BLUE_SLATE, 0.22, 6),
    ...whiteStack(s * 0.95 - s * 0.32, -0.7 + t * 0.7, COURT + 1.2, 0.62),
  ])),
  // The roof: terraces, dormers, chimneys and the lantern over the double stair.
  box(1.34, 0.12, 1.34, TUFA, 0, COURT + 1.08, -0.7), ...pair((s) => [gable(1.28, 0.42, 0.42, BLUE_SLATE, s * 0.42, COURT + 1.18, -0.7, { ry: 90 })]), gable(1.28, 0.4, 0.4, BLUE_SLATE, 0, COURT + 1.18, -0.36), gable(1.28, 0.4, 0.4, BLUE_SLATE, 0, COURT + 1.18, -1.04),
  ...faces(0, -0.7, 1.96, 1.96, COURT + 1.08, () => along(3, 1.1, (x) => [box(0.2, 0.32, 0.12, TUFA, x, 0, -0.06), box(0.09, 0.17, 0.14, GLASS, x, 0.06, -0.06), gable(0.14, 0.2, 0.26, TUFA, x, 0.32, -0.06, { ry: 90 }), ...pinnacle(x + 0.12, 0.28, -0.03, 0.26, TUFA), ...pinnacle(x - 0.12, 0.28, -0.03, 0.26, TUFA)])),
  ...([[-0.62, -0.5], [-0.2, -0.24], [0.22, -0.2], [0.62, -0.52], [-0.6, -0.95], [0.6, -0.92], [-0.24, -1.2], [0.2, -1.22], [-0.42, -0.1], [0.42, -0.08], [-0.44, -1.32], [0.44, -1.34]] as const).flatMap(([x, z], i) => whiteStack(x, z, COURT + 1.2, 0.5 + (i % 4) * 0.08)),
  turned([[0.3, 0], [0.28, 0.42]], TUFA, 0, COURT + 1.18, -0.7, { sides: 8 }), ...around(0, -0.7, 0.27, 8, (x, z, d) => [box(0.1, 0.26, 0.03, GLASS, x, COURT + 1.28, z, { ry: d }), ...pinnacle(x * 1.12, COURT + 1.56, -0.7 + (z + 0.7) * 1.12, 0.24, TUFA)]),
  ...openLantern(0, -0.7, 0.2, COURT + 1.6, 0.3, TUFA, 0.26), ...openLantern(0, -0.7, 0.12, COURT + 2.16, 0.2, BLUE_SLATE, 0.4, 6), ...pair((s) => flag(s * 0.33, 1.44, COURT + 0.05, 0.8, 0.3)),
];
/** A bed of lawn edged with cones. */
function bedOf(x: number, z: number): Part[] { return [bed(x, z, 0.9, 0.7, LAWN, 0.03), bed(x, z, 0.5, 0.3, '#d8527a', 0.05), ...pair((s) => [cone(x + s * 0.36, z + 0.26, COURT, 0.3), cone(x + s * 0.36, z - 0.26, COURT, 0.3)])]; }

/** A pavilion of the palace with its square dome and round window. */
const pavilion = (x: number, z: number, w: number, d: number, h: number, roof: number, sides: readonly number[] = [0, 1, 2, 3]): Part[] => [
  box(w, h, d, TUFA, x, COURT, z), box(w + 0.07, 0.05, d + 0.07, CHALK, x, COURT + h - 0.05, z), box(w + 0.04, 0.03, d + 0.04, CHALK, x, COURT + h * 0.5, z),
  taper(w + 0.06, d + 0.06, w * 0.94, d * 0.94, roof * 0.5, SLATE, x, COURT + h, z), taper(w * 0.94, d * 0.94, w * 0.62, d * 0.62, roof * 0.42, SLATE, x, COURT + h + roof * 0.5, z), box(w * 0.66, 0.04, d * 0.66, CHALK, x, COURT + h + roof * 0.9, z), ...crest(x, z, w * 0.64, d * 0.64, COURT + h + roof * 0.9 + 0.03, GOLD, 0.1).map((p): Part => ({ ...p, s: 0.8 })),
  ...faces(x, z, w, d, COURT, (len) => [...along(Math.max(2, Math.round(len / 0.26)), len * 0.86, (px) => [...arched(px, h * 0.08, 0, 0.1, h * 0.34, GLASS), ...pane(px, h * 0.58, 0, 0.1, h * 0.28, GLASS, CHALK)]), gable(0.05, 0.13, len * 0.6, CHALK, 0, h - 0.01, -0.01, { ry: 90 }), turned([[0.07, 0], [0.07, 0.05]], CHALK, 0, h + roof * 0.26, -0.02, { rx: 90, sides: 10 }), turned([[0.045, 0], [0.045, 0.06]], GLASS, 0, h + roof * 0.26, -0.018, { rx: 90, sides: 10 })], sides),
];

/** Four wings round a square court, and to the front the long row of paired columns. */
const LOUVRE: Part[] = [
  ...grounds(GRAVEL, GREY_DARK), bed(0, -0.55, 2.7, 2.1, '#e6dcc4', 0.02), ...carpet(1.5, 2.42, 0.5),
  // Three wings and their pavilions.
  ...range(0, -1.92, 3.7, 0.86, 0.62, TUFA, SLATE, { floors: 2, frame: CHALK, trim: CHALK, step: 0.2, pitch: 0.34, sides: [0, 2] }), ...pair((s) => [...range(s * 1.72, -0.45, 0.62, 0.86, 2.8, TUFA, SLATE, { floors: 2, frame: CHALK, trim: CHALK, step: 0.2, pitch: 0.34, sides: [1, 3] }), ...pavilion(s * 1.74, -1.9, 0.78, 0.78, 1.0, 0.5), ...pavilion(s * 1.74, -0.45, 0.72, 0.62, 1.0, 0.42, [1, 3]), ...[-0.9, -0.5, 0.5, 0.9].map((x) => dormer(x + s * 0.02, COURT + 0.9, -1.63)).flat()]),
  ...pavilion(0, -1.92, 0.86, 0.72, 1.24, 0.66), ...clock(0, COURT + 1.02, -1.55, 0.1),
  // The colonnade: a tall base, paired columns before the shadow, the pediment, a flat roof with its railing.
  box(4.26, 0.4, 0.72, TUFA, 0, COURT, 1.14), box(4.32, 0.05, 0.78, CHALK, 0, COURT + 0.38, 1.14), box(4.2, 0.6, 0.42, '#8f8676', 0, COURT + 0.42, 0.98), box(4.3, 0.14, 0.76, TUFA, 0, COURT + 0.98, 1.14), box(4.36, 0.045, 0.82, CHALK, 0, COURT + 1.1, 1.14), box(4.1, 0.05, 0.6, LEADEN, 0, COURT + 1.12, 1.14),
  ...pair((s) => [
    box(0.62, 0.72, 0.78, TUFA, s * 1.84, COURT + 0.4, 1.14), ...arched(s * 1.84, COURT + 0.52, 1.535, 0.2, 0.4, GLASS, CHALK), ...pair((t) => [box(0.05, 0.56, 0.03, CHALK, s * 1.84 + t * 0.22, COURT + 0.42, 1.535)]),
    ...[0.62, 0.95, 1.28].flatMap((x) => [...column(s * x - 0.05, 1.42, 0.56, COURT + 0.42, CHALK, 0.03), ...column(s * x + 0.05, 1.42, 0.56, COURT + 0.42, CHALK, 0.03), ...pane(s * (x + 0.165), COURT + 0.52, 1.195, 0.09, 0.3, GLASS, TUFA)]),
    ...[0.5, 0.78, 1.06, 1.34, 1.72, 1.96].flatMap((x) => arched(s * x, COURT + 0.08, 1.502, 0.1, 0.23, GLASS, CHALK)), ...balustrade(s * 1.32, 1.5, 1.56, COURT + 1.13), ...balustrade(s * 2.12, 1.14, 0.7, COURT + 1.13, 90),
  ]),
  box(0.9, 0.62, 0.8, TUFA, 0, COURT + 0.4, 1.16), ...[-0.36, -0.26, 0.26, 0.36].flatMap((x) => column(x, 1.6, 0.56, COURT + 0.42, CHALK, 0.03)), box(0.98, 0.045, 0.94, CHALK, 0, COURT + 1.1, 1.18), gable(0.9, 0.26, 0.98, TUFA, 0, COURT + 1.14, 1.18, { ry: 90 }), gable(0.92, 0.19, 0.72, GOLD, 0, COURT + 1.155, 1.178, { ry: 90 }), gable(0.93, 0.15, 0.6, TUFA, 0, COURT + 1.16, 1.178, { ry: 90 }),
  ...arched(0, COURT, 1.572, 0.3, 0.34, '#4a3a2c', GOLD), ...arched(0, COURT + 0.48, 1.565, 0.26, 0.44, GLASS, GOLD), box(1.0, 0.4, 0.1, TUFA, 0, COURT, 1.52), ...drape(-0.62 + 0.62, COURT + 0.98, 1.64, 0.34, 0.1),
  // The court and the garden before the front.
  ...fountain(0, -0.55, 0.3, COURT, 0.42), ...pair((s) => [...[-1.1, 0.0].flatMap((z) => figure(s * 0.86, COURT, z, 0.26, MARBLE, MARBLE_DARK)), bed(s * 1.32, 2.02, 1.7, 0.56, LAWN, 0.03), bed(s * 1.32, 2.02, 1.1, 0.16, s === 1 ? '#d8527a' : '#7a5aa8', 0.05), ...[0.62, 1.1, 1.56, 2.02].map((x) => cone(s * x, 2.2, COURT, 0.3)), ...lamp(s * 0.38, 2.26, COURT, 0.34), ...flag(s * 1.84, 1.14, COURT + 1.12, 0.62, 0.34)]),
];

/** A house of the town packed inside the walls. */
const townHouse = (x: number, z: number, y: number, w: number, h: number, ry = 0, wallColor = '#e2d2ae'): Part[] => group([box(w, h, 0.26, wallColor, 0, 0, 0), gable(w + 0.05, 0.14, 0.33, TILE_RED, 0, h - 0.01, 0), ...along(2, w, (px) => [box(0.05, 0.08, 0.02, GLASS, px, h * 0.45, 0.13)])], x, y, z, ry);

/** Two rings of walls with their pointed towers round a packed town. */
const CARCASSONNE: Part[] = [
  ...grounds('#a7a268', '#7d7950'), box(4.6, COURT + 0.09, 4.5, HILL, 0, 0, -0.06), taper(3.9, 3.8, 3.5, 3.4, 0.24, '#97a05f', 0, COURT + 0.08, -0.18), ...stairs(0, 1.52, 0.6, COURT + 0.33, 0.86, 8, GRAVEL, 0.09), ...pair((s) => [box(0.06, 0.1, 0.96, SANDSTONE_DARK, s * 0.33, COURT + 0.15, 1.96, { rx: 15 })]),
  // The outer ring: low walls, low towers open to the sky.
  ...pair((s) => [
    ...wall(s * 0.42, 1.98, s * 1.55, 1.98, 0.3, 0.1, SANDSTONE_DARK, { merlon: SANDSTONE_DARK, base: COURT + 0.07 }), ...wall(s * 1.55, 1.98, s * 2.12, 1.3, 0.3, 0.1, SANDSTONE_DARK, { merlon: SANDSTONE_DARK, base: COURT + 0.07 }), ...wall(s * 2.12, 1.3, s * 2.12, -1.5, 0.3, 0.1, SANDSTONE_DARK, { merlon: SANDSTONE_DARK, base: COURT + 0.07 }), ...wall(s * 2.12, -1.5, s * 1.5, -2.12, 0.3, 0.1, SANDSTONE_DARK, { merlon: SANDSTONE_DARK, base: COURT + 0.07 }), ...wall(0, -2.12, s * 1.5, -2.12, 0.3, 0.1, SANDSTONE_DARK, { merlon: SANDSTONE_DARK, base: COURT + 0.07 }),
    ...([[0.42, 1.98], [1.55, 1.98], [2.12, 1.3], [2.14, 0.3], [2.12, -0.62], [2.12, -1.5], [1.5, -2.12]] as const).flatMap(([x, z], i) => tower(s * x, z, 0.17, i === 0 ? 0.52 : 0.44, SANDSTONE_DARK, { base: COURT + 0.07, slits: 5, ...(i % 3 === 1 ? { roof: SLATE, spire: 0.3 } : { merlon: SANDSTONE_DARK }) })),
  ]),
  // The inner ring: high walls and high towers under blue slate, the older ones under red tile.
  ...pair((s) => [
    ...wall(s * 0.4, 1.32, s * 1.2, 1.3, 0.56, 0.13, SANDSTONE, { merlon: SANDSTONE, base: COURT + 0.3 }), ...wall(s * 1.2, 1.3, s * 1.58, 0.76, 0.56, 0.13, SANDSTONE, { merlon: SANDSTONE, base: COURT + 0.3 }), ...wall(s * 1.58, 0.76, s * 1.58, -1.2, 0.56, 0.13, SANDSTONE, { merlon: SANDSTONE, base: COURT + 0.3 }), ...wall(s * 1.58, -1.2, s * 1.1, -1.7, 0.56, 0.13, SANDSTONE, { merlon: SANDSTONE, base: COURT + 0.3 }), ...wall(0, -1.7, s * 1.1, -1.7, 0.56, 0.13, SANDSTONE, { merlon: SANDSTONE, base: COURT + 0.3 }),
    ...([[1.2, 1.3, 0.92, 0], [1.6, 0.74, 1.0, 1], [1.62, -0.22, 0.88, 0], [1.6, -1.2, 1.04, 0], [1.06, -1.72, 0.92, 1]] as const).flatMap(([x, z, h, red]) => tower(s * x, z, 0.22, h, SANDSTONE, { base: COURT + 0.28, slits: 6, roof: red ? '#b5583a' : SLATE, spire: red ? 0.34 : 0.62 })),
  ]),
  ...tower(0, -1.74, 0.21, 0.96, SANDSTONE, { base: COURT + 0.28, slits: 6, roof: SLATE, spire: 0.6 }),
  // The gate of two great towers.
  ...pair((s) => [...tower(s * 0.36, 1.4, 0.28, 1.14, SANDSTONE, { base: COURT + 0.28, slits: 7, roof: SLATE, spire: 0.72, sides: 14 }), ...drape(s * 0.36, COURT + 0.86, 1.69, 0.13, 0.34)]), box(0.44, 0.92, 0.34, SANDSTONE, 0, COURT + 0.3, 1.38), hip(0, 1.38, 0.44, 0.34, 0.4, COURT + 1.22, SLATE), ...arched(0, COURT + 0.32, 1.555, 0.2, 0.36, '#4a3a2c', SANDSTONE_DARK), ...lancet(0, COURT + 0.86, 1.555, 0.08, 0.18, GLOW, SANDSTONE_DARK),
  ...carpet(1.62, 1.72, 0.3, COURT + 0.33), ...carpet(2.36, 2.43, 0.4, COURT),
  // The count's castle and the church among the roofs.
  box(0.8, 0.6, 0.72, SANDSTONE, -0.92, COURT + 0.3, -0.62), ...crest(-0.92, -0.62, 0.8, 0.72, COURT + 0.9, SANDSTONE), box(0.3, 1.36, 0.3, SANDSTONE, -1.06, COURT + 0.3, -0.76), ...crest(-1.06, -0.76, 0.32, 0.32, COURT + 1.66, SANDSTONE, 0.12), ...faces(-1.06, -0.76, 0.3, 0.3, COURT + 0.3, () => [...arched(0, 1.08, 0, 0.08, 0.16, GLASS)]), ...pair((s) => tower(-0.92 + s * 0.36, -0.26, 0.15, 0.92, SANDSTONE, { base: COURT + 0.3, roof: SLATE, spire: 0.5, slits: 5 })), ...flag(-1.06, -0.76, COURT + 1.64, 0.62, 0.34),
  box(0.42, 0.62, 1.0, TUFA, 0.72, COURT + 0.3, -0.82), gable(1.04, 0.3, 0.46, TILE_RED, 0.72, COURT + 0.9, -0.82, { ry: 90 }), box(0.86, 0.52, 0.32, TUFA, 0.72, COURT + 0.3, -0.98), gable(0.9, 0.24, 0.36, TILE_RED, 0.72, COURT + 0.81, -0.98), box(0.26, 1.12, 0.26, TUFA, 0.72, COURT + 0.3, -0.26), taper(0.3, 0.3, 0.02, 0.02, 0.4, SLATE, 0.72, COURT + 1.42, -0.26), ...arched(0.72, COURT + 0.3, -0.125, 0.12, 0.24, '#4a3a2c', CHALK_DARK), turned([[0.075, 0], [0.075, 0.03]], '#6f8fb0', 0.72, COURT + 0.94, -0.13, { rx: 90, sides: 12 }),
  ...([[-0.18, -1.16, 0.4, 0.4, 0], [-0.24, -0.72, 0.38, 0.46, 10], [0.2, -1.4, 0.44, 0.36, 0], [0.16, -0.6, 0.36, 0.42, 80], [-0.86, 0.36, 0.42, 0.42, 0], [-1.22, 0.1, 0.36, 0.38, 90], [-0.38, 0.52, 0.4, 0.44, 90], [0.38, 0.44, 0.42, 0.4, 0], [0.92, 0.3, 0.4, 0.46, 0], [1.28, 0.5, 0.36, 0.38, 80], [0.82, 0.76, 0.44, 0.36, 0], [-0.86, 0.82, 0.42, 0.34, 0], [-0.2, 0.0, 0.42, 0.4, 0], [0.24, -0.16, 0.34, 0.38, 90], [-0.62, -1.36, 0.42, 0.36, 0]] as const).flatMap(([x, z, w, h, ry], i) => townHouse(x, z, COURT + 0.3, w, h, ry, i % 3 === 0 ? '#d9c29a' : i % 3 === 1 ? '#e8dcc0' : '#dcbf96')),
];

/* ------------------------------------------------------------------ Germany */

/** A pavilion of the Zwinger: tall arches, gilt, a curved copper roof. */
const zwingerPavilion = (x: number, z: number, w: number, ry: number): Part[] => group([
  box(w, 0.74, 0.52, SANDSTONE, 0, 0, 0), ...faces(0, 0, w, 0.52, 0, (len) => [...along(3, len * 0.86, (px) => arched(px, 0.08, 0, 0.13, 0.46, PANE, CHALK)), ...along(4, len * 0.96, (px) => [box(0.05, 0.62, 0.05, SANDSTONE_DARK, px, 0, 0.01)])], [0, 2]), ...pair((s) => figure(s * w * 0.42, 0.76, 0.2, 0.15, CHALK_DARK)), box(w + 0.06, 0.05, 0.6, CHALK_DARK, 0, 0.71, 0),
  taper(w * 0.96, 0.5, w * 0.8, 0.36, 0.14, COPPER, 0, 0.76, 0), taper(w * 0.8, 0.36, w * 0.34, 0.14, 0.2, COPPER, 0, 0.9, 0), box(w * 0.2, 0.1, 0.1, GOLD, 0, 1.09, 0),
], x, COURT, z, ry);
/** A gallery one storey high: arched windows, a railing with figures on its flat roof. */
const gallery = (x: number, z: number, w: number, ry: number, back = false): Part[] => group([
  box(w, 0.42, 0.34, SANDSTONE, 0, 0, 0), box(w + 0.03, 0.045, 0.4, CHALK_DARK, 0, 0.4, 0), ...along(Math.round(w / 0.19), w - 0.04, (px) => arched(px, 0.05, 0.172, 0.1, 0.29, PANE, SANDSTONE_DARK)), ...(back ? along(Math.round(w / 0.19), w - 0.04, (px) => [box(0.09, 0.26, 0.02, PANE, px, 0.06, -0.172)]) : []), ...balustrade(0, 0.16, w - 0.02, 0.44), ...along(Math.max(2, Math.round(w / 0.42)), w, (px) => figure(px, 0.56, 0.16, 0.13, CHALK_DARK)),
], x, COURT, z, ry);

/** The Crown Gate, about its own middle. */
const CROWN_GATE: Part[] = group([
  ...pair((s) => [box(0.24, 0.72, 0.6, SANDSTONE, s * 0.34, 0, 0), ...pair((t) => [...column(s * 0.24, t * 0.34, 0.6, 0.05, CHALK, 0.035), ...column(s * 0.45, t * 0.34, 0.6, 0.05, CHALK, 0.035), ...figure(s * 0.42, 0.8, t * 0.28, 0.2, CHALK_DARK), ...column(s * 0.27, t * 0.2, 0.42, 0.8, CHALK, 0.03)])]),
  box(0.94, 0.09, 0.74, SANDSTONE, 0, 0.7, 0), box(1.0, 0.04, 0.8, CHALK_DARK, 0, 0.78, 0), box(0.44, 0.14, 0.62, SANDSTONE, 0, 0.58, 0), ...pair((t) => [box(0.24, 0.42, 0.05, SANDSTONE, 0, 0.8, t * 0.12), ...arched(0, 0.82, t * 0.15, 0.17, 0.34, GLASS, GOLD), gable(0.08, 0.15, 0.5, SANDSTONE_DARK, 0, 1.28, t * 0.25, { ry: 90 }), box(0.14, 0.09, 0.09, GOLD, 0, 1.3, t * 0.27)]),
  box(0.7, 0.07, 0.56, SANDSTONE, 0, 1.22, 0), turned([[0.32, 0], [0.38, 0.09], [0.35, 0.24], [0.22, 0.37], [0.13, 0.45], [0.11, 0.52]], '#3b4750', 0, 1.29, 0, { sides: 14 }),
  ...ribs(0, 1.29, 0, [[0.33, 0], [0.39, 0.09], [0.36, 0.24], [0.23, 0.37], [0.14, 0.45]], 8, 0.028, GOLD),
  turned([[0.15, 0], [0.15, 0.03]], GOLD, 0, 1.8, 0, { sides: 10 }), ...around(0, 0, 0.12, 4, (x, z, d) => [box(0.07, 0.11, 0.035, GOLD, x, 1.83, z, { ry: d }), box(0.05, 0.12, 0.018, GOLD, x * 1.4, 1.86, z * 1.4, { ry: d + 90, rz: 18 })]),
  turned([[0.09, 0], [0.13, 0.05], [0.12, 0.09], [0.06, 0.16], [0, 0.18]], GOLD, 0, 1.94, 0, { sides: 8 }), turned([[0, 0], [0.03, 0.03], [0, 0.06]], '#c33a3a', 0, 2.11, 0, { sides: 6 }),
], 0, COURT, 1.42, 0, 1.28);

/** The Crown Gate over the moat, and behind it the galleries round a garden court. */
const ZWINGER: Part[] = [
  ...grounds(GRAVEL, GREY_DARK), bed(0, 2.08, 4.72, 0.56, WATER, 0.03), box(4.72, 0.05, 0.06, SANDSTONE_DARK, 0, COURT, 1.78), box(0.6, 0.08, 0.7, SANDSTONE, 0, COURT - 0.01, 2.06), ...pair((s) => balustrade(s * 0.3, 2.08, 0.62, COURT + 0.06, 90)), ...carpet(0.9, 2.42, 0.38, COURT + 0.066), box(0.5, 0.068, 1.0, GRAVEL, 0, COURT, 1.3),
  // The long galleries, their back wall to the moat.
  ...pair((s) => [
    ...gallery(s * 1.2, 1.4, 1.56, 180, true), ...gallery(s * 1.98, 0.1, 1.5, s === 1 ? -90 : 90, true), ...zwingerPavilion(s * 1.96, 1.38, 0.56, s === 1 ? -135 : 135), ...zwingerPavilion(s * 1.92, -1.1, 0.92, s === 1 ? -90 : 90), ...gallery(s * 1.2, -1.96, 1.1, 0), ...gallery(s * 1.98, -1.84, 0.44, s === 1 ? -90 : 90),
    // The court: lawns, pools and jets.
    bed(s * 0.86, -0.02, 1.0, 1.24, LAWN, 0.03), ...fountain(s * 0.86, 0.26, 0.26, COURT + 0.02, 0.5, SANDSTONE), ...fountain(s * 0.86, -0.42, 0.2, COURT + 0.02, 0.36, SANDSTONE), ...pair((t) => [cone(s * 0.86 + t * 0.42, 0.52, COURT, 0.28), cone(s * 0.86 + t * 0.42, -0.56, COURT, 0.28)]),
  ]),
  ...zwingerPavilion(0, -1.9, 1.24, 0), ...drape(0, COURT + 0.2, -1.6, 0.24, 0.34),
  // The Crown Gate: two storeys of open arches under a dark dome ribbed in gold, eagles bearing the crown.
  ...CROWN_GATE,
];

/** A stepped gable of the palace fronts with its scrolls. */
const palaceGable = (x: number, y: number, z: number, w: number, color: string): Part[] => [box(w, 0.2, 0.1, color, x, y, z), box(w * 0.68, 0.18, 0.1, color, x, y + 0.19, z), gable(0.1, 0.14, w * 0.5, color, x, y + 0.36, z, { ry: 90 }), ...pair((s) => [turned([[0.05, 0], [0.05, 0.11]], CHALK_DARK, x + s * w * 0.42, y + 0.21, z - 0.055, { rx: 90, sides: 8 })]), ...pane(x, y + 0.06, z + 0.05, 0.08, 0.13, GLASS, CHALK_DARK), box(w + 0.03, 0.025, 0.12, CHALK_DARK, x, y + 0.18, z)];

/** Red palace fronts, a fat round tower and terraced gardens on their hill. */
const HEIDELBERG_CASTLE: Part[] = [
  ...grounds('#9a9b6a', '#6f6d4d'), box(4.6, COURT + 0.1, 4.0, HILL, 0, 0, -0.32), box(4.3, 0.24, 3.1, RED_STONE_DARK, 0, COURT + 0.06, -0.66), box(4.22, 0.25, 3.02, GRAVEL, 0, COURT + 0.07, -0.66),
  // The way up over the bridge to the gate tower.
  ...stairs(0, 0.94, 0.56, COURT + 0.31, 1.46, 12, SANDSTONE_DARK, 0.09), ...pair((s) => [box(0.06, 0.13, 1.44, RED_STONE, s * 0.31, COURT + 0.13, 1.7, { rx: 11 })]),
  box(0.56, 1.3, 0.5, RED_STONE, 0, COURT + 0.3, 0.72), box(0.62, 0.05, 0.56, CHALK_DARK, 0, COURT + 1.56, 0.72), taper(0.6, 0.54, 0.36, 0.32, 0.3, SLATE, 0, COURT + 1.6, 0.72), turned([[0.15, 0], [0.15, 0.14]], CHALK, 0, COURT + 1.88, 0.72, { sides: 8 }), turned([[0.2, 0], [0.13, 0.12], [0.04, 0.22], [0.012, 0.38]], SLATE, 0, COURT + 2.02, 0.72, { sides: 8 }), ...clock(0, COURT + 1.3, 0.975, 0.12), ...arched(0, COURT + 0.31, 0.975, 0.24, 0.42, '#4a3a2c', CHALK_DARK), ...drape(0, COURT + 0.86, 0.98, 0.2, 0.26),
  // Front walls and the fat round tower on the left, the bell tower on the right.
  ...pair((s) => wall(s * 0.28, 0.78, s * 1.5, 0.78, 0.5, 0.14, RED_STONE, { merlon: RED_STONE, base: COURT + 0.3 })),
  turned([[0.62, 0], [0.56, 0.2], [0.55, 0.96]], RED_STONE, -1.62, COURT + 0.06, 0.62, { sides: 18 }), turned([[0.6, 0], [0.6, 0.06]], CHALK_DARK, -1.62, COURT + 1.0, 0.62, { sides: 18 }), turned([[0.48, 0], [0.48, 0.3]], RED_STONE, -1.62, COURT + 1.04, 0.62, { sides: 16 }), ...around(-1.62, 0.62, 0.485, 10, (x, z, d) => [box(0.1, 0.18, 0.02, GLASS, x, COURT + 1.1, z, { ry: d })]), ...around(-1.62, 0.62, 0.556, 8, (x, z, d) => [box(0.06, 0.1, 0.02, GLASS, x, COURT + 0.62, z, { ry: d }), box(0.09, 0.06, 0.02, GLASS, x, COURT + 0.36, z, { ry: d })]), turned([[0.56, 0], [0.4, 0.22], [0.2, 0.42], [0.05, 0.62], [0.012, 0.8]], SLATE, -1.62, COURT + 1.34, 0.62, { sides: 18 }), turned([[0.02, 0], [0.035, 0.03], [0.008, 0.14]], GOLD, -1.62, COURT + 2.12, 0.62, { sides: 5 }),
  turned([[0.4, 0], [0.38, 1.5]], RED_STONE, 1.66, COURT + 0.06, 0.56, { sides: 8 }), ...[0.5, 0.95, 1.46].map((y) => turned([[0.42, 0], [0.42, 0.045]], CHALK_DARK, 1.66, COURT + y, 0.56, { sides: 8 })), ...around(1.66, 0.56, 0.36, 8, (x, z, d) => [box(0.11, 0.24, 0.02, GLASS, x, COURT + 1.08, z, { ry: d }), box(0.08, 0.18, 0.02, GLASS, x, COURT + 0.64, z, { ry: d })]), turned([[0.46, 0], [0.42, 0.14], [0.24, 0.32], [0.16, 0.38]], SLATE, 1.66, COURT + 1.55, 0.56, { sides: 8 }), turned([[0.13, 0], [0.13, 0.16]], CHALK, 1.66, COURT + 1.92, 0.56, { sides: 8 }), turned([[0.18, 0], [0.14, 0.12], [0.05, 0.2], [0.012, 0.42]], SLATE, 1.66, COURT + 2.08, 0.56, { sides: 8 }),
  // The palace fronts round the court.
  box(1.9, 1.0, 0.56, RED_STONE, -0.92, COURT + 0.3, -1.82), gable(1.96, 0.42, 0.6, SLATE, -0.92, COURT + 1.3, -1.82), ...faces(-0.92, -1.82, 1.9, 0.56, COURT + 0.3, (len) => [0.06, 0.38, 0.7].flatMap((y) => [...along(6, len - 0.1, (x, i) => pane(x, y + 0.03, 0, 0.12, 0.2, y > 0.6 && i === 1 ? GLOW : GLASS, CHALK_DARK)), box(len, 0.03, 0.04, CHALK_DARK, 0, y + 0.27, 0), ...along(7, len + 0.18, (x) => (y < 0.7 ? figure(x, y + 0.04, 0.02, 0.18, CHALK_DARK) : [box(0.04, 0.24, 0.04, CHALK_DARK, x, y, 0.01)]))]), [0, 2]), ...palaceGable(-1.38, COURT + 1.28, -1.6, 0.72, RED_STONE), ...palaceGable(-0.46, COURT + 1.28, -1.6, 0.72, RED_STONE),
  box(0.6, 1.08, 1.5, RED_STONE, 1.72, COURT + 0.3, -0.85), gable(1.56, 0.44, 0.64, SLATE, 1.72, COURT + 1.38, -0.85, { ry: 90 }), ...faces(1.72, -0.85, 0.6, 1.5, COURT + 0.3, (len) => [0.06, 0.4, 0.74].flatMap((y) => [...along(5, len - 0.08, (x) => pane(x, y + 0.03, 0, 0.12, 0.21, GLASS, CHALK_DARK)), box(len, 0.03, 0.04, CHALK_DARK, 0, y + 0.29, 0), ...along(6, len + 0.2, (x) => [box(0.04, 0.3, 0.05, CHALK_DARK, x, y, 0.01)])]), [1, 3]), ...group([...palaceGable(-0.36, 0, 0, 0.6, RED_STONE), ...palaceGable(0.36, 0, 0, 0.6, RED_STONE)], 1.46, COURT + 1.34, -0.85, -90),
  box(1.0, 0.8, 0.5, RED_STONE, 0.72, COURT + 0.3, -1.85), hip(0.72, -1.85, 1.0, 0.5, 0.4, COURT + 1.1, SLATE), ...along(4, 0.94, (x) => [0.1, 0.46].flatMap((y) => pane(x + 0.72, COURT + 0.3 + y, -1.598, 0.11, 0.2, GLASS, CHALK_DARK))), ...range(-1.85, -0.72, 0.5, 0.62, 1.4, RED_STONE, SLATE, { base: COURT + 0.3, floors: 2, frame: CHALK_DARK, trim: CHALK_DARK, sides: [1, 3] }), ...dormer(0.55, COURT + 1.12, -1.62), ...dormer(0.92, COURT + 1.12, -1.62),
  // The great vat of the cellars, rolled out for the feast, and the well.
  ...group([turned([[0.24, 0], [0.29, 0.14], [0.29, 0.34], [0.24, 0.48]], '#9a6b3c', 0, 0.32, -0.24, { rx: 90, sides: 14 }), ...[0.06, 0.24, 0.42].map((z) => turned([[0.3, 0], [0.3, 0.03]], '#4c4338', 0, 0.32, z - 0.24 - 0.02, { rx: 90, sides: 14 })), box(0.5, 0.08, 0.5, LOG_DARK, 0, 0, 0), taper(0.16, 0.05, 0.2, 0.05, 0.1, GOLD, 0, 0.3, 0.245)], -1.05, COURT + 0.32, -0.62, 40),
  ...pair((s) => pair((t) => column(0.62 + s * 0.13, -0.5 + t * 0.13, 0.3, COURT + 0.32, CHALK, 0.022))), turned([[0.17, 0], [0.17, 0.1]], CHALK_DARK, 0.62, COURT + 0.32, -0.5, { sides: 8 }), taper(0.42, 0.42, 0.03, 0.03, 0.2, SLATE, 0.62, COURT + 0.62, -0.5), ...flag(0.2, -1.1, COURT + 0.3, 1.0, 0.4),
  // The terraced gardens below the walls.
  ...pair((s) => [box(1.86, 0.11, 0.34, RED_STONE_DARK, s * 1.32, COURT + 0.08, 1.38), box(1.8, 0.12, 0.28, LAWN, s * 1.32, COURT + 0.08, 1.38), ...along(5, 1.7, (x, i) => (i % 2 ? [turned([[0.05, 0], [0.07, 0.04], [0, 0.08]], '#d8527a', s * 1.32 + x, COURT + 0.2, 1.38, { sides: 6 })] : [cone(s * 1.32 + x, 1.38, COURT + 0.18, 0.28)])), box(1.92, 0.05, 0.56, RED_STONE_DARK, s * 1.32, COURT, 1.98), bed(s * 1.32, 1.98, 1.84, 0.48, LAWN, 0.07), ...along(4, 1.7, (x) => [bed(s * 1.32 + x, 1.98, 0.3, 0.3, LEAF, 0.1), bed(s * 1.32 + x, 1.98, 0.2, 0.2, '#e3b23f', 0.115)]), ...tree(s * 2.2, 2.2, 0.8)]),
];

/** A rearing horse of the chariot. */
const horse = (x: number, y: number, z: number, color: string, i: number): Part[] => group([
  box(0.09, 0.12, 0.26, color, 0, 0.16, 0), box(0.07, 0.2, 0.09, color, 0, 0.24, 0.13, { rx: 26 }), box(0.055, 0.07, 0.15, color, 0, 0.4, 0.22, { rx: 24 }), box(0.02, 0.17, 0.05, color, 0, 0.29, 0.08, { rx: 26 }), box(0.03, 0.16, 0.03, color, 0, 0.08, -0.15, { rx: 24 }),
  ...pair((s) => [box(0.028, 0.18, 0.032, color, s * 0.028, 0, -0.1), box(0.028, 0.13, 0.03, color, s * 0.028, i % 2 === (s > 0 ? 0 : 1) ? 0.06 : 0, 0.13, { rx: i % 2 === (s > 0 ? 0 : 1) ? -42 : 0 })]),
], x, y, z);

/** Twelve columns, four horses and a chariot above them, and the square before. */
const BRANDENBURG_GATE: Part[] = [
  ...grounds('#d8d0bf', GREY_DARK), bed(0, -0.9, 1.0, 3.0, GRAVEL, 0.02), ...along(9, 4.6, (x) => [bed(x, 0.55, 0.03, 1.9, '#b9b0a0', 0.012)]), ...along(4, 1.9, (z) => [bed(0, z + 0.55, 4.7, 0.03, '#b9b0a0', 0.012)]), ...carpet(-2.0, 2.42, 0.5),
  // Six walls between the gateways, a fluted column at each end of each.
  box(3.36, 0.06, 1.24, GREY, 0, COURT, -0.72),
  ...[-1.5, -0.93, -0.36, 0.36, 0.93, 1.5].flatMap((x) => [box(0.15, 1.36, 0.72, SANDSTONE, x, COURT + 0.05, -0.72), ...pair((t) => [turned([[0.14, 0], [0.14, 0.05], [0.112, 0.07], [0.098, 1.22], [0.13, 1.26], [0.15, 1.3], [0.15, 1.36]], '#e6d6b2', x, COURT + 0.05, -0.72 + t * 0.5, { sides: 14 }), ...around(x, -0.72 + t * 0.5, 0.106, 8, (px, pz) => [box(0.014, 1.08, 0.014, '#c9b68c', px, COURT + 0.14, pz)], 22.5)])]),
  box(3.32, 0.2, 1.16, SANDSTONE, 0, COURT + 1.41, -0.72), ...faces(0, -0.72, 3.32, 1.16, COURT + 1.41, (len) => along(Math.round(len / 0.19), len - 0.04, (x, i) => (i % 2 ? [box(0.07, 0.11, 0.02, CHALK, x, 0.05, 0.004)] : [box(0.05, 0.12, 0.024, SANDSTONE_DARK, x, 0.045, 0.004)])), [0, 2]), box(3.44, 0.055, 1.28, CHALK_DARK, 0, COURT + 1.6, -0.72),
  box(2.7, 0.26, 0.86, SANDSTONE, 0, COURT + 1.65, -0.72), ...along(3, 2.4, (x) => pair((t) => [box(0.66, 0.16, 0.02, CHALK, x, COURT + 1.7, -0.72 + t * 0.435), ...along(5, 0.6, (px) => figure(x + px, COURT + 1.71, -0.72 + t * 0.44, 0.13, SANDSTONE_DARK))])), box(2.78, 0.05, 0.94, CHALK_DARK, 0, COURT + 1.9, -0.72), box(1.3, 0.16, 0.74, SANDSTONE, 0, COURT + 1.94, -0.72), box(1.36, 0.04, 0.8, CHALK_DARK, 0, COURT + 2.08, -0.72),
  // The chariot of Victory in green copper.
  ...[-0.42, -0.14, 0.14, 0.42].flatMap((x, i) => horse(x, COURT + 2.12, -0.5, COPPER, i)), box(0.34, 0.05, 0.26, COPPER, 0, COURT + 2.24, -0.9), box(0.36, 0.2, 0.04, COPPER, 0, COURT + 2.26, -0.77), ...pair((s) => [box(0.03, 0.17, 0.26, COPPER, s * 0.17, COURT + 2.26, -0.9), turned([[0.13, 0], [0.13, 0.03]], '#4a8070', s * 0.2 - 0.015, COURT + 2.24, -0.92, { rz: -90, sides: 12 }), taper(0.05, 0.16, 0.02, 0.3, 0.42, COPPER, s * 0.13, COURT + 2.52, -0.98, { rz: s * -26, rx: -10 })]),
  ...figure(0, COURT + 2.28, -0.88, 0.5, COPPER), box(0.018, 0.86, 0.018, GOLD, 0.2, COURT + 2.3, -0.82), turned([[0.085, -0.012], [0.085, 0.012], [0.06, 0.012], [0.06, -0.012], [0.085, -0.012]], GOLD, 0.2, COURT + 3.2, -0.82, { rx: 90, sides: 12, open: true }), box(0.13, 0.03, 0.02, GOLD, 0.2, COURT + 3.29, -0.82),
  // The low wings with their own columns.
  ...pair((s) => [box(0.5, 0.66, 1.3, SANDSTONE, s * 2.04, COURT, -0.42), box(0.58, 0.09, 1.4, CHALK_DARK, s * 2.04, COURT + 0.64, -0.42), ...group([gable(1.36, 0.17, 0.56, SLATE, 0, 0, 0, { ry: 90 }), gable(1.4, 0.13, 0.46, SANDSTONE, 0, 0, 0, { ry: 90 })], s * 2.04, COURT + 0.72, -0.42), ...[-0.18, 0, 0.18].flatMap((x) => column(s * 2.04 + x, 0.34, 0.62, COURT, '#e6d6b2', 0.04)), ...along(6, 1.2, (z) => column(s * 2.04 - s * 0.28, z - 0.42, 0.62, COURT, '#e6d6b2', 0.034)), ...drape(s * 0.645, COURT + 0.62, -0.1, 0.24, 0.62)]),
  // The square: lawns, fountains, lamps, and the limes of the avenue behind.
  ...pair((s) => [bed(s * 1.32, 1.36, 1.7, 1.24, LAWN, 0.035), bed(s * 1.32, 1.36, 1.78, 0.04, CHALK_DARK, 0.03), ...fountain(s * 1.32, 1.36, 0.36, COURT + 0.02, 0.62), ...pair((t) => [bed(s * 1.32 + t * 0.62, 1.36, 0.24, 0.86, t === 1 ? '#d8527a' : '#e3b23f', 0.055), cone(s * 1.32 + t * 0.72, 1.86, COURT, 0.3), cone(s * 1.32 + t * 0.72, 0.86, COURT, 0.3)]), ...[0.62, 1.42, 2.22].flatMap((z) => lamp(s * 0.4, z, COURT, 0.38)), ...[0.75, 1.3, 1.85].flatMap((x) => tree(s * x, -2.05, 1.05, '#6a9a4a')), ...tree(s * 2.2, -1.5, 0.9, '#6a9a4a')]),
];

export const WEST: Readonly<Record<string, readonly Part[]>> = {
  tower_of_london: TOWER_OF_LONDON, windsor_castle: WINDSOR_CASTLE, hampton_court: HAMPTON_COURT,
  chambord: CHAMBORD, louvre: LOUVRE, carcassonne: CARCASSONNE,
  zwinger: ZWINGER, heidelberg_castle: HEIDELBERG_CASTLE, brandenburg_gate: BRANDENBURG_GATE,
};
