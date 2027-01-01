/**
 * Ships (decisions 0069, 0085): 'unit:<ship>_<nation>@<level>:<part>'. They
 * face +z with their waterline at y = 0. Hulls are lofted from cross-sections
 * in three manners of building: the round ships of the west, the low galleys
 * of the south, the flat-bowed junks of the east. The sails carry the side's
 * colour, their cut and badge the nation; every bought level adds to the hull:
 * castles, fighting tops, shields, guns, gilding. The renderer
 * (packages/render/src/machines.ts) fills the sails, pulls the oars and puts
 * figures of the nation where the hull's `spots` are.
 */
import { NATIONS } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { BLACK, BRONZE, CREAM, GOLD, IRON, LEATHER, STEEL, TEAM, WHITE, box, pair, taper, turned } from './hero-recipes.js';
import { LOOKS } from './infantry-recipes.js';

export type P3 = readonly [number, number, number];
type Side = -1 | 1;

export const MAST = '#6a4a2e';
const ROPE = '#cdb98f';
export const DECK = '#b58d5c';
const FOAM = '#eef6f5';

/* ------------------------------------------------------------------- hulls */

type Manner = 'west' | 'south' | 'east';
const MANNER: Readonly<Record<string, Manner>> = { england: 'west', france: 'west', germany: 'west', russia: 'west', turkiye: 'south', mongolia: 'east', china: 'east', japan: 'east' };
export const WOOD: Readonly<Record<Manner, { readonly low: string; readonly side: string; readonly rail: string }>> = {
  west: { low: '#4b3524', side: '#7a5434', rail: '#553a25' }, south: { low: '#5a2f22', side: '#94633a', rail: '#6b432a' }, east: { low: '#3d3a38', side: '#6e4630', rail: '#8a3227' },
};

export interface Hull {
  readonly len: number;
  readonly beam: number;
  /** Height of the rail amidships, and how much it rises to the bow and to the stern. */
  readonly free: number;
  readonly fore: number;
  readonly aft: number;
  /** Width of the bow and of the stern as a share of the beam: 0 is a point. */
  readonly bow: number;
  readonly stern: number;
}
const smooth = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
const KEEL = 0.17;
const BULWARK = 0.1;
export const halfBeam = (h: Hull, t: number): number => {
  const wide = h.beam / 2;
  if (t < 0.36) return wide * (h.stern + (1 - h.stern) * Math.sin((t / 0.36) * (Math.PI / 2)));
  if (t > 0.52) return wide * Math.max(0.03, 1 - (1 - h.bow) * ((t - 0.52) / 0.48) ** 2.1);
  return wide;
};
export const railAt = (h: Hull, t: number): number => h.free + (t < 0.5 ? h.aft * ((0.5 - t) / 0.5) ** 2 : h.fore * ((t - 0.5) / 0.5) ** 2.2);
/** A point of the side: `t` from stern (0) to bow (1), `s` from keel (0) to rail (1), pushed `out` from it. */
export function sideAt(h: Hull, t: number, s: number, side: Side, out = 0): P3 {
  const y = -KEEL + (railAt(h, t) + KEEL) * s;
  // The stem and the sternpost lean out over the water.
  const lean = (1 - s) * (0.2 * smooth((t - 0.62) / 0.38) - 0.1 * smooth((0.3 - t) / 0.3)) * h.beam * 1.4;
  return [side * (halfBeam(h, t) * s ** 0.42 * (0.84 + 0.16 * s) + out), y, h.len * (t - 0.5) - lean];
}
export const deckAt = (h: Hull, t: number): number => railAt(h, t) - BULWARK;
const SECTIONS = [0, 0.12, 0.26, 0.42, 0.58, 0.72, 0.84, 0.94, 1];

/** A strip of planking along both sides from `s0` to `s1`. */
export const strake = (h: Hull, s: readonly number[], color: string, out = 0, sections: readonly number[] = SECTIONS, team = false): Part[] => pair((side) => [
  { loft: sections.map((t) => (side > 0 ? s : [...s].reverse()).map((k) => sideAt(h, t, k, side, out))), color, ...(team ? TEAM : {}) },
]);

export function hull(h: Hull, wood: { readonly low: string; readonly side: string; readonly rail: string }, stripe = true): Part[] {
  const ends = [0, 1].map((t): Part => {
    const ring = [...[1, 0.8, 0.55, 0.3, 0.1].map((s) => sideAt(h, t, s, -1)), ...[0.1, 0.3, 0.55, 0.8, 1].map((s) => sideAt(h, t, s, 1))];
    return { loft: [t === 0 ? ring.reverse() : ring], color: wood.side, cap: true };
  });
  const inside = SECTIONS.map((t): P3[] => {
    const [w, y, z] = [Math.max(0.01, halfBeam(h, t) - 0.03), railAt(h, t), h.len * (t - 0.5)];
    return [[w, y, z], [w * 0.97, y - BULWARK, z], [-w * 0.97, y - BULWARK, z], [-w, y, z]];
  });
  return [
    ...strake(h, [0.02, 0.3, 0.56], wood.low), ...strake(h, [0.56, 0.8], wood.side), ...strake(h, [0.8, 0.93], stripe ? WHITE : wood.side, 0, SECTIONS, stripe), ...strake(h, [0.93, 1], wood.rail),
    // A wale stands out along the side, and the rail has a top.
    ...strake(h, [0.55, 0.585], wood.rail, 0.014), ...strake(h, [0.955, 1], wood.rail, 0.016), ...ends,
    ...pair((side) => [{ loft: SECTIONS.map((t) => (side > 0 ? [0.016, -0.034] : [-0.034, 0.016]).map((out) => sideAt(h, t, 1, side, out))), color: wood.rail } satisfies Part]),
    { loft: inside.map((r) => [r[0]!, r[1]!]), color: wood.side }, { loft: inside.map((r) => [r[1]!, r[2]!]), color: DECK }, { loft: inside.map((r) => [r[2]!, r[3]!]), color: wood.side },
  ];
}

