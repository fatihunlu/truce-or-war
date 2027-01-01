/**
 * What the towns of the city-states (decision 0093) are built of, beside the
 * pieces of the Great Works and of the Age of Discovery. A town stands in the
 * middle of a City Center's ground, SQUARE wide and deep; x is to the right,
 * z toward the camera, and what stands on the paving starts at COURT.
 */
import type { Part } from './asset-recipes.js';
import { GLASS, WATER } from './civic-parts.js';
import { group } from './discovery-parts.js';
import { along, around } from './great-work-parts.js';
import { COURT, GOLD, LOG, LOG_DARK, box, gable, pair, taper, turned } from './hero-hall-recipes.js';

const WHITE = '#ffffff';
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Open water, by its edges: a sheet just over the paving. */
export const sea = (x0: number, x1: number, z0: number, z1: number, color: string = WATER): Part => box(x1 - x0, 0.112, z1 - z0, color, (x0 + x1) / 2, 0, (z0 + z1) / 2);
/** A few crests of foam on the water. */
export const foam = (at: readonly (readonly [number, number])[]): Part[] => at.map(([x, z]) => box(0.14, 0.004, 0.016, '#cfe8f2', x, 0.112, z));

/** A date or coconut palm: a leaning trunk and drooping fronds. */
export const palm = (x: number, z: number, h = 0.5, base = COURT, lean = 5, turn = 0): Part[] => {
  const tx = -Math.sin(rad(lean)) * h;
  return group([
    turned([[0.032, 0], [0.02, h * 0.3], [0.017, h]], '#8d6b45', 0, 0, 0, { sides: 6, rz: lean }),
    ...around(tx, 0, 0, 8, (_x, _z, deg, i) => {
      const a = rad(deg), up = i % 2 === 0 ? 58 : 74, l = 0.115;
      const out = Math.sin(rad(up)) * l, rise = Math.cos(rad(up)) * l;
      return [
        taper(0.028, 0.012, 0.05, 0.012, l, '#5f8f42', tx, h - 0.015, 0, { rx: up, ry: deg }),
        taper(0.05, 0.012, 0.008, 0.006, l * 1.15, '#4f7f3a', tx + Math.sin(a) * out, h - 0.015 + rise, Math.cos(a) * out, { rx: up + 52, ry: deg }),
      ];
    }),
  ], x, base, z, turn);
};

/** A tall poplar. */
export const poplar = (x: number, z: number, h = 0.7, base = COURT): Part[] => [
  turned([[0.018, 0], [0.018, h * 0.2]], LOG_DARK, x, base, z, { sides: 5 }), turned([[0.03, 0], [0.075, h * 0.2], [0.06, h * 0.55], [0, h * 0.88]], '#6f9a48', x, base + h * 0.12, z, { sides: 7 }),
];
/** A baobab: a thick trunk, bare arms, small crowns. */
export const baobab = (x: number, z: number, s = 1, base = COURT): Part[] => group([
  turned([[0.1, 0], [0.085, 0.1], [0.075, 0.26], [0.04, 0.32]], '#9b8068', 0, 0, 0, { sides: 8 }),
  ...around(0, 0, 0.03, 5, (px, pz, deg) => [turned([[0.022, 0], [0.012, 0.18]], '#9b8068', px, 0.27, pz, { sides: 5, rx: 42, ry: deg }), turned([[0.03, 0], [0.09, 0.03], [0.075, 0.08], [0, 0.11]], '#7d9a4a', px + Math.sin(rad(deg)) * 0.13, 0.38, pz + Math.cos(rad(deg)) * 0.13, { sides: 7 })], 20),
], x, base, z, 0, s);

