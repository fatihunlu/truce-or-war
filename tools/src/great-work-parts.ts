/**
 * What the Great Works (decision 0092) are built of, beside the pieces of the
 * Halls of Heroes and of the Age of Discovery. A Great Work fills 5 x 5
 * tiles; x is to the right, z toward the camera, and what stands on the
 * paving starts at COURT.
 */
import type { Part } from './asset-recipes.js';
import { GLASS, WATER } from './civic-parts.js';
import { CHALK, CHALK_DARK, LAWN, LEAF, group } from './discovery-parts.js';
import { COURT, GOLD, LOG_DARK, box, pair, taper, turned } from './hero-hall-recipes.js';

const WHITE = '#ffffff';
/** The paving reaches this far from the middle. */
export const EDGE = 2.44;

/** The ground of a Great Work: an edged paving. */
export const grounds = (paving: string, edge: string): Part[] => [box(EDGE * 2, 0.07, EDGE * 2, edge, 0, 0, 0), box(EDGE * 2 - 0.12, COURT, EDGE * 2 - 0.12, paving, 0, 0, 0)];
/** The side's carpet from z0 to z1 (toward the camera), edged in gold. */
export const carpet = (z0: number, z1: number, w = 0.46, y = COURT, x = 0): Part[] => [box(w + 0.09, 0.016, z1 - z0, GOLD, x, y - 0.004, (z0 + z1) / 2), box(w, 0.024, z1 - z0 - 0.02, WHITE, x, y - 0.004, (z0 + z1) / 2, { team: true })];
/** A flat bed: lawn, sand or water, by its middle and size. */
export const bed = (x: number, z: number, w: number, d: number, color: string = LAWN, h = 0.02): Part => box(w, h, d, color, x, COURT - 0.004, z);
/** A pool with its stone rim. */
export const pool = (x: number, z: number, w: number, d: number, rim: string = CHALK, base = COURT): Part[] => [box(w, 0.07, d, rim, x, base, z), box(w - 0.1, 0.078, d - 0.1, WATER, x, base, z)];
/** A round basin with a jet of water. */
export const fountain = (x: number, z: number, r: number, base = COURT, jet = 0.4, rim: string = CHALK): Part[] => [
  turned([[r, 0], [r, 0.08]], rim, x, base, z, { sides: 14 }), turned([[r * 0.86, 0], [r * 0.86, 0.088]], WATER, x, base, z, { sides: 14 }),
  ...(jet > 0 ? spout(x, base + 0.06, z, jet) : []),
];
/** Water thrown up: a white column that opens at its top. */
export const spout = (x: number, y: number, z: number, h: number): Part[] => [turned([[0.014, 0], [0.02, h * 0.7], [0.05, h * 0.92], [0.012, h]], '#e6f4fa', x, y, z, { sides: 6 }), turned([[0.07, 0], [0.03, h * 0.16]], '#e6f4fa', x, y, z, { sides: 6 })];

