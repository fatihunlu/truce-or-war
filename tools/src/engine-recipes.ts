/**
 * Siege engines (decisions 0072, 0085): 'unit:<engine>@<level>:<part>', cut
 * where packages/render/src/engines.ts moves them. A part's pivot is the joint
 * it turns about; wheels turn, a throwing arm swings with its sling and its
 * counterweight, a ram's beam slides, a gun's barrel recoils on its carriage.
 * Every bought level is stouter and better shod than the last. The men who
 * work them are figures of their own, in their nation's dress.
 */
import { NATIONS } from '@truce-or-war/content';
import type { Part, Recipe } from './asset-recipes.js';
import { BLACK, BRONZE, CREAM, GOLD, HAND, IRON, LEATHER, STEEL, TEAM, WHITE, WOOD, arc, box, pair, taper, turned } from './hero-recipes.js';
import { crewUniform } from './discovery-army-recipes.js';
import { clothes } from './foot-recipes.js';
import { LOOKS, figure, type Figure } from './infantry-recipes.js';

type YZ = readonly [number, number];

export const TIMBER = '#7f5a37';
export const PALE = '#a07a4c';
export const DARK = '#5a4029';
const ROPE = '#c9b48a';
const HIDE = '#8d6a48';
const STONE = '#8f887d';
/** Fittings by level: rope and bronze, iron, steel, gilt; and gilt on tarred timber in the Age of Discovery. */
const FITTING = [BRONZE, IRON, STEEL, GOLD, GOLD] as const;
const TARRED = new Map<string, string>([[TIMBER, '#4a433c'], [PALE, '#7d6a50'], [DARK, '#2f2b29']]);
/** An engine's last level: its timbers tarred black against its gilding (decision 0086). */
const tarred = (recipes: Recipe[]): Recipe[] => recipes.map((r) => ({ ...r, parts: r.parts.map((p) => ('color' in p && p.color !== undefined && TARRED.has(p.color) ? { ...p, color: TARRED.get(p.color)! } : p)) }));

/** A squared timber from one point to another beside the engine's middle at `x`. */
export function bar(x: number, [y0, z0]: YZ, [y1, z1]: YZ, w: number, d: number, color: string, more: { team?: true } = {}): Part {
  return box(w, Math.hypot(y1 - y0, z1 - z0), d, color, x, y0, z0, { rx: (Math.atan2(z1 - z0, y1 - y0) * 180) / Math.PI, ...more });
}
/** Something round lying across the engine, `w` wide about x = 0. */
export const across = (r: number, w: number, color: string, y: number, z: number, sides = 8): Part => turned([[r, 0], [r, w]], color, [w / 2, y, z], { rz: 90, sides });

