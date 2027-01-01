/**
 * The Age of Discovery's guns (decision 0086): the Heavy Cannon, which the
 * Siege Cannon becomes, and the Field Gun:
 * 'unit:heavy_cannon_<nation>@<level>:<part>', 'unit:field_gun_<nation>@<level>:<part>'.
 * Each nation paints its carriages and casts its barrels its own way. What a
 * level adds is a piece of its own ('<part>+<level>'), kept once in the file
 * and worn from that level on.
 */
import { NATIONS } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { DARK, across, bar, flag, ground, pile } from './engine-recipes.js';
import { BLACK, BRONZE, CREAM, GOLD, TEAM, WHITE, arc, box, pair, taper, turned } from './hero-recipes.js';

interface Foundry {
  /** The carriage's paint and its ironwork. */
  readonly wood: string;
  readonly strap: string;
  /** The barrel and its rings. */
  readonly metal: string;
  readonly ring: string;
  /** Sides of the barrel, and how far the muzzle flares. */
  readonly sides?: number;
  readonly flare?: number;
  /** The nation's work on the barrel: `y` its axis, `r` its radius at the trunnions, `end` its muzzle. */
  readonly work: (y: number, r: number, end: number) => Part[];
  /** ... and on both cheeks of the carriage, at (y, z) on the outside `x`. */
  readonly cheek: (side: -1 | 1, x: number, y: number, z: number) => Part[];
  /** What stands on its trail, at (y, z). */
  readonly trail?: (y: number, z: number) => Part[];
}

const DARK_IRON = '#3f4247';
const plate = (x: number, y: number, z: number, r: number, color: string, side: -1 | 1, sides = 8): Part => turned([[r, 0], [r, 0.02]], color, [x, y, z], { rz: -side * 90, sides });