/** A hull lying along x, its bow to +x, afloat. */
const hull = (len: number, beam: number, h: number, color: string, rise = 0.6): Part[] => [
  taper(len * 0.72, beam * 0.55, len * 0.86, beam, h, color, 0, 0, 0),
  ...pair((s) => [taper(len * 0.1, beam * 0.62, len * 0.03, beam * 0.24, h * (1 + rise), color, s * len * 0.44, 0, 0, { rz: -s * 24 })]),
];
/** A war galley: a long hull with a ram, its oars out, a square sail of its side. */
export const galley = (x: number, z: number, ry = 0, s = 1, sail = true): Part[] => group([
  ...hull(0.44, 0.1, 0.055, '#7c4a2c'), box(0.4, 0.012, 0.07, '#b98d5a', 0, 0.052, 0), box(0.07, 0.022, 0.022, GOLD, 0.25, 0.012, 0), box(0.4, 0.014, 0.106, '#c9a13f', 0, 0.036, 0),
  ...along(7, 0.32, (px) => pair((k) => [box(0.008, 0.11, 0.008, '#d9c49a', px, 0.045, k * 0.045, { rx: k * 112 })])),
  taper(0.02, 0.05, 0.06, 0.02, 0.1, '#7c4a2c', -0.21, 0.05, 0, { rz: 20 }),
  ...(sail ? [turned([[0.008, 0], [0.006, 0.27]], LOG_DARK, 0.02, 0.05, 0, { sides: 5 }), box(0.01, 0.13, 0.2, WHITE, 0.034, 0.16, 0, { team: true }), box(0.014, 0.012, 0.23, LOG, 0.03, 0.285, 0)] : []),
], x, 0.108, z, ry, s);
/** A round-bellied ship with one or two square sails. */
export const roundShip = (x: number, z: number, ry = 0, s = 1, masts = 2): Part[] => group([
  ...hull(0.36, 0.13, 0.09, '#7a5030', 0.9), box(0.07, 0.07, 0.11, '#93653c', -0.135, 0.085, 0), box(0.05, 0.045, 0.09, '#93653c', 0.145, 0.085, 0), box(0.3, 0.012, 0.135, '#c9a56a', 0, 0.075, 0),
  ...Array.from({ length: masts }, (_, i) => { const px = masts === 1 ? 0.01 : 0.075 - i * 0.14, h = 0.36 - i * 0.05; return [turned([[0.009, 0], [0.006, h]], LOG_DARK, px, 0.08, 0, { sides: 5 }), taper(0.012, 0.22, 0.012, 0.16, h * 0.46, WHITE, px + 0.014, 0.08 + h * 0.36, 0, { team: true }), box(0.012, 0.012, 0.18, LOG, px + 0.01, 0.08 + h * 0.83, 0)]; }).flat(),
], x, 0.108, z, ry, s);
/** A dhow under its slanting sail. */
export const dhow = (x: number, z: number, ry = 0, s = 1): Part[] => group([
  ...hull(0.34, 0.1, 0.06, '#8a5b34', 0.8), box(0.27, 0.01, 0.085, '#c9a56a', 0, 0.055, 0), turned([[0.009, 0], [0.006, 0.3]], LOG_DARK, 0.03, 0.05, 0, { sides: 5, rz: -8 }),
  { loft: [[[-0.17, 0.1, 0.012], [0.16, 0.12, 0.012], [0.03, 0.42, 0.012]]], cap: true, color: WHITE, p: [0, 0, 0], team: true }, { loft: [[[0.16, 0.12, 0.004], [-0.17, 0.1, 0.004], [0.03, 0.42, 0.004]]], cap: true, color: WHITE, p: [0, 0, 0], team: true },
], x, 0.108, z, ry, s);

/** A camel at rest on its feet, laden in its side's colour. */
export const camel = (x: number, z: number, ry = 0, s = 1): Part[] => group([
  box(0.17, 0.075, 0.07, '#c79a5e', 0, 0.1, 0), taper(0.07, 0.06, 0.02, 0.03, 0.05, '#b98b50', 0, 0.17, 0), ...pair((a) => pair((b) => [box(0.018, 0.11, 0.018, '#b98b50', a * 0.065, 0, b * 0.022)])),
  box(0.03, 0.12, 0.03, '#c79a5e', 0.1, 0.13, 0, { rz: -24 }), box(0.065, 0.032, 0.032, '#c79a5e', 0.165, 0.225, 0), box(0.075, 0.06, 0.1, WHITE, 0, 0.12, 0, { team: true }),
], x, COURT, z, ry, s);