/** A raised deck from `t0` to `t1`, `up` above the rail, with a panelled front and a rail of its own. */
export function castle(h: Hull, t0: number, t1: number, up: number, wall: string, trim: string): Part[] {
  const ts = [t0, (t0 + t1) / 2, t1];
  const at = (t: number, side: number, y: number, out = 0): P3 => [side * (halfBeam(h, t) + 0.012 + out), y, h.len * (t - 0.5)];
  const top = Math.max(railAt(h, t0), railAt(h, t1)) + up;
  const wallOf = (y0: (t: number) => number, y1: number, color: string, out = 0): Part[] => pair((side) => [{ loft: ts.map((t) => (side > 0 ? [at(t, 1, y0(t), out), at(t, 1, y1, out)] : [at(t, -1, y1, out), at(t, -1, y0(t), out)])), color }]);
  const across = (t: number, front: boolean): Part => {
    const y = deckAt(h, t);
    const ring = [at(t, -1, top), at(t, -1, y), at(t, 1, y), at(t, 1, top)];
    return { loft: [front ? ring : ring.reverse()], color: wall, cap: true };
  };
  return [
    ...wallOf((t) => railAt(h, t) - 0.02, top, wall), across(t0, false), across(t1, true),
    { loft: ts.map((t) => [at(t, 1, top), at(t, -1, top)]), color: DECK },
    ...wallOf(() => top - 0.035, top + 0.055, trim, 0.012), ...pair((side) => [{ loft: ts.map((t) => (side > 0 ? [at(t, 1, top + 0.055, 0.012), at(t, 1, top, -0.02)] : [at(t, -1, top, -0.02), at(t, -1, top + 0.055, 0.012)])), color: trim } satisfies Part]),
    ...[t0, t1].map((t) => box(halfBeam(h, t) * 2 + 0.05, 0.09, 0.028, trim, 0, top - 0.035, h.len * (t - 0.5))),
  ];
}
export const castleTop = (h: Hull, t0: number, t1: number, up: number): number => Math.max(railAt(h, t0), railAt(h, t1)) + up;

/* ------------------------------------------------------------------- sails */

/** Where a point of the cloth hangs: `u` across, `v` from the yard (0) to the foot (1), both 0 to 1. */
type Cloth = (u: number, v: number) => P3;
const steps = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);
/** The cloth from corner to corner in (u, v), lifted `off` on both faces so that what is sewn on lies on it. */
function patch(cloth: Cloth, [a, b, c, d]: readonly (readonly [number, number])[], color: string, off: number, nu: number, nv: number, more: { team?: true } = {}): Part[] {
  const grid = (lift: number, flip: boolean): P3[][] => steps(nv).map((j) => {
    const row = steps(nu).map((i): P3 => {
      const lerp = (k: 0 | 1): number => (a![k] * (1 - i) + b![k] * i) * (1 - j) + (d![k] * (1 - i) + c![k] * i) * j;
      const [x, y, z] = cloth(lerp(0), lerp(1));
      return [x, y, z + lift];
    });
    return flip ? row.reverse() : row;
  });
  return [{ loft: grid(off, true), color, ...more }, { loft: grid(-off, false), color, ...more }];
}
const rect = (u0: number, u1: number, v0: number, v1: number): [number, number][] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const lozenge = (u: number, v: number, du: number, dv: number): [number, number][] => [[u - du, v], [u, v - dv], [u + du, v], [u, v + dv]];

type Cut = 'square' | 'lateen' | 'junk';
/** `cut` and `badge` are the nation's own unless named; `plain` canvas is undyed. */
export interface Sail { readonly z: number; readonly top: number; readonly w: number; readonly h: number; readonly cut?: Cut; readonly plain?: true; readonly badge?: string }
const square = ({ z, top, w, h }: Sail): Cloth => (u, v) => {
  const x = u * 2 - 1;
  return [x * (w / 2) * (0.94 + 0.08 * v), top - h * v + 0.07 * h * v ** 3 * (1 - x * x), z + 0.045 + 0.27 * h * Math.sin(Math.PI * Math.min(1, 0.1 + v * 0.78)) * (1 - 0.62 * x * x)];
};
/** A three-cornered sail on a long slanting yard, set across the ship. */
const lateen = ({ z, top, w, h }: Sail): Cloth => (u, v) => {
  const [ax, ay, bx, by, cx, cy] = [-0.68 * w, top - h * 0.9, 0.56 * w, top + h * 0.3, 0.5 * w, top - h * 0.95];
  const b = 1 - v;
  const x = ax + u * ((bx - ax) * b + (cx - ax) * v);
  const y = ay + u * ((by - ay) * b + (cy - ay) * v);
  return [x, y, z + 0.05 + 0.2 * h * Math.sin(Math.PI * Math.min(1, 0.08 + v * 0.7)) * u + 0.16 * (0.5 - u)];
};
/** A fan of cloth stiffened by battens. */
const junk = ({ z, top, w, h }: Sail): Cloth => (u, v) => {
  const x = u * 1.0 - 0.42;
  const peak = 0.26 * h * (1 - v) * (0.45 - x);
  return [x * w * (1.08 - 0.1 * (1 - v)), top - h * v + peak, z + 0.05 + 0.06 * h * Math.sin(Math.PI * v) + 0.05 * Math.abs(Math.sin(v * Math.PI * 4)) * h * 0.5 * (1 - (2 * u - 1) ** 2 * 0.5)];
};

