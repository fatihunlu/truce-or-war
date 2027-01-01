/**
 * The Culture Center, one look per age: a stage and the people's place before
 * it. What happens on stage faces the camera.
 */
import { chimney, type Part, type Recipe } from './asset-recipes.js';
import { BRICK, GLOW, GREEN, GREY, MARBLE, MARBLE_DARK, PLASTER, TIMBER, TRIM, WATER, archWindow, block, column, hedge, ring, roofFacing } from './civic-parts.js';
import { CHALK, CHALK_DARK, GRAVEL, LAWN, LEAF, OAK_DARK, PLANK, ROSE, STUCCO, cone, halfDisc, house, lamp, mansard, stack } from './discovery-parts.js';
import { box, pair, turned } from './hero-hall-recipes.js';

const GOLD = '#d8a443';
const CREAM = '#f1e6c8';
const CURTAIN = '#a8342c';
const STONE = '#8f897f';
const FIRE = '#f2a640';
const DARK = '#2f2a26';
const PENNANTS = ['#d8a443', '#b8453a', '#f1e6c8', '#4f8fb4'] as const;

/** A drum standing on its foot, skin up. */
const drum = (x: number, z: number, base: number, s: number, color: string): Part[] => [
  { lathe: [[0.1, 0], [0.13, 0.1], [0.12, 0.24]], sides: 10, color, p: [x, base, z], s },
  { lathe: [[0.13, 0], [0.13, 0.03]], sides: 10, color: CREAM, p: [x, base + 0.24 * s, z], s },
];

/** A carved and painted pole. */
function pole(x: number, z: number, base: number): Part[] {
  return [
    { lathe: [[0.11, 0], [0.11, 0.26], [0.08, 0.28]], sides: 8, color: TIMBER, p: [x, base, z] },
    { box: [0.22, 0.22, 0.2], color: '#b8663a', p: [x, base + 0.28, z] },
    ...[-0.05, 0.05].map((dx): Part => ({ box: [0.05, 0.06, 0.03], color: CREAM, p: [x + dx, base + 0.4, z + 0.1] })),
    { box: [0.12, 0.03, 0.03], color: DARK, p: [x, base + 0.32, z + 0.1] },
    { box: [0.44, 0.1, 0.07], color: GOLD, p: [x, base + 0.5, z] },
    { box: [0.2, 0.2, 0.18], color: '#3d6a8a', p: [x, base + 0.6, z] },
    ...[-0.045, 0.045].map((dx): Part => ({ box: [0.045, 0.05, 0.03], color: CREAM, p: [x + dx, base + 0.71, z + 0.09] })),
    { gable: [0.2, 0.14, 0.2], color: '#ffffff', team: true, p: [x, base + 0.8, z], ry: 90 },
  ];
}

/** A line of pennants between two points, sagging in the middle. */
function pennants(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, n: number): Part[] {
  return Array.from({ length: n }, (_, i): Part => {
    const t = (i + 0.5) / n;
    const y = y0 + (y1 - y0) * t - 0.16 * Math.sin(Math.PI * t);
    const flag = { p: [x0 + (x1 - x0) * t, y - 0.1, z0 + (z1 - z0) * t] as const, ry: (-Math.atan2(z1 - z0, x1 - x0) * 180) / Math.PI };
    return i % 2 === 0 ? { box: [0.09, 0.12, 0.02], color: '#ffffff', team: true, ...flag } : { box: [0.09, 0.12, 0.02], color: PENNANTS[((i - 1) / 2) % PENNANTS.length]!, ...flag };
  });
}