/** A townsman, a hand high. */
export const person = (x: number, z: number, robe: string, base = COURT, skin = '#b98660'): Part[] => [taper(0.045, 0.035, 0.03, 0.024, 0.085, robe, x, base, z), box(0.024, 0.026, 0.024, skin, x, base + 0.085, z), box(0.03, 0.012, 0.03, '#f1ead9', x, base + 0.108, z)];

/** A flat-roofed house of the south: a parapet, a door, dark windows. */
export const flatHouse = (x: number, z: number, w: number, h: number, d: number, wall: string, o: { readonly base?: number; readonly floors?: number; readonly top?: string; readonly door?: string; readonly ry?: number } = {}): Part[] => {
  const floors = o.floors ?? 1, step = h / floors, n = Math.max(2, Math.round(w / 0.13));
  return group([
    box(w, h, d, wall, 0, 0, 0), box(w - 0.05, 0.012, d - 0.05, o.top ?? '#c9b48c', 0, h - 0.004, 0),
    ...pair((s) => [box(w, 0.035, 0.026, wall, 0, h, s * (d / 2 - 0.013)), box(0.026, 0.035, d, wall, s * (w / 2 - 0.013), h, 0)]),
    box(0.06, 0.115, 0.02, o.door ?? LOG_DARK, w * 0.22, 0, d / 2),
    ...Array.from({ length: floors }, (_, f) => along(n, w - 0.04, (px) => (f === 0 && Math.abs(px - w * 0.22) < 0.07 ? [] : [box(0.03, 0.05, 0.012, GLASS, px, f * step + step * 0.45, d / 2)]))).flat(),
  ], x, o.base ?? COURT, z, o.ry ?? 0);
};

/** A house under a low roof of round tiles, its gables to the sides (or, turned, to the camera). */
export const tiledHouse = (x: number, z: number, w: number, h: number, d: number, wall: string, roof: string, o: { readonly base?: number; readonly ry?: number; readonly floors?: number; readonly pitch?: number } = {}): Part[] => {
  const floors = o.floors ?? 2, step = h / floors;
  return group([
    box(w, h, d, wall, 0, 0, 0), gable(w + 0.05, o.pitch ?? 0.11, d + 0.07, roof, 0, h - 0.005, 0), box(w + 0.055, 0.014, 0.022, '#8d4a30', 0, h + (o.pitch ?? 0.11) - 0.014, 0),
    ...Array.from({ length: floors }, (_, f) => along(Math.max(2, Math.round(w / 0.11)), w - 0.03, (px) => [box(0.032, step * 0.42, 0.012, GLASS, px, f * step + step * 0.3, d / 2)])).flat(),
  ], x, o.base ?? COURT, z, o.ry ?? 0);
};

/** A stall of the market: four poles, an awning of the side, goods below. */
export const stall = (x: number, z: number, w: number, goods: string, ry = 0, team = true): Part[] => group([
  ...pair((s) => [box(0.014, 0.17, 0.014, LOG_DARK, s * (w / 2 - 0.01), 0, 0.055), box(0.014, 0.2, 0.014, LOG_DARK, s * (w / 2 - 0.01), 0, -0.055)]),
  box(w + 0.04, 0.012, 0.16, team ? WHITE : '#e9dcc0', 0, 0.175, 0, { rx: 12, ...(team ? { team: true as const } : {}) }), box(w - 0.02, 0.06, 0.08, LOG, 0, 0, 0), ...along(4, w - 0.03, (px) => [turned([[0.02, 0], [0.012, 0.02], [0, 0.03]], goods, px, 0.06, 0, { sides: 6 })]),
], x, COURT, z, ry);

/** A small open fire whose smoke rises. */
export const hearth = (x: number, z: number, base = COURT): Part[] => [turned([[0.055, 0], [0.05, 0.03]], '#6d655b', x, base, z, { sides: 7 }), { ...turned([[0.03, 0], [0.024, 0.04], [0, 0.085]], '#f2a13a', x, base + 0.025, z, { sides: 6 }), smoke: true }];