const CUTS: Readonly<Record<Cut, (s: Sail) => Cloth>> = { square, lateen, junk };

/** The nation's badge on its main sail. */
const BADGE: Readonly<Record<string, (c: Cloth, trim: string) => Part[]>> = {
  england: (c, t) => [...patch(c, rect(0.44, 0.56, 0.06, 0.94), t, 0.012, 1, 6), ...patch(c, rect(0.08, 0.92, 0.36, 0.5), t, 0.014, 6, 1)],
  france: (c, t) => ([[0.5, 0.26], [0.27, 0.62], [0.73, 0.62]] as const).flatMap(([u, v]) => [
    ...patch(c, lozenge(u, v, 0.055, 0.17), t, 0.026, 2, 2), ...[-1, 1].flatMap((k) => patch(c, [[u, v + 0.06], [u + k * 0.06, v - 0.09], [u + k * 0.13, v - 0.04], [u + k * 0.05, v + 0.09]].map((q) => q as [number, number]), t, 0.024, 1, 1)), ...patch(c, rect(u - 0.08, u + 0.08, v + 0.04, v + 0.075), t, 0.032, 2, 1),
  ]),
  germany: (c, t) => [...patch(c, rect(0.4, 0.6, 0.1, 0.84), CREAM, 0.011, 2, 5), ...patch(c, rect(0.18, 0.82, 0.32, 0.6), CREAM, 0.012, 5, 2), ...patch(c, rect(0.44, 0.56, 0.14, 0.8), t, 0.018, 1, 5), ...patch(c, rect(0.22, 0.78, 0.38, 0.54), t, 0.02, 5, 1)],
  // A gilt eagle edged in black, for the ships of the Age of Discovery.
  eagle: (c) => [[BLACK, 0.02, 0.012], [GOLD, 0, 0.022]].flatMap(([color, e, off]) => {
    const [k, w, o] = [color as string, e as number, off as number];
    return [
      ...patch(c, lozenge(0.5, 0.52, 0.075 + w, 0.24 + w), k, o, 2, 2), ...patch(c, rect(0.465 - w, 0.555 + w, 0.17 - w, 0.27 + w), k, o, 1, 1),
      // Wings raised, three feathers each, and the tail.
      ...[-1, 1].flatMap((s) => [[0.31, 0.2], [0.27, 0.36], [0.2, 0.5]].flatMap(([out, v]) => patch(c, [[0.5 + s * 0.04, 0.4 - w], [0.5 + s * (out! + w), v! - w], [0.5 + s * (out! + w - 0.03), v! + 0.1 + w], [0.5 + s * 0.04, 0.56 + w]], k, o, 2, 1))),
      ...patch(c, [[0.46 - w, 0.68], [0.54 + w, 0.68], [0.61 + w, 0.86 + w], [0.39 - w, 0.86 + w]], k, o, 1, 1),
    ];
  }),
  russia: (c) => [...[0.12, 0.44, 0.76].flatMap((v) => patch(c, rect(0, 1, v, v + 0.13), CREAM, 0.012, 6, 1))],
  // A crescent in five pieces, open toward the yard's high end, and a star.
  turkiye: (c) => [...[0, 1, 2, 3, 4].flatMap((i) => {
    const at = (k: number, r: number): [number, number] => [0.64 + Math.cos(1.25 + k * 0.76) * r * 0.72, 0.45 + Math.sin(1.25 + k * 0.76) * r];
    const thick = (k: number): number => 0.285 - 0.12 * Math.sin((k / 5) * Math.PI);
    return patch(c, [at(i, 0.295), at(i + 1, 0.295), at(i + 1, thick(i + 1)), at(i, thick(i))], CREAM, 0.02, 1, 1);
  }), ...patch(c, lozenge(0.8, 0.45, 0.06, 0.09), CREAM, 0.02, 1, 1)],
  mongolia: (c, t) => [...patch(c, rect(0, 1, 0.25, 0.5), t, 0.012, 5, 2), ...patch(c, rect(0, 1, 0.75, 0.88), CREAM, 0.012, 5, 1)],
  china: (c, t) => [...patch(c, rect(0, 1, 0, 0.1), t, 0.012, 5, 1), ...patch(c, lozenge(0.5, 0.5, 0.17, 0.24), GOLD, 0.013, 2, 2), ...patch(c, lozenge(0.5, 0.5, 0.1, 0.14), t, 0.019, 2, 2)],
  japan: (c, t) => [...[0.18, 0.78].flatMap((u) => patch(c, rect(u, u + 0.045, 0, 1), BLACK, 0.011, 1, 6)), ...patch(c, [[0.39, 0.36], [0.61, 0.36], [0.61, 0.62], [0.39, 0.62]], t, 0.013, 2, 2), ...patch(c, lozenge(0.5, 0.49, 0.16, 0.19), t, 0.014, 2, 2)],
};