const FOUNDRIES: Readonly<Record<string, Foundry>> = {
  // Lead grey, and a lion's mask on the breech.
  england: {
    wood: '#7b8890', strap: DARK_IRON, metal: BRONZE, ring: '#8f6a34',
    work: (y, r) => [turned([[r * 0.9, 0], [r * 0.6, 0.05]], GOLD, [0, y + r * 0.72, -0.24], { sides: 8 }), ...pair((x) => [box(0.03, 0.04, 0.03, GOLD, x * r * 0.6, y + r * 0.98, -0.2)])],
    cheek: (side, x, y, z) => [box(0.02, 0.13, 0.035, CREAM, x, y - 0.065, z), box(0.02, 0.035, 0.13, CREAM, x + side * 0.002, y - 0.018, z)],
  },
  // Ochre red and much gilding: a sun over the vent.
  france: {
    wood: '#8b4a38', strap: '#c9a24a', metal: '#c2914a', ring: GOLD,
    work: (y, r) => [turned([[r * 0.8, 0], [r * 0.8, 0.025]], GOLD, [0, y + r * 0.92, -0.2], { sides: 8 }), ...[0, 45, 90, 135].map((ry) => box(r * 2.5, 0.018, 0.02, GOLD, 0, y + r * 0.94, -0.2, { ry }))],
    cheek: (side, x, y, z) => [taper(0.02, 0.05, 0.02, 0, 0.09, GOLD, x, y - 0.01, z), taper(0.02, 0.04, 0.02, 0, 0.07, GOLD, x, y - 0.015, z, { rx: 55 }), taper(0.02, 0.04, 0.02, 0, 0.07, GOLD, x, y - 0.015, z, { rx: -55 }), box(0.022, 0.02, 0.09, GOLD, x + side * 0.002, y - 0.03, z)],
  },
  // Slate blue with black iron, and a black eagle.
  germany: {
    wood: '#516c8c', strap: '#26282c', metal: '#b07c40', ring: '#26282c',
    work: (y, r) => [box(r * 0.9, 0.03, 0.2, BLACK, 0, y + r * 0.9, -0.22), ...pair((x) => [box(0.16, 0.025, 0.07, BLACK, x * 0.08, y + r * 0.9, -0.2, { ry: -x * 24, rz: x * 22 })])],
    cheek: (side, x, y, z) => [plate(x, y, z, 0.075, CREAM, side), box(0.022, 0.1, 0.03, BLACK, x + side * 0.018, y - 0.05, z), box(0.022, 0.03, 0.1, BLACK, x + side * 0.018, y - 0.01, z)],
  },
  // Apple green; the horned beast its long howitzers were named for.
  russia: {
    wood: '#5f8049', strap: '#2b2d30', metal: '#b98544', ring: '#7d5a2c',
    work: (y, r) => pair((x) => [taper(0.03, 0.05, 0.03, 0.05, 0.1, GOLD, x * 0.05, y + r * 0.8, 0.08, { rx: -28 }), taper(0.03, 0.03, 0, 0, 0.13, CREAM, x * 0.05, y + r + 0.04, 0.03, { rx: 48 })]),
    cheek: (side, x, y, z) => [plate(x, y, z, 0.07, GOLD, side, 6)],
  },
  // Walnut inlaid with turquoise; long barrels that flare at the mouth, a crescent on each cheek.
  turkiye: {
    wood: '#5e3524', strap: '#b98a3a', metal: '#a87436', ring: GOLD, flare: 1.35,
    work: (y, r) => [...[-0.3, 0.3].map((z) => turned([[r * 1.16, 0], [r * 1.16, 0.09]], '#2a8a86', [0, y, z], { rx: 90, sides: 10 })), taper(0.05, 0.16, 0.02, 0.02, 0.05, GOLD, 0, y + r * 0.92, -0.08)],
    cheek: (side, x, y, z) => arc([0, 0, 0], 0.055, 40, 320, 5, 0.026, CREAM).map((p): Part => {
      // Drawn from the front, then turned to lie on the cheek.
      const [px, py] = (p as { p: readonly [number, number, number] }).p;
      return { ...p, p: [x + side * 0.002, y + py, z + px * side], ry: side * 90 } as Part;
    }),
  },
  // Ochre with blue; a horsetail flies from its trail.
  mongolia: {
    wood: '#b07c3e', strap: '#2f5f93', metal: '#5b6067', ring: '#c98a35',
    work: (y, r) => [turned([[r * 1.2, 0], [r * 1.2, 0.12]], '#2f5f93', [0, y, -0.34], { rx: 90, sides: 10 }), box(0.05, 0.03, 0.3, '#c98a35', 0, y + r * 0.95, -0.1)],
    cheek: (side, x, y, z) => [box(0.02, 0.11, 0.11, '#2f5f93', x, y - 0.08, z, { rx: 45 }), box(0.022, 0.05, 0.05, CREAM, x + side * 0.002, y - 0.035, z, { rx: 45 })],
    trail: (y, z) => [box(0.025, 0.72, 0.025, DARK, 0, y, z), turned([[0.03, 0], [0.095, 0.03], [0.075, 0.1], [0.02, 0.24]], '#2b2622', [0, y + 0.46, z], { sides: 8 }), turned([[0.05, 0], [0, 0.1]], GOLD, [0, y + 0.7, z], { sides: 6 })],
  },
  // Lacquer red; the shot leaves a dragon's jaws.
  china: {
    wood: '#8f352c', strap: '#c9a24a', metal: '#7f8453', ring: GOLD,
    work: (y, r, end) => [
      taper(0.2, 0.06, 0.13, 0.05, 0.2, '#8c9159', 0, y + r * 0.85, end - 0.12, { rx: 78 }), taper(0.17, 0.05, 0.11, 0.04, 0.16, '#8c9159', 0, y - r * 1.0, end - 0.1, { rx: 98 }),
      ...pair((x) => [taper(0.035, 0.035, 0, 0, 0.2, GOLD, x * 0.075, y + r * 0.95, end - 0.12, { rx: -58, rz: -x * 14 }), box(0.035, 0.035, 0.035, '#b3302b', x * 0.07, y + r * 1.1, end - 0.03), taper(0.025, 0.025, 0, 0, 0.06, CREAM, x * 0.05, y + r * 0.86, end + 0.05, { rx: 180 })]),
    ],
    cheek: (side, x, y, z) => [plate(x, y, z, 0.075, GOLD, side), plate(x + side * 0.004, y, z, 0.045, '#8f352c', side)],
  },
  // Black lacquer bound in vermilion; an eight-sided barrel, a house's round badge.
  japan: {
    wood: '#2d2b30', strap: '#a5322b', metal: '#565b62', ring: '#c9a24a', sides: 8,
    work: (y, r) => [turned([[r * 1.14, 0], [r * 1.14, 0.1]], '#a5322b', [0, y, 0.26], { rx: 90, sides: 8 }), box(0.03, 0.05, 0.03, GOLD, 0, y + r * 0.95, -0.3)],
    cheek: (side, x, y, z) => [plate(x, y, z, 0.075, CREAM, side), box(0.022, 0.07, 0.07, '#a5322b', x + side * 0.018, y - 0.035, z, { rx: 45 })],
  },
};