/** The same front on the sides of a block `w` by `d`: `make` draws it for a width, its wall at z = 0. Sides are 0 front, 1 right, 2 back, 3 left. */
export function faces(x: number, z: number, w: number, d: number, base: number, make: (width: number, side: number) => Part[], sides: readonly number[] = [0, 1, 2, 3]): Part[] {
  return sides.flatMap((i) => {
    const a = (i * Math.PI) / 2;
    return group(make(i % 2 === 1 ? d : w, i), x + Math.round(Math.sin(a)) * (w / 2), base, z + Math.round(Math.cos(a)) * (d / 2), i * 90);
  });
}
/** A flat face on a front, its outline [x, y] going round against the clock. Windows are drawn with these: a wall has many. */
const face = (outline: readonly (readonly [number, number])[], color: string, x: number, y: number, z: number): Part => ({ loft: [outline.map(([px, py]) => [px, py, 0] as const)], cap: true, color, p: [x, y, z] });
/** How far a window's frame and its glass stand out from the wall. */
const FRAME = 0.013, PANES = 0.019;
/** A plain window on a front at z, with a frame when it has a colour. */
export const pane = (x: number, y: number, z: number, w: number, h: number, glass: string = GLASS, frame?: string): Part[] => {
  const one = (hw: number, y0: number, y1: number): (readonly [number, number])[] => [[-hw, y0], [hw, y0], [hw, y1], [-hw, y1]];
  return [...(frame === undefined ? [] : [face(one(w / 2 + 0.022, -0.02, h + 0.025), frame, x, y, z + FRAME)]), face(one(w / 2, 0, h), glass, x, y, z + PANES)];
};
/** A window with a pointed head. */
export const lancet = (x: number, y: number, z: number, w: number, h: number, glass: string = GLASS, frame?: string): Part[] => {
  const one = (hw: number, y0: number, up: number): (readonly [number, number])[] => [[-hw, y0], [hw, y0], [hw, h * 0.66], [hw * 0.62, h * 0.66 + (up - h * 0.66) * 0.62], [0, up], [-hw * 0.62, h * 0.66 + (up - h * 0.66) * 0.62], [-hw, h * 0.66]];
  return [...(frame === undefined ? [] : [face(one(w / 2 + 0.024, -0.02, h + 0.04), frame, x, y, z + FRAME)]), face(one(w / 2, 0, h), glass, x, y, z + PANES)];
};
/** A round-headed opening. */
export const arched = (x: number, y: number, z: number, w: number, h: number, color: string = GLASS, frame?: string): Part[] => {
  const one = (hw: number, up: number): (readonly [number, number])[] => [[-hw, 0], [hw, 0], ...Array.from({ length: 7 }, (_, i) => [Math.cos((i * Math.PI) / 6) * hw, up - hw + Math.sin((i * Math.PI) / 6) * hw] as const)];
  return [...(frame === undefined ? [] : [face(one(w / 2 + 0.028, h + 0.028), frame, x, y, z + FRAME)]), face(one(w / 2, h), color, x, y, z + PANES)];
};
/** `n` things in a row about x = 0, over a width. */
export const along = (n: number, w: number, make: (x: number, i: number) => Part[]): Part[] => Array.from({ length: n }, (_, i) => make(((i + 0.5) / n - 0.5) * w, i)).flat();
/** `n` things on a circle, turned to look outward; the first stands toward the camera. */
export const around = (x: number, z: number, r: number, n: number, make: (px: number, pz: number, deg: number, i: number) => Part[], from = 0, sweepDeg = 360): Part[] =>
  Array.from({ length: n }, (_, i) => { const deg = from + (i * sweepDeg) / n, a = (deg * Math.PI) / 180; return make(x + Math.sin(a) * r, z + Math.cos(a) * r, deg, i); }).flat();

/** A wall between two points, with a coping and battlements on both edges when it has a `merlon` colour. */
export function wall(x1: number, z1: number, x2: number, z2: number, h: number, t: number, color: string, o: { readonly base?: number; readonly merlon?: string; readonly cope?: string; readonly step?: number } = {}): Part[] {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(2, Math.round(len / (o.step ?? 0.17)));
  return group([
    box(len, h, t, color, 0, 0, 0), ...(o.cope === undefined ? [] : [box(len, 0.035, t + 0.045, o.cope, 0, h - 0.03, 0)]),
    ...(o.merlon === undefined ? [] : along(n, len, (x) => [box((len / n) * 0.55, 0.085, 0.05, o.merlon!, x, h, t / 2 - 0.02), ...(t > 0.14 ? [box((len / n) * 0.55, 0.05, 0.04, o.merlon!, x, h, -t / 2 + 0.02)] : [])])),
  ], (x1 + x2) / 2, o.base ?? COURT, (z1 + z2) / 2, (Math.atan2(-(z2 - z1), x2 - x1) * 180) / Math.PI);
}
/** Battlements round the top of a round tower. */
export const crown = (x: number, z: number, r: number, y: number, color: string, n = 8): Part[] => around(x, z, r - 0.025, n, (px, pz, deg) => [box((r * 3.4) / n, 0.08, 0.05, color, px, y, pz, { ry: deg })]);
/** Battlements round the top of a square tower. */
export const crest = (x: number, z: number, w: number, d: number, y: number, color: string, step = 0.16): Part[] => faces(x, z, w, d, y, (len) => along(Math.max(2, Math.round(len / step)), len, (px) => [box((len / Math.max(2, Math.round(len / step))) * 0.55, 0.085, 0.05, color, px, 0, -0.025)]));