/** One mast's canvas with its yards; `tier` 0 is small and patched, 2 has a gilded hem. */
export function canvas(nation: string, sail: Sail, tier: number, main: boolean): Part[] {
  const look = LOOKS[nation]!;
  const trim = nation === 'russia' ? CREAM : look.trim;
  const shape = CUTS[sail.cut ?? (nation === 'turkiye' ? 'lateen' : nation === 'china' || nation === 'mongolia' ? 'junk' : 'square')];
  const s = tier === 0 ? { ...sail, w: sail.w * 0.86, h: sail.h * 0.88, top: sail.top - sail.h * 0.04 } : sail;
  const cloth = shape(s);
  const out: Part[] = sail.plain ? patch(cloth, rect(0, 1, 0, 1), CREAM, 0.004, 4, 3) : patch(cloth, rect(0, 1, 0, 1), WHITE, 0.004, 5, 5, TEAM);
  if (tier === 0) out.push(...patch(cloth, rect(0.62, 0.8, 0.62, 0.82), '#b9a884', 0.013, 1, 1), ...patch(cloth, rect(0.16, 0.3, 0.16, 0.32), '#a08f6c', 0.013, 1, 1));
  else if (main && !sail.plain) out.push(...BADGE[sail.badge ?? nation]!(cloth, trim));
  if (tier === 2) out.push(...patch(cloth, rect(0, 1, 0.93, 1), GOLD, 0.016, 6, 1), ...patch(cloth, rect(0, 1, 0, 0.045), GOLD, 0.016, 6, 1));
  /** A spar between two points of the cloth. */
  const spar = (a: P3, b: P3, r: number, color: string, lift = -0.02): Part => {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(dx, dy);
    return { box: [Math.hypot(len, dz), r * 2, r * 2], color, p: [(a[0] + b[0]) / 2 + Math.sin(Math.atan2(dy, dx)) * r, (a[1] + b[1]) / 2 - r * Math.cos(Math.atan2(dy, dx)), (a[2] + b[2]) / 2 + lift], rz: (Math.atan2(dy, dx) * 180) / Math.PI };
  };
  const past = (u: number, v: number, by: number): P3 => {
    const [p, q] = [cloth(u, v), cloth(1 - u, v)];
    return [p[0] + (p[0] - q[0]) * by, p[1] + (p[1] - q[1]) * by, p[2]];
  };
  if (shape === junk) out.push(...steps(4).map((v, i) => spar(past(0, v, 0.03), past(1, v, 0.03), i === 0 || i === 4 ? 0.022 : 0.015, i === 0 || i === 4 ? MAST : '#d9bd84', i === 0 || i === 4 ? -0.01 : 0.05)));
  else out.push(spar(past(0, 0, 0.06), past(1, 0, 0.06), 0.022, MAST), ...(shape === square && tier > 0 ? [spar(cloth(0, 1), cloth(1, 1), 0.012, MAST)] : []));
  return out;
}

/* ----------------------------------------------------------------- fittings */