/** A wheel standing at `x`, its axle at (y, z): planks held by battens, or spokes in an iron tyre. */
function wheel(x: number, y: number, z: number, r: number, spoked: boolean, tyre: string): Part[] {
  const w = 0.07;
  const out = Math.sign(x);
  const hub = turned([[r * 0.24, 0], [r * 0.24, w + 0.05]], tyre, [x + (w + 0.05) / 2, y, z], { rz: 90, sides: 8 });
  if (!spoked) {
    return [
      turned([[r, 0], [r, w]], PALE, [x + w / 2, y, z], { rz: 90, sides: 12 }), hub,
      ...[-1, 1].map((k) => box(0.03, r * 1.7, r * 0.2, DARK, x + out * w * 0.5, y - r * 0.85, z + k * r * 0.45)),
    ];
  }
  return [
    turned([[r * 0.8, 0], [r, 0], [r, w], [r * 0.8, w], [r * 0.8, 0]], tyre, [x + w / 2, y, z], { rz: 90, sides: 12, open: true }), hub,
    ...[0, 45, 90, 135].map((rx) => {
      const a = (rx * Math.PI) / 180;
      return box(0.04, r * 1.7, r * 0.15, PALE, x, y - Math.cos(a) * r * 0.85, z - Math.sin(a) * r * 0.85, { rx });
    }),
  ];
}
/** A pair of wheels on their axle, turning about it. */
export const wheels = (id: string, end: 'front' | 'rear', x: number, r: number, z: number, spoked: boolean, tyre: string): Recipe => ({
  id: `${id}:wheel-${end}`, pivot: { at: [0, r, z] }, parts: [across(r * 0.16, x * 2, DARK, r, z, 6), ...pair((s) => wheel(s * x, r, z, r, spoked, tyre))],
});
/** The side's colour on the ground under it, so it is told from far above. */
export const ground = (id: string, r: number): Recipe => ({ id: `${id}:base`, parts: [{ lathe: [[r, 0.028]], sides: 16, color: WHITE, team: true }, { lathe: [[r + 0.024, 0.014], [r - 0.008, 0.034]], sides: 16, color: '#2a2622', open: true }] });
/** A round stone, or shot. */
export const ball = (r: number, color: string, x: number, y: number, z: number): Part => turned([[r * 0.5, 0], [r, r * 0.55], [r, r * 1.3], [r * 0.5, r * 1.85]], color, [x, y, z], { sides: 7 });
export const pile = (r: number, color: string, x: number, z: number): Part[] => [ball(r, color, x - r, 0, z), ball(r, color, x + r, 0, z + r * 0.3), ball(r, color, x, 0, z - r * 1.6), ball(r, color, x, r * 1.4, z - r * 0.4)];
/** A small flag of the side on a pole. */
export const flag = (x: number, y: number, z: number, h: number): Part[] => [box(0.03, h, 0.03, WOOD, x, y, z), turned([[0.03, 0], [0, 0.07]], GOLD, [x, y + h, z], { sides: 6 }), box(0.02, 0.2, 0.3, WHITE, x, y + h - 0.23, z - 0.165, TEAM), taper(0.02, 0.2, 0.02, 0.02, 0.14, WHITE, x, y + h - 0.13, z - 0.31, { rx: -90, ...TEAM })];

/* --------------------------------------------------------------------- ram */

