/**
 * Pieces the Age of Discovery builds with (decision 0086, phase 3): limewashed
 * walls with white corner stones, rows of tall sash windows, mansard and hipped
 * roofs with dormers, cupolas, clocks and lamps. Fronts face the camera (+z).
 */
import type { Part } from './asset-recipes.js';
import { GLOW, TIMBER } from './civic-parts.js';
import { GOLD, box, gable, pair, taper, turned } from './hero-hall-recipes.js';

/** Warm limewash, the age's usual wall. */
export const STUCCO = '#efdcae';
export const OCHRE = '#dfae5e';
export const ROSE = '#b8614a';
export const ROSE_DARK = '#8d4635';
/** White stone: corners, frames and cornices. */
export const CHALK = '#f6f1e4';
export const CHALK_DARK = '#d9cfba';
export const LEADEN = '#7f8d99';
export const PANE = '#4d6678';
export const IRON = '#34373b';
export const LEAF = '#4f7a3e';
export const LAWN = '#6f9450';
export const GRAVEL = '#dccfb2';
export const ROPE = '#d9cba8';
export const OAK = '#8a6238';
export const OAK_DARK = '#5a3e26';
export const PLANK = '#c39a63';
const WHITE = '#ffffff';

/** A group of parts moved, turned about its own origin by `ry` degrees and scaled. */
export function group(parts: readonly Part[], x: number, y: number, z: number, ry = 0, s = 1): Part[] {
  const a = (ry * Math.PI) / 180;
  const c = Math.cos(a), n = Math.sin(a);
  return parts.map((part): Part => {
    const [px, py, pz] = part.p ?? [0, 0, 0];
    return { ...part, p: [x + (px * c + pz * n) * s, y + py * s, z + (-px * n + pz * c) * s], ry: (part.ry ?? 0) + ry, s: (part.s ?? 1) * s };
  });
}

/** A tall sash window on a front at z: white frame, two panes and the bar between them. */
export const sash = (x: number, y: number, z: number, w = 0.1, h = 0.22, glass: string = PANE): Part[] => [
  box(w + 0.05, h + 0.05, 0.03, CHALK, x, y - 0.025, z), box(w, h, 0.04, glass, x, y, z + 0.004), box(w + 0.01, 0.02, 0.046, CHALK, x, y + h * 0.5, z + 0.004),
];

/** `n` sash windows along a front `w` wide; those in `lit` glow, those in `skip` are left out. */
export const sashes = (x: number, y: number, z: number, w: number, n: number, h = 0.22, lit: readonly number[] = [], skip: readonly number[] = []): Part[] =>
  Array.from({ length: n }, (_, i) => (skip.includes(i) ? [] : sash(x + ((i + 0.5) / n - 0.5) * w, y, z, Math.min(0.11, (w / n) * 0.5), h, lit.includes(i) ? GLOW : PANE))).flat();

/** White corner stones up both front corners of a wall, long and short by turns. */
export const quoins = (x: number, front: number, w: number, h: number, base: number, color: string = CHALK): Part[] =>
  pair((s) => Array.from({ length: Math.floor(h / 0.1) }, (_, i) => box(i % 2 ? 0.07 : 0.11, 0.08, 0.05, color, x + s * (w / 2 - (i % 2 ? 0.02 : 0.04)), base + 0.01 + i * 0.1, front - 0.01)));

export interface House {
  readonly wall?: string;
  readonly floors?: number;
  /** Windows in a row; 0 for none. */
  readonly windows?: number;
  /** Windows that glow, counted along the rows from the ground up. */
  readonly lit?: readonly number[];
  /** Window places left empty, counted the same way. */
  readonly skip?: readonly number[];
  readonly corners?: boolean;
}