export interface Tower { readonly base?: number; readonly roof?: string; readonly spire?: number; readonly sides?: number; readonly merlon?: string; readonly band?: string; readonly team?: true; readonly slits?: number; readonly foot?: number }
/** A round tower: a cone for a roof, or battlements. */
export function tower(x: number, z: number, r: number, h: number, stone: string, o: Tower = {}): Part[] {
  const base = o.base ?? COURT, sides = o.sides ?? 12;
  return [
    turned([[r * (o.foot ?? 1.08), 0], [r, h * 0.22], [r, h]], stone, x, base, z, { sides }),
    turned([[r, 0], [r * 1.12, 0.05], [r * 1.12, 0.1]], o.band ?? stone, x, base + h - 0.09, z, { sides }),
    ...(o.merlon === undefined ? [] : crown(x, z, r * 1.12, base + h, o.merlon)),
    ...(o.roof === undefined && !o.team ? [] : [
      turned([[r * 1.24, 0], [r * 0.6, (o.spire ?? 0.5) * 0.52], [0.012, o.spire ?? 0.5]], o.roof ?? WHITE, x, base + h, z, { sides, ...(o.team ? { team: true as const } : {}) }),
      turned([[0.02, 0], [0.03, 0.03], [0.008, 0.11]], GOLD, x, base + h + (o.spire ?? 0.5) - 0.015, z, { sides: 5 }),
    ]),
    ...(o.slits === undefined ? [] : around(x, z, r + 0.004, o.slits, (px, pz, deg) => [box(0.03, 0.11, 0.02, GLASS, px, base + h * 0.58, pz, { ry: deg })])),
  ];
}
/** A steep roof over four walls. */
export const hip = (x: number, z: number, w: number, d: number, h: number, y: number, color: string, over = 0.1, ridge = 1): Part => taper(w + over, d + over, Math.max(0.04, (w - d) * ridge), Math.max(0.04, (d - w) * ridge), h, color, x, y, z);
/** A long house: walls, a hipped roof, and rows of windows on the sides asked for. */
export function range(x: number, z: number, w: number, h: number, d: number, color: string, roof: string, o: { readonly base?: number; readonly pitch?: number; readonly floors?: number; readonly step?: number; readonly frame?: string; readonly trim?: string; readonly sides?: readonly number[]; readonly pane?: number; readonly glass?: string } = {}): Part[] {
  const base = o.base ?? COURT, floors = o.floors ?? 1, storey = h / floors;
  return [
    box(w, h, d, color, x, base, z), box(w + 0.05, 0.04, d + 0.05, o.trim ?? CHALK_DARK, x, base + h - 0.035, z), hip(x, z, w, d, o.pitch ?? 0.3, base + h, roof),
    ...faces(x, z, w, d, base, (len) => Array.from({ length: floors }, (_, f) => along(Math.max(1, Math.round(len / (o.step ?? 0.24))), len - 0.06, (px) => pane(px, storey * (f + 0.3), 0, o.pane ?? 0.075, storey * 0.42, o.glass ?? GLASS, o.frame))).flat(), o.sides ?? [0]),
  ];
}
/** A leafy tree. */
export const tree = (x: number, z: number, s = 1, color: string = LEAF, base = COURT): Part[] => [
  turned([[0.035 * s, 0], [0.025 * s, 0.2 * s]], LOG_DARK, x, base, z, { sides: 5 }), turned([[0.06 * s, 0], [0.17 * s, 0.09 * s], [0.18 * s, 0.2 * s], [0.1 * s, 0.33 * s], [0, 0.38 * s]], color, x, base + 0.15 * s, z, { sides: 7 }),
];
/** A cypress. */
export const cypress = (x: number, z: number, s = 1, base = COURT): Part[] => [turned([[0.02, 0], [0.02, 0.08 * s]], LOG_DARK, x, base, z, { sides: 5 }), turned([[0.03, 0], [0.085 * s, 0.1 * s], [0.07 * s, 0.34 * s], [0, 0.66 * s]], '#3d6640', x, base + 0.06 * s, z, { sides: 7 })];
/** A gilded or stone figure on a plinth, small. */
export const figure = (x: number, y: number, z: number, h: number, color: string = GOLD, plinth?: string): Part[] => {
  const b = plinth === undefined ? 0 : h * 0.4;
  return [
    ...(plinth === undefined ? [] : [box(h * 0.42, b, h * 0.42, plinth, x, y, z)]),
    taper(h * 0.3, h * 0.24, h * 0.24, h * 0.18, h * 0.56, color, x, y + b, z), taper(h * 0.2, h * 0.16, h * 0.34, h * 0.18, h * 0.24, color, x, y + b + h * 0.54, z), turned([[0.02 * h, 0], [h * 0.1, h * 0.07], [h * 0.09, h * 0.16], [0, h * 0.22]], color, x, y + b + h * 0.78, z, { sides: 6 }),
    box(h * 0.07, h * 0.34, h * 0.07, color, x + h * 0.19, y + b + h * 0.66, z, { rz: -28 }),
  ];
};
/** A ring standing or lying in space: `rx` and `rz` tip it. */
export const hoop = (x: number, y: number, z: number, r: number, t: number, color: string, more: { readonly rx?: number; readonly ry?: number; readonly rz?: number; readonly sides?: number } = {}): Part =>
  turned([[r, -t / 2], [r, t / 2], [r - t, t / 2], [r - t, -t / 2], [r, -t / 2]], color, x, y, z, { sides: 18, open: true, ...more });