/** A roof on wheels over a hanging beam: hides, then planks, then iron plates, then steel edged with gold, then black plates like a dragon's back. */
function ram(level: number): Recipe[] {
  const id = `unit:ram@${level}`;
  const fit = FITTING[level]!;
  const [roof, seam] = ([[HIDE, DARK], [PALE, IRON], [IRON, '#4c5157'], [STEEL, GOLD], ['#3f4650', GOLD]] as const)[level]!;
  const slope = 33.5;
  const body: Part[] = [
    ...pair((x) => [
      box(0.09, 0.11, 1.62, TIMBER, x * 0.33, 0.19, 0),
      ...[-0.66, 0, 0.66].map((z) => box(0.075, 0.52, 0.09, TIMBER, x * 0.33, 0.28, z)),
      box(0.085, 0.07, 1.66, TIMBER, x * 0.33, 0.76, 0),
      bar(x * 0.33, [0.3, -0.6], [0.76, -0.3], 0.05, 0.06, DARK), bar(x * 0.33, [0.3, 0.6], [0.76, 0.3], 0.05, 0.06, DARK),
    ]),
    ...[-0.72, 0.72].map((z) => box(0.72, 0.09, 0.09, TIMBER, 0, 0.2, z)),
    { gable: [1.6, 0.35, 1.06], color: roof, p: [0, 0.8, -0.1], ry: 90 },
    // Along the ridge, and the side's cloth over the middle of the roof.
    box(0.1, 0.06, 1.66, seam, 0, 1.115, -0.1),
    { gable: [0.5, 0.36, 1.1], color: WHITE, team: true, p: [0, 0.803, -0.1], ry: 90 },
    { gable: [0.56, 0.352, 1.08], color: level === 0 ? DARK : fit, p: [0, 0.802, -0.1], ry: 90 },
    // Battens or bands down both slopes.
    ...[-0.82, -0.53, 0.33, 0.62].flatMap((z) => pair((x) => [box(0.62, 0.035, 0.07, seam, x * 0.27, 0.955, z, { rz: -x * slope })])),
  ];
  if (level === 0) body.push(...pair((x) => [-0.67, 0.48].map((z) => box(0.34, 0.03, 0.2, x > 0 ? '#7a5a3c' : '#a5835c', x * 0.3, 0.95, z, { rz: -x * slope, ry: x * 7 }))));
  if (level >= 2) body.push(...pair((x) => [-0.42, 0, 0.42].map((z) => box(0.04, 0.34, 0.38, z === 0 ? seam : roof, x * 0.41, 0.36, z)))); // plates down the flanks
  if (level >= 3) body.push(...[-0.87, 0.67].map((z) => turned([[0.055, 0], [0.07, 0.05], [0, 0.16]], GOLD, [0, 1.15, z], { sides: 6 })), ...flag(0, 1.12, -0.62, 0.5));
  if (level === 4) body.push(
    // A crest of gilt teeth along the ridge, plates hung over the eaves, and the side's boards before the men who push.
    ...[-0.45, -0.2, 0.08, 0.36].map((z) => taper(0.05, 0.14, 0.02, 0, 0.13, GOLD, 0, 1.17, z)),
    ...pair((x) => Array.from({ length: 6 }, (_, i) => taper(0.035, 0.2, 0.035, 0.1, 0.13, i % 2 === 0 ? '#59626d' : GOLD, x * 0.545, 0.81, -0.74 + i * 0.255, { rz: 180 }))),
    ...pair((x) => [box(0.05, 0.42, 0.34, WHITE, x * 0.43, 0.32, -0.74, TEAM), box(0.06, 0.045, 0.37, GOLD, x * 0.43, 0.73, -0.74)]),
    ...flag(0, 1.12, 0.52, 0.42),
  );
  // The beam on its ropes, and what it strikes with.
  const y = 0.5;
  const beam: Part[] = [
    turned([[0.075, 0], [0.095, 2.06]], TIMBER, [0, y, -0.98], { rx: 90, sides: 8 }),
    ...[-0.62, -0.2, 0.3, 0.78, 0.96].map((z) => turned([[0.108, 0], [0.108, 0.07]], level === 0 ? ROPE : fit, [0, y, z], { rx: 90, sides: 8 })),
    ...[-0.5, 0.5].flatMap((z) => pair((x) => [box(0.025, 0.34, 0.025, ROPE, x * 0.09, y + 0.02, z, { rz: -x * 12 })])),
  ];
  const [face, horn] = ([[BRONZE, '#8a6a34'], [IRON, '#4c5157'], [IRON, STEEL], [GOLD, STEEL], [GOLD, '#4c5157']] as const)[level]!;
  // A ram's head: brow, muzzle and curled horns.
  beam.push(turned([[0.12, 0], [0.14, 0.1], [0.1, 0.24]], face, [0, y, 1.04], { rx: 90, sides: 8 }), taper(0.15, 0.17, 0.11, 0.11, 0.17, face, 0, y - 0.005, 1.23, { rx: 98 }));
  if (level >= 1) beam.push(...pair((x) => [turned([[0.045, 0], [0.095, 0.02], [0.095, 0.07], [0.045, 0.09]], horn, [x > 0 ? 0.2 : -0.11, y + 0.02, 1.13], { rz: 90, sides: 8 }), box(0.03, 0.03, 0.03, BLACK, x * 0.075, y + 0.06, 1.27)]));
  if (level === 2 || level === 4) beam.push(turned([[0.07, 0], [0, level === 4 ? 0.24 : 0.16]], STEEL, [0, y, 1.38], { rx: 90, sides: 6 }));
  if (level === 4) beam.push(...pair((x) => [taper(0.06, 0.06, 0, 0, 0.26, '#4c5157', x * 0.2, y + 0.06, 1.17, { rx: 62, rz: -x * 18 })]));
  return [
    ground(id, 0.92), { id: `${id}:body`, parts: body }, { id: `${id}:beam`, pivot: { at: [0, y, 0] }, parts: beam },
    wheels(id, 'front', 0.44, 0.19, 0.5, level >= 2, fit), wheels(id, 'rear', 0.44, 0.19, -0.5, level >= 2, fit),
  ];
}