/** A house of the age: a plinth, walls with corner stones, a string course under each upper floor, a cornice and rows of windows on the front. */
export function house(x: number, z: number, w: number, h: number, d: number, base: number, o: House = {}): Part[] {
  const floors = o.floors ?? 2;
  const n = o.windows ?? Math.max(2, Math.round(w / 0.24));
  const front = z + d / 2;
  const storey = (h - 0.06) / floors;
  const out: Part[] = [
    box(w, h, d, o.wall ?? STUCCO, x, base, z),
    box(w + 0.05, 0.06, d + 0.05, CHALK_DARK, x, base, z),
    box(w + 0.1, 0.06, d + 0.1, CHALK, x, base + h - 0.05, z),
  ];
  if (o.corners !== false) out.push(...quoins(x, front, w, h - 0.06, base));
  for (let f = 0; f < floors; f++) {
    if (f > 0) out.push(box(w + 0.03, 0.03, d + 0.03, CHALK, x, base + f * storey, z));
    if (n === 0) continue;
    const on = (list: readonly number[] | undefined): number[] => (list ?? []).filter((i) => Math.floor(i / n) === f).map((i) => i % n);
    out.push(...sashes(x, base + f * storey + storey * 0.24, front, w - 0.14, n, storey * 0.56, on(o.lit), on(o.skip)));
  }
  return out;
}

/** A dormer standing in a roof slope, its window toward the camera. */
export const dormer = (x: number, y: number, z: number, lit = false): Part[] => [
  box(0.15, 0.13, 0.2, CHALK, x, y, z - 0.08), box(0.085, 0.09, 0.21, lit ? GLOW : PANE, x, y + 0.02, z - 0.08),
  gable(0.24, 0.07, 0.21, CHALK, x, y + 0.12, z - 0.08, { ry: 90 }),
];

/** A mansard roof in the side's colour: steep below, nearly flat above, `n` dormers along the front. */
export const mansard = (x: number, z: number, w: number, d: number, h: number, base: number, n = 0, lit: readonly number[] = []): Part[] => [
  taper(w + 0.12, d + 0.12, w - 0.1, d - 0.16, h * 0.7, WHITE, x, base, z, { team: true }),
  box(w - 0.06, 0.025, d - 0.12, CHALK_DARK, x, base + h * 0.7, z),
  taper(w - 0.1, d - 0.16, Math.max(0.05, w - d), 0.05, h * 0.3, WHITE, x, base + h * 0.7 + 0.02, z, { team: true }),
  ...Array.from({ length: n }, (_, i) => dormer(x + ((i + 0.5) / n - 0.5) * (w - 0.16), base + 0.03, z + d / 2 + 0.02, lit.includes(i))).flat(),
];

/** A hipped roof in the side's colour. */
export const hipped = (x: number, z: number, w: number, d: number, h: number, base: number): Part => taper(w + 0.14, d + 0.14, Math.max(0.05, w - d), Math.max(0.05, d - w), h, WHITE, x, base, z, { team: true });

/** A brick chimney stack with its pots, smoking. */
export const stack = (x: number, z: number, base: number, h: number): Part[] => [
  box(0.17, h, 0.12, ROSE, x, base, z), box(0.21, 0.035, 0.16, CHALK_DARK, x, base + h - 0.05, z),
  turned([[0.03, 0], [0.024, 0.08]], ROSE_DARK, x - 0.045, base + h - 0.01, z, { sides: 6 }),
  { ...turned([[0.03, 0], [0.024, 0.1]], ROSE_DARK, x + 0.045, base + h - 0.01, z, { sides: 6 }), smoke: true },
];

/** A railing of small balusters along a front, a pier with a ball at each end. */
export const balustrade = (x: number, z: number, w: number, y: number, ry = 0): Part[] => group([
  box(w, 0.025, 0.045, CHALK, 0, 0.09, 0), box(w, 0.02, 0.04, CHALK_DARK, 0, 0, 0),
  ...Array.from({ length: Math.max(2, Math.round(w / 0.09)) }, (_, i, all = Math.max(2, Math.round(w / 0.09))) => box(0.028, 0.08, 0.028, CHALK, ((i + 0.5) / all - 0.5) * w, 0.015, 0)),
  ...pair((s) => [box(0.06, 0.13, 0.06, CHALK, (s * w) / 2, 0, 0), turned([[0, 0], [0.035, 0.03], [0, 0.07]], CHALK, (s * w) / 2, 0.13, 0, { sides: 6 })]),
], x, y, z, ry);