/** The shape of a gun, in tiles at an engine's scale 1. */
interface Piece {
  /** Radius of the wheels, how far apart they stand, where their axle is. */
  readonly wheel: number;
  readonly track: number;
  readonly axle: number;
  /** Height of the barrel's axis; its radius at the trunnions; from the breech to the muzzle. */
  readonly y: number;
  readonly r: number;
  readonly breech: number;
  readonly muzzle: number;
  /** Where the trail meets the ground. */
  readonly trail: number;
  readonly ground: number;
}

/** A pair of wheels with eight painted spokes in an iron tyre. */
function wheels(id: string, g: Piece, f: Foundry): Recipe {
  const { wheel: r, track: x0, axle: z } = g;
  const w = 0.065;
  return {
    id: `${id}:wheel-front`, pivot: { at: [0, r, z] }, parts: [
      across(r * 0.15, x0 * 2, DARK, r, z, 6),
      ...pair((s) => [
        turned([[r * 0.84, 0], [r, 0], [r, w], [r * 0.84, w], [r * 0.84, 0]], f.strap === '#c9a24a' || f.strap === '#b98a3a' ? DARK_IRON : f.strap, [s * x0 + w / 2, r, z], { rz: 90, sides: 14, open: true }),
        turned([[r * 0.88, 0], [r * 0.88, w * 0.7], [r * 0.74, w * 0.7], [r * 0.74, 0], [r * 0.88, 0]], f.wood, [s * x0 + w * 0.35, r, z], { rz: 90, sides: 14, open: true }),
        turned([[r * 0.2, 0], [r * 0.2, w + 0.06]], f.ring, [s * x0 + (w + 0.06) / 2, r, z], { rz: 90, sides: 8 }),
        ...[0, 45, 90, 135].map((rx) => {
          const a = (rx * Math.PI) / 180;
          return box(0.035, r * 1.6, r * 0.12, f.wood, s * x0, r - Math.cos(a) * r * 0.8, z - Math.sin(a) * r * 0.8, { rx });
        }),
      ]),
    ],
  };
}

/** The barrel: breech, first and second reinforce, chase and muzzle, turned about its trunnions. */
function barrel(g: Piece, f: Foundry): Part[] {
  const { y, r, breech: b, muzzle: m } = g;
  const sides = f.sides ?? 10;
  const mouth = r * 1.02 * (f.flare ?? 1);
  const len = m - b;
  const at = (k: number): number => b + len * k;
  const band = (k: number, radius: number, wide = 0.035): Part => turned([[radius, 0], [radius, wide]], f.ring, [0, y, at(k)], { rx: 90, sides });
  return [
    turned([[r * 0.4, at(0) - 0.02], [r * 1.12, at(0.03)], [r * 1.2, at(0.09)], [r * 1.12, at(0.36)], [r, at(0.37)], [r * 0.92, at(0.6)], [r * 0.74, at(0.88)], [mouth, at(0.95)], [mouth, at(1)], [r * 0.5, at(1)], [r * 0.48, at(0.88)]], f.metal, [0, y, 0], { rx: 90, sides }),
    turned([[r * 0.48, 0], [0, 0.01]], BLACK, [0, y, at(0.985)], { rx: 90, sides: 8 }),
    // The knob it is hoisted by.
    turned([[r * 0.22, 0], [r * 0.42, 0.045], [r * 0.12, 0.09]], f.ring, [0, y, at(0) - 0.01], { rx: -90, sides: 7 }),
    band(0.1, r * 1.27), band(0.36, r * 1.18), band(0.61, r * 1.0), band(0.86, r * 0.86, 0.025), across(r * 0.36, r * 4, f.ring, y, g.axle - 0.02),
    ...f.work(y, r, m),
  ];
}
/** Lifting rings like leaping fish, on the barrel's back. */
const dolphins = (g: Piece, color: string): Part[] => pair((x) => [box(0.025, 0.07, 0.03, color, x * g.r * 0.42, g.y + g.r * 0.86, 0.06, { rx: 24 }), box(0.025, 0.07, 0.03, color, x * g.r * 0.42, g.y + g.r * 0.86, 0.19, { rx: -24 }), box(0.025, 0.028, 0.12, color, x * g.r * 0.42, g.y + g.r * 0.86 + 0.055, 0.125)]);
/** A basket of earth to fight behind. */
const gabion = (x: number, z: number): Part[] => [
  turned([[0.155, 0], [0.185, 0.3], [0.155, 0.3], [0.15, 0.24]], '#c9a868', [x, 0, z], { sides: 9, open: true }), ...[0.06, 0.17].map((h) => turned([[0.166 + h * 0.1, 0], [0.17 + h * 0.1, 0.045]], '#8f6d3c', [x, h, z], { sides: 9, open: true })), turned([[0.16, 0], [0.06, 0.03]], '#5a4430', [x, 0.25, z], { sides: 9 }),
];
const powder = (x: number, z: number, ring: string): Part[] => [turned([[0.09, 0], [0.115, 0.1], [0.115, 0.16], [0.09, 0.26]], '#7f5a37', [x, 0, z]), turned([[0.118, 0], [0.118, 0.03]], ring, [x, 0.11, z]), box(0.07, 0.012, 0.07, CREAM, x, 0.26, z, { ry: 30 })];
/** A chest with its lid in the side's colour. */
const chest = (x: number, y: number, z: number, [w, h, d]: readonly [number, number, number], strap: string, wood: string): Part[] => [box(w, h, d, wood, x, y, z), box(w * 1.08, h * 0.3, d * 1.06, WHITE, x, y + h, z, TEAM), ...[-0.28, 0.28].map((k) => box(w * 1.12, h * 1.34, d * 0.1, strap, x, y - 0.002, z + k * d))];