/* ---------------------------------------------------------------- catapult */

/** One long arm in a twisted skein of rope, thrown up against a padded beam. */
function catapult(level: number): Recipe[] {
  const id = `unit:catapult@${level}`;
  const fit = FITTING[level]!;
  const stout = 1 + Math.min(level, 3) * 0.12;
  const axle: YZ = [0.4, -0.02];
  const body: Part[] = [
    ...pair((x) => [
      box(0.1 * stout, 0.13, 1.6, TIMBER, x * 0.32, 0.2, -0.04),
      // The uprights that stop the arm, braced from the front and the back.
      box(0.09 * stout, 0.8, 0.11, TIMBER, x * 0.32, 0.3, 0.17),
      bar(x * 0.32, [0.32, 0.68], [0.98, 0.22], 0.06, 0.07, PALE), bar(x * 0.32, [0.32, -0.32], [0.86, 0.12], 0.05, 0.06, PALE),
      turned([[0.13, 0], [0.13, 0.06]], fit, [x > 0 ? 0.45 : -0.39, axle[0], axle[1]], { rz: 90, sides: 8 }),
      // The windlass's crossed handles.
      ...[20, 65, 110, 155].map((rx) => box(0.03, 0.36, 0.03, DARK, x * 0.45, 0.38 - Math.cos((rx * Math.PI) / 180) * 0.18, -0.72 - Math.sin((rx * Math.PI) / 180) * 0.18, { rx })),
    ]),
    ...[-0.8, 0.7].map((z) => box(0.72, 0.1, 0.1, TIMBER, 0, 0.21, z)),
    // The skein of twisted rope, the padded beam, the drum of the windlass.
    across(0.1, 0.62, ROPE, axle[0], axle[1]), ...[-0.18, 0.18].map((x) => turned([[0.112, 0], [0.112, 0.03]], '#a8946c', [x, axle[0], axle[1]], { rz: 90, sides: 8 })),
    box(0.8, 0.13, 0.12, TIMBER, 0, 1.04, 0.17), box(0.34, 0.17, 0.09, LEATHER, 0, 1.02, 0.085),
    across(0.07, 0.76, PALE, 0.38, -0.72), across(0.082, 0.24, ROPE, 0.38, -0.72),
    // The side's cloth hung over the front.
    box(0.56, 0.36, 0.03, WHITE, 0, 0.5, 0.5, { rx: -35, ...TEAM }), box(0.6, 0.05, 0.045, level === 0 ? DARK : fit, 0, 0.79, 0.3, { rx: -35 }), box(0.58, 0.04, 0.04, level === 0 ? DARK : fit, 0, 0.485, 0.515, { rx: -35 }),
  ];
  if (level >= 1) body.push(...pair((x) => [-0.55, 0.45].map((z) => box(0.13 * stout, 0.15, 0.07, fit, x * 0.32, 0.19, z))), ...pair((x) => [box(0.13 * stout, 0.07, 0.14, fit, x * 0.32, 0.93, 0.17)]));
  // Higher up, steel frames stand about the springs, and gilded finials on the beam.
  if (level >= 2) body.push(...pair((x) => [box(0.06, 0.34, 0.3, fit, x * 0.41, 0.24, axle[1]), turned([[0.05, 0], [0.065, 0.04], [0, 0.15]], fit, [x * 0.36, 1.17, 0.17], { sides: 6 })]));
  if (level >= 3) body.push(...flag(0.32, 1.17, 0.17, 0.5));
  if (level === 4) body.push(
    ...flag(-0.32, 1.17, 0.17, 0.5),
    // Steel springs in fans before the uprights, and boards of the side's colour down the flanks.
    ...pair((x) => [-14, 8, 30].map((rx, i) => box(0.05, 0.46 - i * 0.06, 0.035, STEEL, x * 0.22, 0.42, 0.24 + i * 0.015, { rx }))),
    ...pair((x) => [box(0.03, 0.2, 0.62, WHITE, x * 0.4, 0.3, -0.34, TEAM), box(0.04, 0.04, 0.66, GOLD, x * 0.4, 0.5, -0.34), box(0.04, 0.04, 0.66, GOLD, x * 0.4, 0.27, -0.34)]),
  );
  const tip = 0.9;
  const pivot = { at: [0, axle[0], axle[1]] as const };
  const [ay, az] = axle;
  const arm: Part[] = [
    taper(0.11 * stout, 0.12, 0.075, 0.085, tip, PALE, 0, ay - 0.05, az),
    ...[0.22, 0.42, 0.62].map((h) => box(0.105 * stout, 0.05, 0.115, level === 0 ? ROPE : fit, 0, ay + h, az)),
    // The bowl opens forward when the arm stands, and up when it is drawn back.
    turned([[0.06, 0], [0.16, 0.05], [0.18, 0.13], [0.15, 0.13], [0.12, 0.06]], level >= 2 ? fit : DARK, [0, ay + tip, az - 0.02], { rx: 90, sides: 8 }),
  ];
  return [
    ground(id, 0.9), { id: `${id}:body`, parts: body }, { id: `${id}:arm`, pivot, parts: arm }, { id: `${id}:stone`, pivot, parts: [turned([[0.06, 0], [0.115, 0.06], [0.115, 0.14], [0.06, 0.2]], STONE, [0, ay + tip, az + 0.03], { rx: 90, sides: 7 })] },
    { id: `${id}:yard`, parts: pile(0.105, STONE, -0.66, 0.12) },
    wheels(id, 'front', 0.46, 0.21, 0.46, level >= 2, fit), wheels(id, 'rear', 0.46, 0.21, -0.5, level >= 2, fit),
  ];
}