/** The upper half of a disc on a front at z, `d` deep: a round gable or a fanlight. */
export function halfDisc(x: number, y: number, z: number, r: number, d: number, color: string, more: { readonly team?: true } = {}): Part[] {
  const row = (at: number): (readonly [number, number, number])[] => Array.from({ length: 13 }, (_, i) => [Math.cos((i * Math.PI) / 12) * r, Math.sin((i * Math.PI) / 12) * r, at] as const);
  return [{ loft: [row(d)], cap: true, color, p: [x, y, z], ...more }, { loft: [row(0), row(d)], color, p: [x, y, z], ...more }];
}

/** A clock face on a front at z. */
export const clock = (x: number, y: number, z: number, r: number): Part[] => [
  turned([[r * 1.18, 0], [r * 1.18, 0.02]], GOLD, x, y, z, { rx: 90, sides: 14 }), turned([[r, 0], [r, 0.03]], CHALK, x, y, z, { rx: 90, sides: 14 }),
  box(r * 0.16, r * 0.75, 0.012, IRON, x, y, z + 0.03), box(r * 0.6, r * 0.16, 0.012, IRON, x + r * 0.26, y - r * 0.08, z + 0.03),
];

/** A weathervane: a gilt ball, the rod and an arrow. */
export const vane = (x: number, y: number, z: number): Part[] => [
  turned([[0, 0], [0.045, 0.04], [0, 0.09]], GOLD, x, y, z, { sides: 7 }), box(0.018, 0.26, 0.018, GOLD, x, y + 0.07, z),
  box(0.2, 0.02, 0.016, GOLD, x, y + 0.24, z), taper(0.07, 0.016, 0, 0.016, 0.07, GOLD, x + 0.13, y + 0.25, z, { rz: -90 }), box(0.06, 0.07, 0.014, GOLD, x - 0.09, y + 0.215, z),
];