/** A round striped tent with a valance. */
function tent(x: number, z: number, r: number, base: number): Part[] {
  return [
    ...ring(x, z, r * 0.9, 12, 0, 360, (px, pz, w, ry, i): Part[] => [i % 2 ? { box: [w, 0.42, 0.04], color: CREAM, p: [px, base, pz], ry } : { box: [w, 0.42, 0.04], color: '#ffffff', team: true, p: [px, base, pz], ry }]),
    { lathe: [[r * 1.08, 0], [r * 1.08, 0.07], [r * 0.5, 0.3], [0, 0.62]], sides: 12, color: '#ffffff', team: true, p: [x, base + 0.4, z] },
    { lathe: [[r * 1.1, 0], [r * 1.1, 0.06]], sides: 12, color: CREAM, p: [x, base + 0.38, z], open: true },
    { box: [0.22, 0.34, 0.04], color: '#3a2b24', p: [x, base, z + r * 0.9] },
    { lathe: [[0.035, 0], [0.05, 0.05], [0, 0.12]], sides: 6, color: GOLD, p: [x, base + 1.0, z] },
  ];
}

export const CULTURE_CENTERS: readonly Recipe[] = [
  {
    // Ancient: the story fire. Carved poles, drums, a painted cloth behind a low stage, and logs round the flames.
    id: 'building:culture_center',
    parts: [
      { box: [2.6, 0.06, 2.6], color: '#b09a72' },
      { lathe: [[0.86, 0], [0.86, 0.02]], sides: 16, color: '#c6b288', p: [0, 0.06, 0.42] },
      // The stage, and the players' hut behind it.
      { box: [1.72, 0.18, 0.98], color: '#8b6a45', p: [0, 0.06, -0.72] },
      ...[-0.64, -0.32, 0, 0.32, 0.64].map((x): Part => ({ box: [0.28, 0.02, 0.96], color: '#a07c52', p: [x, 0.24, -0.72] })),
      { box: [0.5, 0.09, 0.18], color: '#8b6a45', p: [0, 0.06, -0.15] },
      { box: [1.6, 0.9, 0.36], color: '#b99a6c', p: [0, 0.24, -1.02] },
      ...[-0.8, 0.8].map((x): Part => ({ box: [0.09, 0.94, 0.09], color: TIMBER, p: [x, 0.24, -0.82] })),
      { gable: [1.9, 0.4, 0.62], color: '#ffffff', team: true, p: [0, 1.14, -1.0] },
      { box: [1.96, 0.05, 0.07], color: TIMBER, p: [0, 1.52, -1.0] },
      // The painted cloth on its front: a sun over hills.
      { box: [1.46, 0.8, 0.03], color: CREAM, p: [0, 0.3, -0.825] },
      { box: [1.46, 0.07, 0.04], color: '#ffffff', team: true, p: [0, 1.03, -0.82] },
      { lathe: [[0.17, 0], [0.17, 0.03]], sides: 14, color: GOLD, p: [0.16, 0.74, -0.82], rx: 90 },
      ...([[-0.46, 0.4, '#8a3a2c'], [0.46, 0.34, '#8a3a2c'], [0, 0.28, '#b8663a']] as const).map(([x, h, color], i): Part => ({ gable: [0.03, h, 0.54], color, p: [x, 0.3, -0.8 + i * 0.008], ry: 90 })),
      ...drum(-0.6, -0.5, 0.26, 1.1, '#8a3a2c'), ...drum(-0.32, -0.42, 0.26, 0.8, '#3d6a8a'), ...drum(0.6, -0.48, 0.26, 1.2, '#b8663a'),
      ...pole(-1.1, -0.3, 0.06), ...pole(1.1, -0.3, 0.06),
      // The fire in its ring of stones.
      ...ring(0, 0.42, 0.24, 9, 0, 360, (x, z, _w, ry, i): Part[] => [{ box: [0.13, 0.09 + (i % 3) * 0.02, 0.1], color: i % 2 ? STONE : GREY, p: [x, 0.07, z], ry }]),
      ...[20, 80, 140].map((ry): Part => ({ box: [0.36, 0.06, 0.07], color: '#4a3524', p: [0, 0.1, 0.42], ry })),
      { lathe: [[0.14, 0], [0.11, 0.12], [0.04, 0.28], [0, 0.4]], sides: 6, color: FIRE, p: [0, 0.14, 0.42], smoke: true },
      { lathe: [[0.07, 0], [0.05, 0.1], [0, 0.24]], sides: 5, color: '#ffe08a', p: [0.03, 0.16, 0.5] },
      // Logs to sit on.
      ...ring(0, 0.42, 0.7, 5, 92, 268, (x, z, _w, ry): Part[] => [{ box: [0.4, 0.13, 0.15], color: TIMBER, p: [x, 0.07, z], ry }]),
      { glb: 'town:tree-crooked', p: [-1.02, 0.04, 0.98], s: 0.42 },
      { glb: 'town:rock-small', p: [1.08, 0.04, 1.06], s: 0.18, ry: 60 },
    ],
  },
  {
    // Classical: an open theatre. Marble tiers round the orchestra under a covered walk, and a low stage between two columns.
    id: 'building:culture_center@1',
    parts: [
      { box: [2.6, 0.08, 2.6], color: MARBLE_DARK },
      { box: [2.5, 0.02, 0.9], color: GREEN, p: [0, 0.08, 0.82] },
      // The tiers, each higher than the one before; two stairways part the benches.
      ...[0, 1, 2, 3].flatMap((t): Part[] => ring(0, 0.16, 0.55 + t * 0.17, 12, -98, 98, (x, z, w, ry, i): Part[] => [
        { box: [w + 0.03, 0.14 + t * 0.15 + (i === 3 || i === 8 ? 0.012 : 0), 0.18], color: i === 3 || i === 8 ? MARBLE_DARK : t % 2 ? '#d8d0bd' : MARBLE, p: [x, 0.08, z], ry },
      ])),
      // The walk behind the last tier: columns under a ring of roof.
      ...ring(0, 0.16, 1.2, 12, -98, 98, (x, z, w, ry): Part[] => [{ box: [w + 0.02, 0.62, 0.1], color: PLASTER, p: [x, 0.08, z], ry }]),
      ...ring(0, 0.16, 1.2, 12, -98, 98, (x, z) => column(x, z, 0.36, 0.7, MARBLE, 0.038)),
      ...ring(0, 0.16, 1.17, 12, -98, 98, (x, z, w, ry): Part[] => [
        { box: [w + 0.02, 0.06, 0.2], color: MARBLE, p: [x, 1.05, z], ry },
        { gable: [w + 0.05, 0.16, 0.26], color: '#ffffff', team: true, p: [x, 1.11, z], ry },
      ]),
      // The orchestra with its pattern and the altar flame.
      { lathe: [[0.5, 0], [0.5, 0.03]], sides: 18, color: '#d9b48a', p: [0, 0.08, 0.2] },
      { lathe: [[0.4, 0], [0.4, 0.035]], sides: 18, color: MARBLE, p: [0, 0.08, 0.2] },
      { lathe: [[0.3, 0], [0.3, 0.04]], sides: 18, color: '#b8663a', p: [0, 0.08, 0.2] },
      { lathe: [[0.22, 0], [0.22, 0.045]], sides: 18, color: MARBLE, p: [0, 0.08, 0.2] },
      { lathe: [[0.1, 0], [0.07, 0.05], [0.07, 0.16], [0.11, 0.2]], sides: 8, color: MARBLE_DARK, p: [0, 0.12, 0.2] },
      { lathe: [[0.08, 0], [0.05, 0.08], [0, 0.19]], sides: 6, color: FIRE, p: [0, 0.32, 0.2], smoke: true },
      // The stage, low so nobody's view is blocked.
      { box: [1.5, 0.16, 0.42], color: MARBLE, p: [0, 0.08, 0.92] },
      { box: [1.56, 0.04, 0.48], color: '#b08a5c', p: [0, 0.22, 0.92] },
      { box: [0.9, 0.015, 0.3], color: GOLD, p: [0, 0.26, 0.92] },
      { box: [0.82, 0.02, 0.24], color: '#ffffff', team: true, p: [0, 0.26, 0.92] },
      // A harp waits on it.
      { box: [0.2, 0.05, 0.1], color: GOLD, p: [-0.2, 0.28, 0.92] },
      ...[-1, 1].map((side): Part => ({ box: [0.035, 0.26 + (side > 0 ? 0.06 : 0), 0.05], color: GOLD, p: [-0.2 + side * 0.085, 0.31, 0.92] })),
      { box: [0.24, 0.035, 0.05], color: GOLD, p: [-0.2, 0.58, 0.92] },
      ...[-0.04, 0, 0.04].map((x): Part => ({ box: [0.01, 0.26, 0.02], color: CREAM, p: [-0.2 + x, 0.33, 0.92] })),
      ...drum(0.18, 0.92, 0.27, 0.7, CURTAIN),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x): Part => ({ box: [0.16, 0.1, 0.02], color: '#ffffff', team: true, p: [x, 0.1, 1.14] })),
      ...[-1, 1].flatMap((side): Part[] => [
        ...column(side * 0.94, 0.94, 0.78, 0.1, MARBLE, 0.075),
        { box: [0.24, 0.05, 0.24], color: MARBLE, p: [side * 0.94, 0.88, 0.94] },
        // Two masks: one laughs, one weeps.
        { lathe: [[0.15, 0], [0.13, 0.06]], sides: 10, color: GOLD, p: [side * 0.94, 1.07, 0.92], rx: 90 },
        ...[-0.055, 0.055].map((dx): Part => ({ box: [0.045, 0.045, 0.02], color: DARK, p: [side * 0.94 + dx, 1.09, 0.985] })),
        { box: [0.11, 0.025, 0.02], color: DARK, p: [side * 0.94, side === 1 ? 0.99 : 1.0, 0.985] },
        ...[-0.055, 0.055].map((dx): Part => ({ box: [0.025, 0.035, 0.02], color: DARK, p: [side * 0.94 + dx, side === 1 ? 1.01 : 0.975, 0.985] })),
        hedge(side * 1.17, 0.9, 0.08, 0.6, 0.1),
      ]),
    ],
  },
  {
    // Medieval: the fair. A timbered playhouse with a gallery, a curtained stage, striped tents and pennants overhead.
    id: 'building:culture_center@2',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#a39c8f' },
      { lathe: [[0.66, 0], [0.66, 0.02]], sides: 14, color: '#c2b18d', p: [0, 0.08, 0.6] },
      // The playhouse: stone below, timber and plaster above.
      { box: [1.9, 0.5, 0.72], color: GREY, p: [0, 0.08, -0.84] },
      { box: [2.0, 0.52, 0.8], color: PLASTER, p: [0, 0.58, -0.82] },
      { box: [2.06, 0.06, 0.86], color: TIMBER, p: [0, 0.56, -0.82] },
      { box: [2.06, 0.06, 0.86], color: TIMBER, p: [0, 1.06, -0.82] },
      ...[-0.98, -0.6, -0.22, 0.22, 0.6, 0.98].map((x): Part => ({ box: [0.06, 0.48, 0.03], color: TIMBER, p: [x, 0.6, -0.41] })),
      ...[-0.79, 0.79].flatMap((x) => archWindow(x, 0.72, -0.42, 0.18, 0.26, GLOW, TIMBER)),
      ...archWindow(0, 0.66, -0.42, 0.28, 0.36, '#3a2b24', TIMBER),
      { gable: [2.16, 0.6, 1.0], color: '#ffffff', team: true, p: [0, 1.12, -0.82] },
      ...roofFacing(0, -0.56, 0.62, 0.4, 0.62, 1.12, PLASTER),
      ...chimney(0.76, -0.98, 0.58, 1.8, 1.1),
      // The stage thrust into the yard, with its curtains drawn back.
      { box: [1.2, 0.2, 0.6], color: '#8b6a45', p: [0, 0.08, -0.16] },
      { box: [1.24, 0.03, 0.64], color: '#a07c52', p: [0, 0.28, -0.16] },
      ...[-0.15, 0.15].map((x): Part => ({ box: [0.2, 0.08, 0.14], color: '#8b6a45', p: [x, 0.08, 0.2] })),
      ...[-1, 1].flatMap((side): Part[] => [
        { box: [0.06, 0.66, 0.06], color: TIMBER, p: [side * 0.58, 0.3, 0.1] },
        ...[0, 1, 2].map((i): Part => ({ box: [0.08, 0.46 - i * 0.03, 0.05], color: i % 2 ? '#8a2a22' : CURTAIN, p: [side * (0.51 - i * 0.07), 0.37 + i * 0.03, 0.08] })),
      ]),
      { box: [1.22, 0.14, 0.05], color: '#ffffff', team: true, p: [0, 0.84, 0.1] },
      { box: [1.26, 0.04, 0.07], color: GOLD, p: [0, 0.97, 0.1] },
      { box: [1.26, 0.03, 0.06], color: GOLD, p: [0, 0.82, 0.1] },
      // A lute and a drum wait on the boards.
      ...drum(0.3, -0.1, 0.31, 0.75, CURTAIN),
      { lathe: [[0.09, 0], [0.09, 0.04]], sides: 8, color: '#b98a4a', p: [-0.24, 0.42, -0.05], rx: 70 },
      { box: [0.03, 0.2, 0.03], color: TIMBER, p: [-0.24, 0.48, -0.06], rx: -14 },
      ...tent(-0.92, 0.36, 0.28, 0.08), ...tent(0.92, 0.36, 0.28, 0.08),
      // Pennants from the tents to a maypole in the yard.
      { lathe: [[0.035, 0], [0.03, 1.2]], sides: 6, color: TRIM, p: [0, 0.08, 1.0] },
      { lathe: [[0.06, 0], [0, 0.12]], sides: 6, color: GOLD, p: [0, 1.28, 1.0] },
      ...pennants(-0.9, 1.1, 0.4, 0, 1.24, 1.0, 8), ...pennants(0.9, 1.1, 0.4, 0, 1.24, 1.0, 8),
      ...[-0.45, 0.45].map((x): Part => ({ box: [0.46, 0.12, 0.13], color: TIMBER, p: [x, 0.09, 0.72], ry: x * 40 })),
      ...[-1, 1].map((side): Part => ({ lathe: [[0.09, 0], [0.12, 0.1], [0.09, 0.22]], sides: 8, color: '#6b4d35', p: [side * 1.1, 0.08, 1.04] })),
    ],
  },
  {
    // Gunpowder: the opera house. A round auditorium under a shallow dome, the stage tower behind, and an arcade of lit doors over the square.
    id: 'building:culture_center@3',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#b5a88f' },
      // The stage tower.
      ...block(0, -0.98, 1.2, 1.36, 0.5, 0.08, BRICK, 0),
      { gable: [1.3, 0.36, 0.6], color: '#ffffff', team: true, p: [0, 1.44, -0.98] },
      ...chimney(0.36, -1.02, 0.56, 1.98, 1.4),
      // The auditorium.
      { lathe: [[0.74, 0], [0.74, 0.06], [0.71, 0.08], [0.71, 0.86], [0.76, 0.9], [0.76, 0.96]], sides: 18, color: TRIM, p: [0, 0.08, -0.5] },
      { lathe: [[0.74, 0], [0.8, 0.12], [0.53, 0.26], [0.29, 0.36], [0.2, 0.38]], sides: 18, color: '#ffffff', team: true, p: [0, 1.04, -0.5] },
      { lathe: [[0.77, 0], [0.77, 0.04]], sides: 18, color: GOLD, p: [0, 1.02, -0.5] },
      { lathe: [[0.2, 0], [0.2, 0.14], [0.24, 0.16], [0.24, 0.19]], sides: 10, color: GLOW, p: [0, 1.4, -0.5] },
      { lathe: [[0.25, 0], [0.18, 0.1], [0, 0.17]], sides: 10, color: '#ffffff', team: true, p: [0, 1.58, -0.5] },
      { lathe: [[0.04, 0], [0.055, 0.05], [0, 0.16]], sides: 6, color: GOLD, p: [0, 1.74, -0.5] },
      // The wings.
      ...[-1, 1].flatMap((side): Part[] => [
        ...block(side * 0.98, -0.24, 0.44, 0.72, 0.8, 0.08, BRICK, 0),
        ...archWindow(side * 0.98, 0.26, 0.165, 0.18, 0.36, GLOW),
        ...roofFacing(side * 0.98, -0.24, 0.54, 0.3, 0.9, 0.8, BRICK),
      ]),
      // The foyer: five lit arches, a balcony and a pediment with a gilded lyre.
      { box: [1.36, 0.78, 0.4], color: TRIM, p: [0, 0.14, 0.28] },
      { box: [1.5, 0.06, 0.62], color: '#d2c3a4', p: [0, 0.08, 0.34] },
      ...[-0.52, -0.26, 0, 0.26, 0.52].flatMap((x) => archWindow(x, 0.14, 0.485, 0.17, 0.34, x === 0 ? CURTAIN : GLOW, '#d2c3a4')),
      { box: [1.4, 0.04, 0.5], color: '#d2c3a4', p: [0, 0.54, 0.32] },
      ...[-0.65, -0.39, -0.13, 0.13, 0.39, 0.65].flatMap((x) => column(x, 0.52, 0.26, 0.58, MARBLE, 0.03)),
      ...[-0.52, -0.26, 0, 0.26, 0.52].map((x): Part => ({ box: [0.13, 0.2, 0.03], color: GLOW, p: [x, 0.62, 0.485] })),
      { box: [1.46, 0.09, 0.56], color: '#d2c3a4', p: [0, 0.84, 0.3] },
      { gable: [0.6, 0.26, 0.84], color: TRIM, p: [0, 0.915, 0.31], ry: 90 },
      { gable: [0.56, 0.32, 0.98], color: '#ffffff', team: true, p: [0, 0.92, 0.3], ry: 90 },
      { lathe: [[0.07, 0], [0.07, 0.03]], sides: 10, color: GOLD, p: [0, 1.0, 0.605], rx: 90 },
      { box: [0.16, 0.04, 0.05], color: GOLD, p: [0, 1.23, 0.52] },
      ...[-1, 1].map((side): Part => ({ box: [0.035, 0.24, 0.05], color: GOLD, p: [side * 0.07, 1.26, 0.52] })),
      { box: [0.2, 0.03, 0.05], color: GOLD, p: [0, 1.47, 0.52] },
      ...[-0.03, 0.03].map((x): Part => ({ box: [0.012, 0.2, 0.03], color: GOLD, p: [x, 1.27, 0.52] })),
      // A red carpet down to the square, lamps, hedged lawns and a fountain in each.
      { box: [0.26, 0.035, 0.46], color: CURTAIN, p: [0, 0.085, 0.86] },
      { box: [0.26, 0.03, 0.14], color: CURTAIN, p: [0, 0.125, 0.58] },
      ...[-1, 1].flatMap((side): Part[] => [
        { lathe: [[0.06, 0], [0.025, 0.06], [0.025, 0.42]], sides: 6, color: DARK, p: [side * 0.3, 0.08, 0.92] },
        { lathe: [[0.04, 0], [0.065, 0.08], [0, 0.15]], sides: 6, color: GLOW, p: [side * 0.3, 0.5, 0.92] },
        { box: [0.64, 0.02, 0.62], color: GREEN, p: [side * 0.88, 0.08, 0.9] },
        hedge(side * 0.88, 0.62, 0.64, 0.07, 0.1), hedge(side * 1.17, 0.92, 0.07, 0.54, 0.1),
        { lathe: [[0.24, 0], [0.24, 0.1], [0.2, 0.1]], sides: 12, color: MARBLE, p: [side * 0.82, 0.09, 0.92] },
        { lathe: [[0.19, 0], [0.19, 0.02]], sides: 12, color: WATER, p: [side * 0.82, 0.18, 0.92] },
        { lathe: [[0.05, 0], [0.035, 0.18], [0.1, 0.24], [0.1, 0.26]], sides: 8, color: MARBLE, p: [side * 0.82, 0.12, 0.92] },
        { lathe: [[0.02, 0], [0.045, 0.06], [0, 0.14]], sides: 6, color: '#bfe3f0', p: [side * 0.82, 0.36, 0.92] },
      ]),
    ],
  },
  {
    // Discovery: the garden theatre. A curving colonnade holds a gilded stage; hedges are its wings, fountains play before it and a music pavilion closes each end.
    id: 'building:culture_center@4',
    parts: [
      box(2.6, 0.08, 2.6, '#c3ab88', 0, 0, 0), box(2.44, 0.014, 1.5, LAWN, 0, 0.08, 0.46), box(1.06, 0.02, 1.62, GRAVEL, 0, 0.08, 0.4),
      // The scene house behind the stage.
      ...house(0, -1.0, 1.1, 1.0, 0.46, 0.08, { floors: 2, windows: 0 }), ...mansard(0, -1.0, 1.1, 0.46, 0.34, 1.08), ...stack(0.38, -1.06, 1.3, 0.36),
      // The colonnade: a low wall, columns, and a roof that follows them round.
      ...ring(0, -0.02, 1.12, 14, -102, 102, (x, z, w, ry, i): Part[] => (Math.abs(i - 6.5) < 2.5 ? [] : [box(w + 0.03, 0.62, 0.06, STUCCO, x, 0.08, z, { ry }), box(w + 0.05, 0.05, 0.1, CHALK, x, 0.68, z, { ry })])),
      ...ring(0, -0.02, 0.98, 14, -102, 102, (x, z, w, ry, i): Part[] => (Math.abs(i - 6.5) < 2.5 ? [] : [box(w + 0.05, 0.07, 0.34, CHALK, x, 0.72, z, { ry }), { ...box(w + 0.09, 0.1, 0.42, '#ffffff', x, 0.79, z, { ry, rx: 7 }), team: true }])),
      ...ring(0, -0.02, 0.85, 14, -102, 102, (x, z, _w, _ry, i): Part[] => (Math.abs(i - 6.5) < 2.5 ? [] : column(x, z, 0.62, 0.1, CHALK, 0.04))),
      // The stage under its gilded arch.
      box(1.02, 0.22, 0.6, PLANK, 0, 0.08, -0.52), box(1.08, 0.05, 0.05, CHALK, 0, 0.27, -0.21), box(1.0, 0.18, 0.03, OAK_DARK, 0, 0.09, -0.215),
      box(0.94, 0.72, 0.03, '#7fb2c9', 0, 0.3, -0.765), box(0.94, 0.2, 0.035, '#7c9a55', 0, 0.3, -0.762), ...[-0.26, 0.22].map((x) => turned([[0.12, 0], [0.16, 0.1], [0, 0.34]], LEAF, x, 0.42, -0.74, { sides: 6 })),
      ...pair((s) => [
        ...[0, 1, 2].map((i) => box(0.075, 0.68, 0.05 + i * 0.02, i % 2 ? '#8f2a24' : CURTAIN, s * (0.47 - i * 0.07), 0.3, -0.3 - i * 0.02)),
        ...column(s * 0.56, -0.24, 0.78, 0.1, '#f3e2b0', 0.06), box(0.16, 0.1, 0.16, GOLD, s * 0.56, 0.88, -0.24),
      ]),
      box(1.32, 0.12, 0.16, CHALK, 0, 0.98, -0.25), box(0.96, 0.12, 0.05, CURTAIN, 0, 0.88, -0.23), box(0.98, 0.025, 0.06, GOLD, 0, 0.865, -0.225), box(1.36, 0.035, 0.2, GOLD, 0, 1.09, -0.25),
      // Its curved head, with the two masks: one laughs, one weeps.
      ...halfDisc(0, 1.1, -0.29, 0.42, 0.08, CHALK), ...halfDisc(0, 1.1, -0.37, 0.47, 0.1, '#ffffff', { team: true }), ...halfDisc(0, 1.1, -0.22, 0.34, 0.01, '#9fc4d6'),
      ...pair((s) => [
        turned([[0.05, 0], [0.105, 0.05], [0.105, 0.13], [0.09, 0.19]], s < 0 ? GOLD : '#f4f0e2', s * 0.14, 1.13, -0.2, { sides: 10 }),
        ...[-0.035, 0.035].map((dx) => box(0.032, 0.022, 0.02, DARK, s * 0.14 + dx, 1.265, -0.1)), box(0.09, 0.022, 0.02, DARK, s * 0.14, 1.185, -0.102), ...pair((e) => [box(0.022, 0.036, 0.02, DARK, s * 0.14 + e * 0.045, s < 0 ? 1.19 : 1.165, -0.104)]),
      ]),
      // A music pavilion at each end.
      ...pair((s) => [
        turned([[0.3, 0], [0.3, 0.1]], CHALK_DARK, s * 0.96, 0.08, 0.4, { sides: 10 }), ...[0, 60, 120, 180, 240, 300].flatMap((deg) => column(s * 0.96 + Math.sin((deg * Math.PI) / 180) * 0.23, 0.4 + Math.cos((deg * Math.PI) / 180) * 0.23, 0.46, 0.18, CHALK, 0.03)),
        turned([[0.31, 0], [0.31, 0.06]], CHALK, s * 0.96, 0.64, 0.4, { sides: 10 }), turned([[0.32, 0], [0.3, 0.1], [0.2, 0.23], [0.06, 0.29], [0, 0.3]], '#ffffff', s * 0.96, 0.7, 0.4, { sides: 10, team: true }), turned([[0, 0], [0.04, 0.035], [0.01, 0.1], [0, 0.16]], GOLD, s * 0.96, 0.99, 0.4, { sides: 6 }),
        turned([[0.07, 0], [0.04, 0.1], [0.075, 0.2]], '#b06a34', s * 0.96, 0.18, 0.42, { sides: 8 }),
        // Clipped wings, a fountain, cones.
        hedge(s * 0.62, -0.02, 0.08, 0.36, 0.09), hedge(s * 0.72, 0.16, 0.08, 0.36, 0.09), hedge(s * 0.9, 1.18, 0.62, 0.08, 0.09), hedge(s * 1.18, 0.98, 0.08, 0.32, 0.09), cone(s * 0.62, 1.16, 0.09, 0.36),
        turned([[0.2, 0], [0.2, 0.09], [0.17, 0.09]], CHALK, s * 0.88, 0.09, 0.92, { sides: 12 }), turned([[0.165, 0], [0.165, 0.015]], WATER, s * 0.88, 0.165, 0.92, { sides: 12 }), turned([[0.03, 0], [0.012, 0.2], [0.05, 0.27], [0, 0.32]], '#d5eef6', s * 0.88, 0.16, 0.92, { sides: 6 }),
        ...lamp(s * 0.56, 0.62, 0.09),
      ]),
      // Benches in a half circle.
      ...ring(0, 0.28, 0.46, 5, 100, 260, (x, z, w, ry) => [box(w - 0.05, 0.07, 0.09, ROSE, x, 0.1, z, { ry })]), ...ring(0, 0.28, 0.68, 6, 112, 248, (x, z, w, ry) => [box(w - 0.05, 0.07, 0.09, CHALK_DARK, x, 0.1, z, { ry })]),
    ],
  },
];