/* --------------------------------------------------------------- trebuchet */

/** A long beam on a high axle, with a sling at one end and a box of stones at the other. Levels follow the Medieval Age's. */
function trebuchet(level: number): Recipe[] {
  const id = `unit:trebuchet@${level}`;
  const fit = FITTING[level + 1]!;
  const top = 1.24;
  const long = 1.06;
  const short = 0.36;
  const x0 = 0.34;
  const body: Part[] = [
    ...pair((x) => [
      box(0.11, 0.12, 1.86, TIMBER, x * x0, 0.17, 0),
      // The trestle: two long legs to the axle, a post between them and ties across.
      bar(x * x0, [0.27, 0.74], [top + 0.05, 0.03], 0.085, 0.1, TIMBER), bar(x * x0, [0.27, -0.74], [top + 0.05, -0.03], 0.085, 0.1, TIMBER),
      box(0.07, top - 0.3, 0.08, PALE, x * x0, 0.27, 0), box(0.06, 0.07, 0.82, PALE, x * x0, 0.62, 0),
      bar(x * x0, [0.28, 0.36], [0.64, 0], 0.045, 0.05, PALE), bar(x * x0, [0.28, -0.36], [0.64, 0], 0.045, 0.05, PALE),
      box(0.15, 0.17, 0.17, fit, x * x0, top - 0.075, 0), box(0.14, 0.15, 0.09, fit, x * x0, 0.16, 0.74), box(0.14, 0.15, 0.09, fit, x * x0, 0.16, -0.74),
      ...[20, 65, 110, 155].map((rx) => box(0.03, 0.38, 0.03, DARK, x * 0.5, 0.42 - Math.cos((rx * Math.PI) / 180) * 0.19, -0.8 - Math.sin((rx * Math.PI) / 180) * 0.19, { rx })),
    ]),
    ...[-0.9, 0.9].map((z) => box(0.8, 0.1, 0.1, TIMBER, 0, 0.18, z)), ...[-0.42, 0.42].map((z) => box(0.62, 0.08, 0.08, TIMBER, 0, 0.18, z)),
    // The trough the sling runs in, the windlass, the axle.
    box(0.26, 0.035, 1.5, PALE, 0, 0.25, -0.05), ...pair((x) => [box(0.035, 0.07, 1.5, DARK, x * 0.13, 0.25, -0.05)]),
    across(0.075, 0.86, PALE, 0.42, -0.8), across(0.09, 0.28, ROPE, 0.42, -0.8), ...pair((x) => [box(0.06, 0.24, 0.1, TIMBER, x * x0, 0.27, -0.8)]),
    across(0.055, 0.84, fit, top, 0),
    ...pair((x) => [box(0.025, 0.36, 0.5, WHITE, x * (x0 + 0.055), 0.27, 0, TEAM), box(0.032, 0.045, 0.52, fit, x * (x0 + 0.056), 0.63, 0)]),
  ];
  if (level >= 1) body.push(...pair((x) => [turned([[0.05, 0], [0.07, 0.04], [0, 0.17]], fit, [x * x0, top + 0.1, 0], { sides: 6 })]), ...[0.74, -0.74].flatMap((z) => pair((x) => [bar(x * (x0 + 0.05), [0.5, z * 0.755], [0.6, z * 0.68], 0.03, 0.12, fit)])));
  if (level >= 2) body.push(...flag(x0, top + 0.1, 0, 0.6), ...flag(-x0, top + 0.1, 0, 0.6));
  if (level === 3) body.push(
    // The trestles boarded in the side's colour between their legs, gilt suns on the axle's ends, gilt feet.
    ...pair((x) => [taper(0.025, 0.66, 0.025, 0.3, 0.36, WHITE, x * (x0 + 0.03), 0.7, 0, TEAM), box(0.04, 0.045, 0.74, GOLD, x * (x0 + 0.035), 0.68, 0), box(0.04, 0.045, 0.36, GOLD, x * (x0 + 0.035), 1.04, 0)]),
    ...pair((x) => [turned([[0.13, 0], [0.13, 0.03], [0.05, 0.06]], GOLD, [x * 0.46, top, 0], { rz: -x * 90, sides: 8 })]),
    ...pair((x) => [-0.9, 0.9].map((z) => box(0.12, 0.13, 0.13, GOLD, x * 0.42, 0.165, z))),
  );
  const arm: Part[] = [
    taper(0.15, 0.16, 0.07, 0.08, long + short, PALE, 0, top - short, 0),
    ...[-0.22, 0.12, 0.34, 0.6, 0.84].map((h, i) => box(0.165 - i * 0.017, 0.05, 0.175 - i * 0.017, level === 0 && i > 1 ? ROPE : fit, 0, top + h, 0)),
    turned([[0.025, 0], [0.02, 0.08]], fit, [0, top + long, 0], { sides: 6 }),
  ];
  const w = 0.38 + level * 0.025;
  const weight: Part[] = [
    ...pair((x) => [box(0.035, 0.2, 0.07, fit, x * 0.11, top - short - 0.15, 0)]),
    taper(w * 0.86, w * 1.05, w, w * 1.3, 0.36, level === 0 ? DARK : TIMBER, 0, top - short - 0.5, 0),
    ...[0, 0.3].map((h) => taper(w * (0.88 + h * 0.4), w * (1.07 + h * 0.75), w * (0.9 + h * 0.4), w * (1.09 + h * 0.75), 0.05, fit, 0, top - short - 0.5 + h, 0)),
    box(w * 0.7, 0.05, w * 0.95, STONE, 0, top - short - 0.145, 0), ...[-1, 1].map((k) => box(w * 0.5, 0.2, 0.02, WHITE, 0, top - short - 0.42, k * (w * 0.6 + 0.02), TEAM)),
  ];
  const tip = top + long;
  const reach = 0.52;
  const sling: Part[] = [...pair((x) => [box(0.018, reach, 0.018, ROPE, x * 0.03, tip, 0, { rz: -x * 3 })]), taper(0.13, 0.05, 0.16, 0.05, 0.13, LEATHER, 0, tip + reach - 0.03, -0.04)];
  const hang = { at: [0, tip, 0] as const };
  return [
    ground(id, 1.02), { id: `${id}:body`, parts: body }, { id: `${id}:arm`, pivot: { at: [0, top, 0] }, parts: arm }, { id: `${id}:weight`, pivot: { at: [0, top - short, 0] }, parts: weight },
    { id: `${id}:sling`, pivot: hang, parts: sling }, { id: `${id}:stone`, pivot: hang, parts: [ball(0.12, STONE, 0, tip + reach - 0.06, 0.05)] },
    { id: `${id}:yard`, parts: pile(0.12, STONE, 0.78, 0.28) },
    wheels(id, 'front', 0.48, 0.18, 0.58, level >= 1, fit), wheels(id, 'rear', 0.48, 0.18, -0.58, level >= 1, fit),
  ];
}