/** A mast with its stays, a top to fight from, and the side's pennant. */
export function mast(h: Hull, z: number, deck: number, height: number, top: boolean, trim: string): Part[] {
  const t = z / h.len + 0.5;
  const stay = (to: P3): Part => {
    const from: P3 = [0, deck + height * 0.93, z];
    const [dx, dy, dz] = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const len = Math.hypot(dx, dy, dz);
    // Leaned across, then tipped along the ship.
    return { box: [0.012, len, 0.012], color: ROPE, p: to, rx: (Math.atan2(-dz, Math.hypot(dx, dy)) * 180) / Math.PI, rz: (Math.atan2(dx, -dy) * 180) / Math.PI };
  };
  const y = deck + height;
  return [
    turned([[0.036, 0], [0.024, height]], MAST, [0, deck, z], { sides: 6 }),
    ...pair((x) => [-0.09, 0.03].map((dt) => stay(sideAt(h, t + dt - 0.02, 1, x)))),
    ...(top ? [turned([[0.06, 0], [0.1, 0.05], [0.1, 0.11], [0.085, 0.11], [0.085, 0.05]], trim, [0, y - 0.13, z], { sides: 8 })] : []),
    turned([[0.02, 0], [0.034, 0.02], [0, 0.06]], GOLD, [0, y + 0.2, z], { sides: 6 }), box(0.014, 0.2, 0.014, MAST, 0, y, z),
    { taper: [0.012, 0.13, 0.012, 0.02, 0.36], color: WHITE, p: [0, y + 0.13, z - 0.01], rx: -96, ...TEAM },
  ];
}
/** The nation's figure on the stem. */
export function prow(nation: string, h: Hull, tier: number): Part[] {
  const [, y, z] = sideAt(h, 1, 1, 1);
  const c = tier >= 3 ? GOLD : tier >= 1 ? BRONZE : '#8a6238';
  switch (nation) {
    // A dragon's neck and head, horned.
    case 'china': case 'mongolia': return [taper(0.1, 0.12, 0.07, 0.09, 0.2, c, 0, y - 0.05, z - 0.02, { rx: 24 }), taper(0.1, 0.12, 0.07, 0.07, 0.17, c, 0, y + 0.14, z + 0.03, { rx: 80 }), ...pair((x) => [taper(0.025, 0.025, 0, 0, 0.12, CREAM, x * 0.035, y + 0.17, z + 0.03, { rx: -40 })]), box(0.06, 0.03, 0.05, nation === 'china' ? '#b3302b' : '#d98a2b', 0, y + 0.09, z + 0.12)];
    case 'turkiye': return [taper(0.05, 0.08, 0.03, 0.04, 0.34, MAST, 0, y - 0.05, z - 0.04, { rx: 62 }), turned([[0.02, 0], [0.05, 0.04], [0.02, 0.09]], c, [0, y + 0.1, z + 0.25], { sides: 6 })];
    case 'japan': return [taper(0.16, 0.05, 0.2, 0.05, 0.16, '#8a3227', 0, y - 0.02, z - 0.02), box(0.24, 0.035, 0.07, c, 0, y + 0.13, z - 0.02)];
    // The west: a carved beast or bird at the end of the stem.
    default: return [taper(0.07, 0.1, 0.06, 0.07, 0.2, WOOD.west.rail, 0, y - 0.06, z - 0.04, { rx: 38 }), taper(0.08, 0.09, 0.05, 0.06, 0.13, c, 0, y + 0.08, z + 0.05, { rx: 66 }), ...(nation === 'russia' || nation === 'germany' ? pair((x) => [taper(0.03, 0.1, 0.01, 0.03, 0.13, c, x * 0.04, y + 0.08, z + 0.02, { rz: -x * 34, rx: -20 })]) : [turned([[0.05, 0], [0.06, 0.03], [0.03, 0.05]], c, [0, y + 0.08, z + 0.04], { rx: 30, sides: 7 })])];
  }
}
/** The side's flag at the stern, and a lantern on the grander ships. */
export const sternFlag = (h: Hull, y: number, tier: number): Part[] => {
  const z = -h.len / 2 + 0.03;
  return [
    box(0.022, 0.42, 0.022, MAST, 0, y, z), box(0.014, 0.17, 0.27, WHITE, 0, y + 0.24, z - 0.14, TEAM),
    ...(tier >= 3 ? [turned([[0.03, 0], [0.05, 0.03], [0.05, 0.09], [0.02, 0.13]], GOLD, [0.09, y + 0.02, z + 0.02], { sides: 6 }), turned([[0.03, 0], [0.05, 0.03], [0.05, 0.09], [0.02, 0.13]], GOLD, [-0.09, y + 0.02, z + 0.02], { sides: 6 })] : []),
  ];
};
/** White water at the bow and along the sides; the renderer spreads it with the ship's speed. */
export function wake(id: string, h: Hull): Recipe {
  const l = h.len;
  const w = h.beam / 2;
  const flat = (points: P3[]): Part => ({ loft: [points], color: FOAM, cap: true });
  const y = 0.02;
  return { id: `${id}:wake`, parts: pair((x) => {
    const p = (px: number, pz: number): P3 => [x * px, y, pz];
    const turn = (pts: P3[]): P3[] => (x > 0 ? pts.reverse() : pts);
    return [
      flat(turn([p(0.01, l * 0.5), p(w * 0.75, l * 0.27), p(w * 1.35, l * 0.05), p(w * 0.92, l * 0.16)].reverse())),
      flat(turn([p(w * 1.1, l * 0.02), p(w * 1.55, -l * 0.2), p(w * 1.75, -l * 0.42), p(w * 1.25, -l * 0.18)].reverse())),
      flat(turn([p(w * 0.3, -l * 0.47), p(w * 0.85, -l * 0.6), p(w * 0.55, -l * 0.82), p(w * 0.18, -l * 0.66)].reverse())),
      flat(turn([p(w * 0.9, -l * 0.7), p(w * 1.25, -l * 0.84), p(w * 1.0, -l * 0.98)].reverse())),
    ];
  }) };
}

/* ------------------------------------------------------------------- ships */

interface Ship {
  readonly hull: Hull;
  readonly body: Part[];
  /** What only this nation's ships have: the rest of the hull is shared in the file. */
  readonly own: Part[];
  readonly sails: readonly Sail[];
  /** Where its people stand. */
  readonly spots: readonly P3[];
  readonly more?: (id: string) => Recipe[];
}
type Make = (nation: string, manner: Manner, level: number) => Ship;

const shaped = (manner: Manner, west: Hull, south: Partial<Hull>, east: Partial<Hull>): Hull => (manner === 'west' ? west : { ...west, ...(manner === 'south' ? south : east) });
const crate = (x: number, y: number, z: number, s: number, color = '#94703f'): Part[] => [box(s, s * 0.85, s, color, x, y, z), box(s * 1.04, s * 0.14, s * 1.04, '#6b4d30', x, y + s * 0.36, z)];
export const cask = (x: number, y: number, z: number, r = 0.055): Part[] => [turned([[r * 0.8, 0], [r, r * 0.9], [r, r * 1.5], [r * 0.8, r * 2.4]], '#8a5f38', [x, y, z], { sides: 7 }), turned([[r * 1.04, 0], [r * 1.04, r * 0.3]], IRON, [x, y + r * 1.05, z], { sides: 7 })];