const joint = (g: Piece): Pick<Recipe, 'pivot'> => ({ pivot: { at: [0, g.y, g.axle] } });

const HEAVY: Piece = { wheel: 0.36, track: 0.34, axle: 0.06, y: 0.53, r: 0.135, breech: -0.62, muzzle: 0.98, trail: -1.1, ground: 0.96 };
function heavyCannon(nation: string, level: number): Recipe[] {
  const id = `unit:heavy_cannon_${nation}@${level}`;
  const f = FOUNDRIES[nation]!;
  const g = HEAVY;
  const body: Part[] = [
    // Two cheeks run back to the trail, cased in iron, with the side's colour between the straps.
    ...pair((x) => [
      bar(x * 0.19, [0.06, g.trail], [0.42, -0.02], 0.08, 0.2, f.wood), box(0.085, 0.24, 0.5, f.wood, x * 0.19, 0.3, 0.08),
      bar(x * 0.236, [0.13, -0.86], [0.37, -0.16], 0.018, 0.1, WHITE, TEAM), bar(x * 0.19, [0.165, g.trail + 0.02], [0.52, -0.04], 0.095, 0.03, f.strap),
      ...[[0.13, -0.93], [0.25, -0.58]].map(([y, z]) => bar(x * 0.19, [y! - 0.1, z! + 0.05], [y! + 0.11, z! - 0.055], 0.1, 0.05, f.strap)),
      box(0.105, 0.055, 0.17, f.strap, x * 0.19, g.y - 0.02, g.axle), ...f.cheek(x, x * 0.236, 0.42, 0.24),
    ]),
    ...[[0.12, -0.92], [0.22, -0.52], [0.34, 0.24]].map(([y, z]) => box(0.38, 0.09, 0.09, f.wood, 0, y!, z!)),
    // The eye it is towed by, the wedge under the breech, a handspike.
    turned([[0.045, 0], [0.075, 0], [0.075, 0.03], [0.045, 0.03], [0.045, 0]], DARK_IRON, [0, 0.07, g.trail - 0.05], { sides: 8, open: true }), taper(0.18, 0.24, 0.18, 0.1, 0.07, DARK, 0, 0.41, -0.36), ...(f.trail?.(0.26, -0.5) ?? []),
  ];
  const own: Recipe[] = [
    ground(id, g.ground), { id: `${id}:body`, parts: body }, { id: `${id}:barrel`, ...joint(g), parts: barrel(g, f) }, wheels(id, g, f),
    { id: `${id}:yard`, parts: [...pile(0.08, '#26272b', -0.66, -0.02), ...powder(0.7, -0.66, f.ring)] },
  ];
  if (level >= 1) own.push(
    { id: `${id}:barrel+1`, ...joint(g), parts: [...dolphins(g, GOLD), ...[0.24, 0.5, 0.74].map((k) => turned([[g.r * (1.24 - k * 0.38), 0], [g.r * (1.24 - k * 0.38), 0.022]], GOLD, [0, g.y, g.breech + (g.muzzle - g.breech) * k], { rx: 90, sides: f.sides ?? 10 }))] },
    { id: `${id}:body+1`, parts: chest(0, 0.27, -0.62, [0.27, 0.13, 0.26], f.strap, f.wood) },
    { id: `${id}:yard+1`, parts: gabion(-0.74, 0.56) },
  );
  if (level >= 2) own.push(
    { id: `${id}:barrel+2`, ...joint(g), parts: [turned([[g.r * 1.12 * (f.flare ?? 1), 0], [g.r * 1.12 * (f.flare ?? 1), 0.06]], GOLD, [0, g.y, g.muzzle - 0.1], { rx: 90, sides: f.sides ?? 10 }), turned([[g.r * 1.3, 0], [g.r * 1.3, 0.07]], GOLD, [0, g.y, g.breech + 0.05], { rx: 90, sides: f.sides ?? 10 })] },
    { id: `${id}:body+2`, parts: [...pair((x) => [bar(x * 0.19, [0.172, g.trail + 0.01], [0.527, -0.05], 0.05, 0.036, GOLD), turned([[0.07, 0], [0.09, 0.03], [0.03, 0.07]], GOLD, [x * 0.415, g.wheel, g.axle], { rz: -x * 90, sides: 8 })]), ...flag(0, 0.2, -0.93, 0.95)] },
    { id: `${id}:yard+2`, parts: gabion(0.8, 0.72) },
  );
  return own;
}