/* ------------------------------------------------------------ siege cannon */

/** A hooped iron bombard, then a cast bronze gun on a painted carriage; the Age of Discovery's are in discovery-gun-recipes.ts. */
function siegeCannon(level: number): Recipe[] {
  const id = `unit:siege_cannon@${level}`;
  const cast = level === 1;
  const [metal, ring] = cast ? [BRONZE, GOLD] : ['#4b4f55', '#33363b'];
  const y = 0.47;
  const r = 0.32;
  const body: Part[] = [
    // Two cheeks run back to the trail on the ground.
    ...pair((x) => [
      bar(x * 0.17, [0.05, -1.02], [0.36, 0.0], 0.075, 0.17, TIMBER), box(0.08, 0.2, 0.44, TIMBER, x * 0.17, 0.27, 0.06),
      box(0.03, 0.15, 0.4, WHITE, x * 0.218, 0.3, 0.06, TEAM), bar(x * 0.216, [0.115, -0.82], [0.32, -0.16], 0.02, 0.1, WHITE, TEAM), box(0.1, 0.05, 0.13, ring, x * 0.17, y - 0.01, 0.05),
    ]),
    ...[-0.86, -0.5, 0.2].map((z) => box(0.36, 0.07, 0.08, DARK, 0, z > 0 ? 0.3 : 0.29 + z * 0.24, z)),
    turned([[0.05, 0], [0.05, 0.04]], ring, [0, 0.1, -1.05], { rx: 90, sides: 8 }), box(0.16, 0.05, 0.2, PALE, 0, 0.36, -0.2),
  ];
  const barrel: Part[] = [
    turned(cast ? [[0.05, -0.56], [0.13, -0.5], [0.145, -0.42], [0.135, 0], [0.105, 0.55], [0.1, 0.74], [0.14, 0.8], [0.135, 0.87], [0.075, 0.87], [0.07, 0.72]] : [[0.09, -0.52], [0.12, -0.48], [0.12, -0.16], [0.16, -0.12], [0.16, 0.74], [0.18, 0.76], [0.18, 0.84], [0.11, 0.84], [0.1, 0.7]], metal, [0, y, 0], { rx: 90, sides: 10 }),
    turned([[0.07, 0.7], [0, 0.71]], BLACK, [0, y, 0.02], { rx: 90, sides: 8 }),
    ...(cast ? [-0.38, -0.06, 0.3, 0.6] : [-0.02, 0.14, 0.3, 0.46, 0.62]).map((z, i) => turned([[cast ? 0.158 - i * 0.013 : 0.178, 0], [cast ? 0.158 - i * 0.013 : 0.178, 0.045]], ring, [0, y, z], { rx: 90, sides: 10 })),
    across(0.05, 0.42, ring, y, 0.05),
    ...(cast ? [turned([[0.03, 0], [0.055, 0.04], [0.02, 0.09]], GOLD, [0, y, -0.55], { rx: -90, sides: 8 }), ...[-0.045, 0.045].map((x) => ({ ...arc([x, y + 0.1, 0.12], 0.06, -90, 90, 4, 0.025, GOLD)[1]! })), box(0.12, 0.03, 0.12, WHITE, 0, y + 0.125, -0.22, TEAM)] : [box(0.05, 0.04, 0.05, BLACK, 0, y + 0.11, -0.3)]),
  ];
  return [
    ground(id, 0.92), { id: `${id}:body`, parts: body }, { id: `${id}:barrel`, pivot: { at: [0, y, 0.05] }, parts: barrel },
    { id: `${id}:yard`, parts: [...pile(0.075, '#26272b', -0.62, -0.05), turned([[0.09, 0], [0.115, 0.1], [0.115, 0.16], [0.09, 0.26]], TIMBER, [0.66, 0, -0.62]), turned([[0.118, 0], [0.118, 0.03]], ring, [0.66, 0.11, -0.62])] },
    wheels(id, 'front', 0.32, r, 0.06, cast, cast ? '#3f4247' : IRON),
  ];
}