const fishing: Make = (nation, manner, level) => {
  const h = shaped(manner, { len: 1.3, beam: 0.5, free: 0.17, fore: 0.13, aft: 0.07, bow: 0, stern: 0.5 }, { fore: 0.2, aft: 0.16, stern: 0.12 }, { bow: 0.42, fore: 0.12, aft: 0.12, stern: 0.66 });
  const deck = deckAt(h, 0.5);
  const body: Part[] = [
    ...mast(h, 0.16, deck, 0.92, false, BRONZE),
    ...[0.32, 0.62].map((t) => box(halfBeam(h, t) * 2 - 0.05, 0.03, 0.09, WOOD[manner].rail, 0, deckAt(h, t) + 0.045, h.len * (t - 0.5))),
    // The catch in its basket.
    turned([[0.06, 0], [0.085, 0.09]], '#c2a063', [0.1, deck, -0.02], { sides: 8 }), ...[0, 1, 2].map((i) => box(0.03, 0.025, 0.09, '#a9bcc6', 0.08 + i * 0.025, deck + 0.09, -0.03 + i * 0.012, { ry: i * 50 })),
  ];
  if (level >= 1) body.push(turned([[0.06, 0], [0.085, 0.09]], '#b08d52', [-0.11, deck, 0.3], { sides: 8 }), ...cask(0.1, deckAt(h, 0.7), 0.31, 0.045));
  if (level >= 2) body.push(
    // An awning over the stern in the side's colour.
    ...pair((x) => [-0.52, -0.28].map((z) => box(0.02, 0.3, 0.02, MAST, x * 0.17, deck, z))),
    { gable: [0.34, 0.1, 0.44], color: WHITE, p: [0, deck + 0.29, -0.4], ry: 90, ...TEAM }, { gable: [0.36, 0.085, 0.46], color: WOOD[manner].rail, p: [0, deck + 0.283, -0.4], ry: 90 },
  );
  if (level >= 3) body.push(...pair((x) => [taper(0.02, 0.02, 0.012, 0.012, 0.62, MAST, x * 0.12, deck + 0.1, -0.12, { rz: -x * 52 }), box(0.01, 0.3, 0.01, ROPE, x * 0.6, 0.18, -0.12)]));
  if (level >= 4) body.push(turned([[0.025, 0], [0.045, 0.03], [0.045, 0.08], [0.01, 0.12]], GOLD, [0, railAt(h, 1), h.len / 2 - 0.08], { sides: 6 }));
  if (level >= 5) body.push(
    // A second mast at the stern, a painted band along her side, casks of salted fish.
    ...mast(h, -0.6, deckAt(h, 0.04), 0.66, false, GOLD), ...strake(h, [0.6, 0.76], CREAM, 0.01), ...cask(-0.11, deck, 0.06, 0.05), ...cask(0.02, deck, 0.08, 0.05),
  );
  return {
    hull: h, body, own: level >= 1 ? prow(nation, h, level) : [], sails: [{ z: 0.16, top: deck + 0.86, w: 0.66, h: 0.52 }, ...(level >= 5 ? [{ z: -0.6, top: deck + 0.68, w: 0.44, h: 0.28 }] : [])], spots: [[-0.05, deck, -0.24]],
    // The net over the side, with its floats; seen while they fish.
    more: (id) => [{ id: `${id}:net`, parts: [
      ...[0, 1, 2, 3].flatMap((i) => [box(0.012, 0.012, 0.52, '#55735f', -0.27 - i * 0.075, 0.1 - i * 0.026, -0.22), box(0.24, 0.012, 0.012, '#55735f', -0.385, 0.062, -0.44 + i * 0.147, { rz: 19 })]),
      ...[0, 1, 2, 3, 4].map((i) => turned([[0.02, 0], [0.032, 0.02], [0.02, 0.045]], i % 2 === 0 ? '#c4582f' : CREAM, [-0.52 - (i % 2) * 0.03, 0, -0.46 + i * 0.12], { sides: 6 })),
    ] }],
  };
};

const transport: Make = (nation, manner, level) => {
  const h = shaped(manner, { len: 2.15, beam: 0.92, free: 0.3, fore: 0.24, aft: 0.16, bow: 0.05, stern: 0.6 }, { beam: 0.82, fore: 0.3, aft: 0.26, stern: 0.3 }, { bow: 0.55, fore: 0.2, aft: 0.28, stern: 0.76 });
  const deck = deckAt(h, 0.5);
  const wood = WOOD[manner];
  const trim = level >= 4 ? GOLD : level >= 2 ? BRONZE : wood.rail;
  const up = 0.1 + Math.min(level, 3) * 0.05;
  const top = castleTop(h, 0, 0.24, up);
  const body: Part[] = [
    ...castle(h, 0, 0.24, up, wood.side, trim), ...mast(h, 0.34, deck, 1.36, level >= 2, trim),
    // The hatch, and cargo lashed amidships.
    box(0.34, 0.045, 0.3, wood.rail, 0, deck, -0.02), box(0.28, 0.05, 0.24, '#8a6a42', 0, deck, -0.02),
    ...crate(0.28, deck, 0.06, 0.15), ...crate(-0.29, deck, 0.1, 0.13, '#a37c48'), ...cask(-0.3, deck, -0.1), ...cask(0.31, deck, -0.13),
    ...sternFlag(h, top, level),
  ];
  if (level >= 1) body.push(...mast(h, -0.38, deck, 1.1, false, trim), ...crate(-0.24, deck, 0.62, 0.13));
  if (level >= 2) body.push(...castle(h, 0.8, 0.95, 0.06, wood.side, trim));
  if (level >= 3) body.push(...pair((x) => [-0.12, 0.12, 0.36].map((z) => { const [px, py] = sideAt(h, z / h.len + 0.5, 0.86, x); return turned([[0.085, 0], [0.085, 0.02], [0.03, 0.045]], z === 0.12 ? trim : LEATHER, [px, py, z], { rz: -x * 84, sides: 8 }); })));
  if (level >= 4) body.push(...pair((x) => [0.05, 0.12, 0.19].map((t) => box(0.012, 0.09, 0.07, '#f2d98a', x * (halfBeam(h, t) + 0.016), top - 0.17, h.len * (t - 0.5)))));
  if (level >= 5) {
    // A great merchantman: a third mast on the forecastle, and a band of painted ports to keep pirates away.
    const fore = castleTop(h, 0.8, 0.95, 0.06);
    body.push(...mast(h, 0.76, fore, 0.86, false, trim), ...strake(h, [0.6, 0.78], CREAM, 0.01), ...pair((x) => [-0.62, -0.4, -0.18, 0.04, 0.26, 0.48].map((z) => { const [px, py] = sideAt(h, z / h.len + 0.5, 0.69, x); return box(0.03, 0.075, 0.085, BLACK, px, py - 0.036, z); })));
  }
  return {
    hull: h, body, own: prow(nation, h, level), spots: [[0, top, -0.86], [0.12, deck, 0.6]],
    sails: [{ z: 0.34, top: deck + 1.27, w: 1.06, h: 0.86 }, ...(level >= 1 ? [{ z: -0.38, top: deck + 1.02, w: 0.84, h: 0.66 }] : []), ...(level >= 5 ? [{ z: 0.76, top: deck + 0.98, w: 0.62, h: 0.42 }] : [])],
  };
};