/** An open lantern on a roof: lit arches, a dome in the side's colour and a weathervane. `r` is half its width, `h` the height of its arches. */
export const cupola = (x: number, z: number, r: number, h: number, base: number, top = true): Part[] => [
  turned([[r * 1.3, 0], [r * 1.3, 0.06]], CHALK, x, base, z, { sides: 8 }),
  turned([[r * 0.8, 0], [r * 0.8, h]], GLOW, x, base + 0.06, z, { sides: 8 }),
  ...[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((deg) => box(0.045, h, 0.045, CHALK, x + Math.sin((deg * Math.PI) / 180) * r, base + 0.06, z + Math.cos((deg * Math.PI) / 180) * r, { ry: deg })),
  turned([[r * 1.25, 0], [r * 1.25, 0.05]], CHALK, x, base + 0.06 + h, z, { sides: 8 }),
  turned([[r * 1.2, 0], [r * 1.16, r * 0.4], [r * 0.8, r * 0.95], [r * 0.3, r * 1.25], [0, r * 1.32]], WHITE, x, base + 0.11 + h, z, { sides: 8, team: true }),
  ...(top ? vane(x, base + 0.1 + h + r * 1.28, z) : []),
];

/** A street lamp with its light. */
export const lamp = (x: number, z: number, base: number, h = 0.42): Part[] => [
  turned([[0.05, 0], [0.02, 0.06], [0.018, h]], IRON, x, base, z, { sides: 6 }), turned([[0.034, 0], [0.066, 0.08], [0.045, 0.13]], '#ffd98a', x, base + h, z, { sides: 6 }), turned([[0.045, 0], [0, 0.05]], IRON, x, base + h + 0.12, z, { sides: 6 }),
];

/** A flag of the side flying from a pole. */
export const flag = (x: number, z: number, base: number, h: number, w = 0.34, pole: string = TIMBER): Part[] => [
  turned([[0.026, 0], [0.016, h]], pole, x, base, z, { sides: 6 }), turned([[0, 0], [0.035, 0.03], [0, 0.07]], GOLD, x, base + h - 0.01, z, { sides: 6 }),
  box(w * 0.52, w * 0.56, 0.016, WHITE, x + w * 0.27, base + h - w * 0.62, z + 0.015, { ry: -14, team: true }), box(w * 0.52, w * 0.56, 0.016, WHITE, x + w * 0.76, base + h - w * 0.65, z + 0.02, { ry: 12, team: true }),
];

/** A clipped ball tree in a white tub. */
export const topiary = (x: number, z: number, base: number, s = 1): Part[] => group([
  taper(0.2, 0.2, 0.24, 0.24, 0.14, CHALK, 0, 0, 0), box(0.035, 0.16, 0.035, TIMBER, 0, 0.13, 0),
  turned([[0, 0], [0.1, 0.04], [0.14, 0.12], [0.1, 0.21], [0, 0.26]], LEAF, 0, 0.24, 0, { sides: 8 }),
], x, base, z, 0, s);

/** A tree clipped to a cone. */
export const cone = (x: number, z: number, base: number, h = 0.42): Part => turned([[0.11, 0], [0.12, 0.05], [0, h]], LEAF, x, base, z, { sides: 7 });

/** A gun on its carriage, its muzzle toward +z. */
export const gun = (x: number, z: number, base: number, ry = 0, s = 1): Part[] => group([
  ...pair((e) => [
    turned([[0.13, 0], [0.13, 0.035]], OAK, e * 0.13 - 0.0175, 0.13, 0.04, { rz: -90, sides: 10 }), turned([[0.035, 0], [0.035, 0.05]], IRON, e * 0.13 - 0.025, 0.13, 0.04, { rz: -90, sides: 6 }),
    box(0.035, 0.09, 0.46, OAK_DARK, e * 0.065, 0.11, -0.08, { rx: -14 }),
  ]),
  turned([[0.05, 0], [0.075, 0.03], [0.07, 0.2], [0.05, 0.5], [0.062, 0.53], [0.062, 0.56]], '#b98a3e', 0, 0.235, -0.18, { rx: 84, sides: 9 }),
], x, base, z, ry, s);

/** Round shot in a pyramid. */
export const shot = (x: number, z: number, base: number, r = 0.045): Part[] => {
  const ball = (dx: number, dy: number, dz: number): Part => turned([[0, 0], [r, r * 0.6], [r, r * 1.4], [0, r * 2]], IRON, x + dx * r * 2, base + dy, z + dz * r * 2, { sides: 6 });
  return [...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => ball(i, 0, k))), ...[-0.5, 0.5].flatMap((i) => [-0.5, 0.5].map((k) => ball(i, r * 1.45, k))), ball(0, r * 2.9, 0)];
};

/** A barrel with its hoops. */
export const cask = (x: number, z: number, base: number, s = 1, color = OAK): Part[] => group([
  turned([[0.065, 0], [0.085, 0.09], [0.065, 0.19]], color, 0, 0, 0, { sides: 9 }), turned([[0.083, 0], [0.083, 0.018]], IRON, 0, 0.045, 0, { sides: 9 }), turned([[0.083, 0], [0.083, 0.018]], IRON, 0, 0.125, 0, { sides: 9 }),
], x, base, z, 0, s);

/** A chest or crate with its battens. */
export const crate = (x: number, z: number, base: number, w = 0.2, ry = 0, color = PLANK): Part[] => group([
  box(w, w * 0.8, w * 0.85, color, 0, 0, 0), box(w + 0.015, w * 0.14, w * 0.87, OAK, 0, w * 0.06, 0), box(w + 0.015, w * 0.14, w * 0.87, OAK, 0, w * 0.6, 0), box(w * 0.12, w * 0.81, w * 0.88, OAK, 0, 0, 0),
], x, base, z, ry);

/** A sack standing with its neck tied. */
export const sack = (x: number, z: number, base: number, color = '#e3d3ab', s = 1): Part => ({ ...turned([[0.07, 0], [0.095, 0.05], [0.08, 0.14], [0.028, 0.175], [0.05, 0.21]], color, x, base, z, { sides: 7 }), s });