/* -------------------------------------------------------------------- crew */

/** A gunner's staff: a wet sponge at one end, the rammer's block at the other. */
const rammer: readonly Part[] = [box(0.035, 1.05, 0.035, WOOD, HAND[0], HAND[1] - 0.35, HAND[2]), turned([[0.05, 0], [0.065, 0.03], [0.065, 0.14], [0.05, 0.17]], CREAM, [HAND[0], HAND[1] + 0.68, HAND[2]], { sides: 7 }), turned([[0.05, 0], [0.05, 0.1]], DARK, [HAND[0], HAND[1] - 0.4, HAND[2]], { sides: 7 })];

/**
 * 'unit:crew_<nation>@<age>' work the wooden engines and 'unit:gunner_<nation>@<age>' the guns, dressed for their
 * side's age as its soldiers are (decision 0086). No base of their own, for they stand about the engine's.
 */
const CREW: readonly Recipe[] = NATIONS.flatMap(({ id }) => {
  const n = LOOKS[id]!;
  const man = (name: string, f: Figure): Recipe[] => figure(name, f).filter((r) => !r.id.endsWith(':base'));
  return [
    ...[0, 1, 2, 3].flatMap((age) => man(`crew_${id}@${age}`, { ...clothes(n, age), ownHair: n.ownHair === true && age === 0, head: [n.hats[age]!] })),
    ...man(`crew_${id}@4`, crewUniform(n, id)), ...man(`gunner_${id}@3`, { ...clothes(n, 3), head: [n.gunHat], right: rammer }), ...man(`gunner_${id}@4`, { ...crewUniform(n, id), right: rammer }),
  ];
});

const MAKE: Readonly<Record<string, (level: number) => Recipe[]>> = { ram, catapult, trebuchet, siege_cannon: siegeCannon };
/** Levels drawn here: all, but for the cannon, which becomes another gun with the Age of Discovery. */
const LEVELS: Readonly<Record<string, number>> = { ram: 4, catapult: 4, trebuchet: 3, siege_cannon: 1 };
export const ENGINES: readonly Recipe[] = [...Object.entries(MAKE).flatMap(([kind, make]) => Array.from({ length: LEVELS[kind]! + 1 }, (_, l) => (kind !== 'siege_cannon' && l === LEVELS[kind] ? tarred(make(l)) : make(l))).flat()), ...CREW];