/** Oars down both sides, laid level: the renderer sweeps and dips them. */
export const oars = (id: string, h: Hull, n: number): Recipe => {
  const x0 = h.beam * 0.42;
  return { id: `${id}:oars`, mount: [x0, 0, 0], pivot: { at: [0, 0.17, 0] }, parts: pair((x) => Array.from({ length: n }, (_, i) => {
    const z = -0.62 + (i * 1.12) / (n - 1);
    return [box(0.56, 0.022, 0.026, '#a87f4e', x * (x0 + 0.26), 0.16, z), box(0.17, 0.014, 0.07, '#c49a62', x * (x0 + 0.58), 0.164, z)];
  }).flat()) };
};

const galley: Make = (nation, manner, level) => {
  const h = shaped(manner, { len: 2.35, beam: 0.62, free: 0.24, fore: 0.22, aft: 0.26, bow: 0, stern: 0.3 }, { fore: 0.16, aft: 0.32 }, { bow: 0.3, fore: 0.2, aft: 0.26, stern: 0.6, beam: 0.66 });
  const deck = deckAt(h, 0.5);
  const wood = WOOD[manner];
  const metal = [LEATHER, BRONZE, IRON, STEEL, GOLD][level]!;
  const trim = level >= 4 ? GOLD : level >= 1 ? BRONZE : wood.rail;
  const top = castleTop(h, 0, 0.17, 0.08);
  const bow = castleTop(h, 0.8, 0.94, 0.07);
  const badge = LOOKS[nation]!.trim;
  /** Rounds of [radius, thickness, colour ('' for the side's), distance out] at each place along the rail. */
  const shields = (rounds: (i: number) => readonly (readonly [number, number, string, number])[]): Part[] => pair((x) => Array.from({ length: 7 }, (_, i) => {
    const z = -0.6 + i * 0.19;
    const [px, py] = sideAt(h, z / h.len + 0.5, 0.95, x);
    return rounds(i).map(([r, thick, color, out]) => turned([[r, 0], [r, thick]], color || WHITE, [px + x * out, py, z], { rz: -x * 82, sides: 8, ...(color ? {} : TEAM) }));
  }).flat());
  const badges = shields((i) => (i % 2 === 1 ? [[0.074, 0.012, badge, 0.02]] : []));
  const body: Part[] = [
    ...castle(h, 0, 0.17, 0.08, wood.side, trim), ...mast(h, 0.14, deck, 1.3 + level * 0.03, level >= 2, trim), ...sternFlag(h, top, level),
    // The ram at the waterline.
    taper(0.15, 0.13, 0.05, 0.05, 0.46, level === 0 ? '#6b4a2f' : metal, 0, 0.075, h.len / 2 - 0.3, { rx: 90 }),
    // Shields hung along the rails, the side's and the nation's in turn.
    ...shields((i) => [[0.09, 0.016, level >= 1 ? metal : wood.rail, 0.004], ...(i % 2 === 0 ? [[0.074, 0.012, '', 0.02] as const] : []), [0.026, 0.04, metal, 0.02]]),
    ...cask(0.1, deck, -0.34, 0.045),
  ];
  if (level >= 1) body.push(...castle(h, 0.8, 0.94, 0.07, wood.side, trim));
  if (level >= 3) body.push(...strake(h, [0.58, 0.79], metal, 0.012, [0.72, 0.84, 0.94, 1]));
  if (level >= 4) body.push(...pair((x) => [box(0.02, 0.03, h.len * 0.5, GOLD, x * (h.beam / 2 + 0.012), h.free * 0.62, -0.1)]));
  const front: P3 = level >= 1 ? [0, bow, h.len * 0.36] : [0, deckAt(h, 0.8), h.len * 0.29];
  return {
    hull: h, body, own: [...prow(nation, h, level), ...badges], sails: [{ z: 0.14, top: deck + 1.24, w: 0.96, h: 0.74 }],
    spots: [front, [-0.13, deck, 0.4], [0.13, deck, -0.12], ...(level >= 2 ? [[0, top, -h.len * 0.41] as P3] : [])], more: (id) => [oars(id, h, 6)],
  };
};