/** An awning in stripes of the side's colour and white, sloping toward the camera, on two poles. */
export const awning = (x: number, z: number, w: number, d: number, y: number, base: number, color: string = CHALK): Part[] => {
  const n = Math.max(3, Math.round(w / 0.12) | 1);
  return [
    ...pair((s) => [box(0.03, y - base - 0.03, 0.03, TIMBER, x + s * (w / 2 - 0.03), base, z + d / 2 - 0.03)]),
    ...Array.from({ length: n }, (_, i): Part => box(w / n, 0.025, d, i % 2 ? color : WHITE, x + ((i + 0.5) / n - 0.5) * w, y, z, { rx: 16, ...(i % 2 ? {} : { team: true }) })),
  ];
};

/** Coasts as [latitude, west, east] from the south up, in degrees: the Old World, the New, and the far south. */
const LANDS: readonly { readonly color: string; readonly rows: readonly (readonly [number, number, number])[] }[] = [
  { color: '#a9b765', rows: [[-34, 18, 27], [-16, 12, 40], [0, 9, 43], [10, -16, 51], [30, -12, 34], [36, -6, 11]] },
  { color: '#8fae5e', rows: [[36, -9, 48], [46, -2, 60], [58, 4, 70], [70, 20, 75]] },
  { color: '#c2b26a', rows: [[8, 76, 79], [22, 69, 110], [36, 48, 122], [52, 60, 140], [68, 70, 170]] },
  { color: '#8fae5e', rows: [[-52, -73, -68], [-34, -73, -55], [-14, -77, -39], [4, -79, -51], [11, -76, -66]] },
  { color: '#b7ad66', rows: [[15, -95, -86], [30, -115, -82], [46, -124, -66], [60, -140, -64], [70, -160, -80]] },
  { color: '#cfae6a', rows: [[-38, 140, 148], [-26, 114, 153], [-13, 130, 143]] },
];

/** A globe on its stand in a gilt ring; `land` is false for one of the heavens. */
export const globe = (x: number, z: number, base: number, r: number, land = true): Part[] => {
  const c = base + r * 1.75;
  const at = (lat: number, lon: number, out: number): readonly [number, number, number] => {
    const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180;
    return [Math.sin(a) * Math.cos(b) * r * out, Math.sin(b) * r * out, Math.cos(a) * Math.cos(b) * r * out];
  };
  return [
    turned([[r * 0.75, 0], [r * 0.75, r * 0.12], [r * 0.2, r * 0.26], [r * 0.2, r * 0.6], [r * 0.45, r * 0.8]], OAK_DARK, x, base, z, { sides: 8 }),
    turned([-90, -66, -44, -22, 0, 22, 44, 66, 90].map((lat) => [Math.cos((lat * Math.PI) / 180) * r, r + Math.sin((lat * Math.PI) / 180) * r] as const), land ? '#4d92bb' : '#2d3f6e', x, c - r, z, { sides: 18 }),
    // Turned so that the ocean between the worlds faces the camera, a little from above.
    ...(land
      ? LANDS.map(({ color, rows }): Part => ({ loft: rows.map(([lat, w, e]) => [0, 0.25, 0.5, 0.75, 1].map((t) => at(lat, w + (e - w) * t + 28, 1.03))), color, p: [x, c, z] }))
      : [[62, -40], [48, 12], [30, -52], [34, 40], [14, -18], [8, 26], [-8, -44], [-14, 4], [24, 8], [52, 60], [40, -14]].map(([lat, lon]): Part => { const [px, py, pz] = at(lat!, lon!, 1); return turned([[0, -0.012], [0.016, 0], [0, 0.012]], '#ffe08a', x + px, c + py, z + pz, { sides: 4 }); })),
    turned([[r * 1.17, 0], [r * 1.17, 0.03], [r * 1.02, 0.03], [r * 1.02, 0]], GOLD, x, c - 0.015, z, { sides: 18, open: true }),
    turned([[r * 1.13, 0], [r * 1.13, 0.025], [r * 1.02, 0.025], [r * 1.02, 0]], GOLD, x, c, z - 0.012, { sides: 18, open: true, rx: 90, ry: 90 }),
  ];
};