/** A flight of steps going down toward +z from `y` at z. */
export const stairs = (x: number, z: number, w: number, y: number, run: number, n: number, color: string, base = COURT): Part[] => Array.from({ length: n }, (_, i) => box(w, ((y - base) * (n - i)) / n, run / n + 0.002, color, x, base, z + ((i + 0.5) * run) / n));
/** A dome in few faces: half a ball flattened by `k`, with a gilt finial. */
export const cap = (x: number, z: number, r: number, y: number, color: string, k = 0.8, finial = 0.12, sides = 12): Part[] => [
  turned([[r, 0], [r * 0.93, r * 0.36 * k], [r * 0.7, r * 0.72 * k], [r * 0.37, r * 0.93 * k], [0, r * k]], color, x, y, z, { sides }),
  ...(finial > 0 ? [turned([[0.016, 0], [0.026, finial * 0.3], [0.007, finial]], GOLD, x, y + r * k - 0.01, z, { sides: 5 })] : []),
];
/** Ribs up a dome, along its outline of [radius, height] points. */
export const ribs = (x: number, y: number, z: number, outline: readonly (readonly [number, number])[], n: number, t: number, color: string): Part[] => around(x, z, 1, n, (_px, _pz, deg) => outline.slice(1).map(([r1, y1], i): Part => {
  const [r0, y0] = outline[i]!, a = (deg * Math.PI) / 180, r = (r0 + r1) / 2, len = Math.hypot(r1 - r0, y1 - y0);
  // A box stands on its base: set it half its length down the rib from the middle.
  const lean = Math.atan2(r1 - r0, y1 - y0), rb = r - (Math.sin(lean) * len) / 2;
  return box(t, len + 0.008, t, color, x + Math.sin(a) * rb, y + (y0 + y1) / 2 - (Math.cos(lean) * len) / 2, z + Math.cos(a) * rb, { ry: deg, rx: (lean * 180) / Math.PI });
}), 180 / n);
/** Half a dome, its cut side to the back of `ry` (0 bulges toward the camera). */
export function halfDome(x: number, y: number, z: number, r: number, color: string, ry = 0, k = 0.8): Part[] {
  const rows = [[1, 0], [0.93, 0.36], [0.7, 0.72], [0.37, 0.93], [0.02, 1]].map(([q, up]) => Array.from({ length: 9 }, (_, i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180; return [Math.sin(a) * r * q!, r * up! * k, Math.cos(a) * r * q!] as const; }));
  return group([{ loft: rows, color, p: [0, 0, 0] }], x, y, z, ry);
}
/** Half a drum for a half dome to stand on. */
export const halfDrum = (x: number, y: number, z: number, r: number, h: number, color: string, ry = 0): Part[] =>
  group([{ loft: [0, h].map((up) => Array.from({ length: 9 }, (_, i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180; return [Math.sin(a) * r, up, Math.cos(a) * r] as const; })), color, p: [0, 0, 0] }], x, y, z, ry);
/** A banner of the side hanging flat on a front at z, a gilt rod above. */
export const drape = (x: number, y: number, z: number, w: number, h: number): Part[] => [box(w + 0.05, 0.025, 0.03, GOLD, x, y + h, z), box(w, h, 0.02, WHITE, x, y, z, { team: true }), box(w, 0.025, 0.026, GOLD, x, y + 0.03, z)];
/** Twins on both sides of the middle. */
export const twins = pair;