const gunship: Make = (nation, manner, level) => {
  const h = shaped(manner, { len: 2.45, beam: 0.96, free: 0.38, fore: 0.2, aft: 0.26, bow: 0.04, stern: 0.62 }, { beam: 0.86, fore: 0.26, aft: 0.34, stern: 0.44 }, { bow: 0.5, fore: 0.2, aft: 0.36, stern: 0.76 });
  const deck = deckAt(h, 0.5);
  const wood = WOOD[manner];
  const trim = level >= 3 ? GOLD : level >= 1 ? BRONZE : wood.rail;
  const guns = 3 + level;
  const up = 0.12 + level * 0.05;
  const top = castleTop(h, 0, 0.25, up);
  const body: Part[] = [
    ...castle(h, 0, 0.25, up, wood.side, trim), ...castle(h, 0.8, 0.95, 0.07 + level * 0.02, wood.side, trim),
    ...mast(h, 0.42, deck, 1.46, true, trim), ...mast(h, -0.34, deck, 1.26, level >= 2, trim), ...sternFlag(h, top, level + 1),
    // The battery: ports with their lids up in the side's colour, and the guns run out.
    ...pair((x) => Array.from({ length: guns }, (_, i) => {
      const z = -0.62 + (i * 1.2) / (guns - 1);
      const [px, py] = sideAt(h, z / h.len + 0.5, 0.66, x);
      return [
        box(0.03, 0.12, 0.13, BLACK, px, py - 0.06, z), turned([[0.045, 0], [0.036, 0.13], [0.046, 0.15], [0.046, 0.18]], level >= 2 ? BRONZE : '#3b3f45', [px - x * 0.02, py, z], { rz: -x * 90, sides: 7 }),
        box(0.12, 0.02, 0.14, WHITE, px + x * 0.055, py + 0.068, z, { rz: x * 18, ...TEAM }),
      ];
    }).flat()),
    box(0.3, 0.05, 0.26, '#8a6a42', 0, deck, 0.04), ...cask(0.3, deck, 0.1), ...cask(-0.3, deck, -0.04), ...[0, 1, 2].map((i) => turned([[0.02, 0], [0.036, 0.02], [0.036, 0.045], [0.02, 0.066]], '#2a2b2f', [-0.24 + i * 0.075, deck, 0.24], { sides: 6 })),
    // Windows across the stern.
    ...[-0.2, 0, 0.2].map((x) => box(0.11, 0.1, 0.02, '#f2d98a', x, top - 0.17, -h.len / 2 - 0.008)),
  ];
  if (level >= 2) body.push(...castle(h, 0, 0.12, up + 0.16, wood.side, trim));
  if (level >= 3) body.push(...strake(h, [0.6, 0.63], GOLD, 0.02), ...pair((x) => [0.06, 0.13, 0.2].map((t) => box(0.014, 0.09, 0.07, '#f2d98a', x * (halfBeam(h, t) + 0.018), top - 0.16, h.len * (t - 0.5)))));
  return {
    hull: h, body, own: prow(nation, h, level + 1), spots: [[0.12, top, -h.len * 0.31], [0.26, deck, 0.24], [-0.26, deck, -0.12]],
    sails: [{ z: 0.42, top: deck + 1.36, w: 1.1, h: 0.86 }, { z: -0.34, top: deck + 1.17, w: 0.92, h: 0.68 }],
  };
};

const MAKE: Readonly<Record<string, Make>> = { fishing_boat: fishing, transport_ship: transport, archer_ship: galley, bombard_ship: gunship };

/** Levels drawn here: all, but for the warships, which become others with the Age of Discovery (discovery-ship-recipes.ts); and the first with gilded canvas. */
const LEVELS: Readonly<Record<string, number>> = { fishing_boat: 5, transport_ship: 5, archer_ship: 4, bombard_ship: 3 };
const GILT: Readonly<Record<string, number>> = { fishing_boat: 4, transport_ship: 4, archer_ship: 4, bombard_ship: 3 };
export const SHIPS: readonly Recipe[] = Object.entries(MAKE).flatMap(([kind, make]) => NATIONS.flatMap(({ id: nation }) => Array.from({ length: LEVELS[kind]! + 1 }, (_, level) => {
  const id = `unit:${kind}_${nation}@${level}`;
  const ship = make(nation, MANNER[nation]!, level);
  // A gunship comes ages later than the rest: no patched canvas on her.
  const tier = level === 0 ? (kind === 'bombard_ship' ? 1 : 0) : level >= GILT[kind]! ? 2 : 1;
  return [
    { id: `${id}:hull`, parts: hull(ship.hull, WOOD[MANNER[nation]!]) }, { id: `${id}:body`, parts: ship.body, spots: ship.spots }, ...(ship.own.length > 0 ? [{ id: `${id}:own`, parts: ship.own }] : []), wake(id, ship.hull),
    ...ship.sails.map((s, i): Recipe => ({ id: `${id}:sail${i === 0 ? '' : `-${i + 1}`}`, pivot: { at: [0, 0, s.z] }, parts: canvas(nation, s, tier, i === 0) })),
    ...(ship.more?.(id) ?? []),
  ];
}).flat()));