const LIGHT: Piece = { wheel: 0.34, track: 0.27, axle: 0.02, y: 0.47, r: 0.09, breech: -0.44, muzzle: 0.72, trail: -0.92, ground: 0.76 };
function fieldGun(nation: string, level: number): Recipe[] {
  const id = `unit:field_gun_${nation}@${level}`;
  const f = FOUNDRIES[nation]!;
  const g = LIGHT;
  const body: Part[] = [
    ...pair((x) => [
      bar(x * 0.115, [0.05, g.trail], [0.38, -0.02], 0.055, 0.13, f.wood), box(0.06, 0.17, 0.36, f.wood, x * 0.115, 0.29, 0.05), bar(x * 0.115, [0.118, g.trail + 0.01], [0.445, -0.04], 0.065, 0.024, f.strap),
      box(0.075, 0.045, 0.12, f.strap, x * 0.115, g.y - 0.02, g.axle), ...f.cheek(x, x * 0.148, 0.375, 0.15),
      // Boxes of shot on the axle, between the barrel and the wheels.
      ...chest(x * 0.195, 0.355, -0.03, [0.09, 0.12, 0.22], f.strap, f.wood),
    ]),
    ...[[0.09, -0.8], [0.2, -0.44]].map(([y, z]) => box(0.24, 0.06, 0.06, f.wood, 0, y!, z!)), box(0.1, 0.05, 0.16, DARK, 0, 0.36, -0.28),
    // The staff its men turn it by, and the bucket on its trail.
    box(0.03, 0.03, 0.36, DARK, 0, 0.13, g.trail - 0.06, { rx: 24 }), turned([[0.05, 0], [0.06, 0.09]], '#8a5f38', [0, 0.14, -0.62], { sides: 7 }), ...(f.trail?.(0.24, -0.44) ?? []),
  ];
  const own: Recipe[] = [
    ground(id, g.ground), { id: `${id}:body`, parts: body }, { id: `${id}:barrel`, ...joint(g), parts: barrel(g, f) }, wheels(id, g, f),
    { id: `${id}:yard`, parts: pile(0.055, '#26272b', 0.55, -0.42) },
  ];
  if (level >= 1) own.push(
    { id: `${id}:barrel+1`, ...joint(g), parts: [...dolphins(g, GOLD), turned([[g.r * 1.14 * (f.flare ?? 1), 0], [g.r * 1.14 * (f.flare ?? 1), 0.045]], GOLD, [0, g.y, g.muzzle - 0.07], { rx: 90, sides: f.sides ?? 10 }), turned([[g.r * 1.32, 0], [g.r * 1.32, 0.05]], GOLD, [0, g.y, g.breech + 0.05], { rx: 90, sides: f.sides ?? 10 })] },
    { id: `${id}:body+1`, parts: [...pair((x) => [turned([[0.06, 0], [0.075, 0.025], [0.025, 0.06]], GOLD, [x * 0.335, g.wheel, g.axle], { rz: -x * 90, sides: 8 }), box(0.1, 0.03, 0.23, GOLD, x * 0.195, 0.44, -0.03)]), ...flag(0, 0.12, -0.76, 0.86)] },
    { id: `${id}:yard+1`, parts: [...chest(-0.62, 0, -0.5, [0.24, 0.15, 0.3], f.strap, f.wood)] },
  );
  return own;
}

/** Heavy Cannons may be bought up to their second level, Field Guns to their first (content UNIT_UPGRADES). */
export const DISCOVERY_GUNS: readonly Recipe[] = NATIONS.flatMap(({ id }) => [...[0, 1, 2].flatMap((l) => heavyCannon(id, l)), ...[0, 1].flatMap((l) => fieldGun(id, l))]);
