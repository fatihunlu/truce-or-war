/**
 * The Academy (content id university), one look per age: a small campus that
 * keeps to its 3-tile footprint, at the same wall height as its neighbours.
 * The tallest part stands at the back, the court opens toward the camera (+z).
 */
import { chimney, type Part, type Recipe } from './asset-recipes.js';
import { CHALK, GRAVEL, LAWN, LEAF, OAK_DARK, STUCCO, cupola, group, house, lamp, mansard, stack } from './discovery-parts.js';
import { GOLD, box, gable, pair, taper, turned } from './hero-hall-recipes.js';
import { PLASTER, MARBLE, MARBLE_DARK, GREY, GREY_DARK, BRICK, TRIM, TIMBER, GLASS, GLOW, GREEN, HEDGE, WATER, archWindow, column, block, door, roofFacing, lectern, hedge, portico } from './civic-parts.js';

/** A long telescope slung from its mast, the way the age's astronomers used them. */
const longGlass = (x: number, z: number, base: number): Part[] => [
  turned([[0.34, 0], [0.34, 0.06], [0.28, 0.06], [0.28, 0.12]], CHALK, x, base, z, { sides: 10 }),
  turned([[0.045, 0], [0.028, 1.42]], OAK_DARK, x, base + 0.12, z, { sides: 6 }), turned([[0, 0], [0.045, 0.04], [0, 0.09]], GOLD, x, base + 1.52, z, { sides: 6 }),
  // The tube, its brass mouths and the ropes that hold it level.
  ...group([
    turned([[0.055, 0], [0.055, 0.34], [0.045, 0.34], [0.045, 0.98], [0.06, 0.98], [0.06, 1.12]], '#a9713c', 0, 0, 0, { sides: 8, rz: 52 }),
    turned([[0.066, 0], [0.066, 0.05]], GOLD, 0, 0, 0, { sides: 8, rz: 52 }), turned([[0.07, 0], [0.07, 0.05]], GOLD, -0.87, 0.68, 0, { sides: 8, rz: 52 }),
  ], x + 0.42, base + 0.72, z + 0.06, -28),
  box(0.012, 0.52, 0.012, '#d9cba8', x + 0.13, base + 0.98, z + 0.05, { rz: 28 }), box(0.012, 0.42, 0.012, '#d9cba8', x - 0.13, base + 1.15, z - 0.04, { rz: -32 }),
];

export const ACADEMIES: readonly Recipe[] = [
  {
    // Ancient: a school in the open. A timber stoa, log benches in a half circle under a tree, and the master's hut.
    id: 'building:university',
    parts: [
      { box: [2.6, 0.06, 2.6], color: '#b09a72' },
      { lathe: [[0.82, 0], [0.82, 0.02]], sides: 14, color: '#c6b288', p: [0.15, 0.06, 0.4] },
      // The stoa along the back.
      { box: [1.75, 0.08, 0.72], color: '#8f7a56', p: [0.35, 0.06, -0.82] },
      { box: [1.7, 0.72, 0.08], color: PLASTER, p: [0.35, 0.14, -1.1] },
      ...[-0.45, -0.05, 0.35, 0.75, 1.15].map((x): Part => ({ box: [0.07, 0.72, 0.07], color: TIMBER, p: [x, 0.14, -0.54] })),
      { box: [1.75, 0.06, 0.1], color: TIMBER, p: [0.35, 0.84, -0.54] },
      { gable: [1.95, 0.34, 0.95], color: '#ffffff', team: true, p: [0.35, 0.88, -0.82] },
      // Scrolls on the shelf of the back wall.
      ...[-0.2, 0.1, 0.4, 0.7].map((x): Part => ({ box: [0.2, 0.12, 0.08], color: '#f1e6c6', p: [x, 0.44, -1.03] })),
      // The master's hut with its hearth.
      ...block(-0.88, -0.72, 0.62, 0.6, 0.8, 0.06, PLASTER, 0, TIMBER),
      ...door(-0.88, -0.32, 0.06, TIMBER),
      ...roofFacing(-0.88, -0.72, 0.78, 0.36, 0.96, 0.66, PLASTER),
      ...chimney(-1.0, -0.95, 0.62, 1.24, 0.6),
      // Benches round the speaker.
      ...[-62, -22, 22, 62].map((deg): Part => {
        const a = (deg * Math.PI) / 180;
        return { box: [0.42, 0.12, 0.13], color: TIMBER, p: [0.15 + Math.sin(a) * 0.62, 0.08, 0.42 + Math.cos(a) * 0.62], ry: deg };
      }),
      ...lectern(0.15, 0.28, 0.08, TIMBER),
      { glb: 'town:tree-crooked', p: [-0.85, 0.04, 0.6], s: 0.5 },
      { glb: 'town:rock-small', p: [1.05, 0.04, 0.0], s: 0.16, ry: 40 },
    ],
  },
  {
    // Classical: a temple of learning with a pediment, colonnades down both sides and a pool between.
    id: 'building:university@1',
    parts: [
      { box: [2.6, 0.08, 2.6], color: MARBLE_DARK },
      { box: [1.2, 0.02, 1.5], color: GREEN, p: [0, 0.08, 0.45] },
      ...block(0, -0.8, 1.3, 0.86, 0.75, 0.08, MARBLE, 0, MARBLE_DARK),
      ...door(0, -0.42, 0.2, MARBLE_DARK),
      ...portico(0, -0.68, 1.4, 0.72, 1.0, 0.08, 4, MARBLE, MARBLE_DARK),
      ...chimney(-0.45, -0.95, 0.6, 1.62, 0.9, 180),
      // The colonnades.
      ...[-1, 1].flatMap((side): Part[] => [
        { box: [0.52, 0.07, 1.55], color: MARBLE, p: [side * 1.0, 0.08, 0.4] },
        { box: [0.07, 0.56, 1.5], color: PLASTER, p: [side * 1.2, 0.15, 0.4] },
        ...[-0.28, 0.16, 0.6, 1.04].flatMap((z) => column(side * 0.8, z, 0.54, 0.15, MARBLE, 0.04)),
        ...roofFacing(side * 1.0, 0.4, 0.62, 0.22, 1.66, 0.69, MARBLE),
      ]),
      // The pool and its hedges.
      { box: [0.46, 0.06, 0.8], color: MARBLE, p: [0, 0.08, 0.5] },
      { box: [0.36, 0.02, 0.7], color: WATER, p: [0, 0.125, 0.5] },
      hedge(-0.42, 0.5, 0.12, 0.8, 0.1), hedge(0.42, 0.5, 0.12, 0.8, 0.1),
      ...lectern(0, 1.08, 0.1, MARBLE_DARK),
    ],
  },
  {
    // Medieval: a cloister. A tall hall, a round stair tower, and arcades round a green with its tree.
    id: 'building:university@2',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#a39c8f' },
      { box: [1.35, 0.02, 1.2], color: GREEN, p: [0.1, 0.08, 0.42] },
      ...block(0.22, -0.8, 1.6, 0.84, 0.72, 0.08, GREY, 4, TRIM),
      ...[-0.58, 0.22, 1.02].map((x): Part => ({ box: [0.1, 0.62, 0.14], color: GREY_DARK, p: [x, 0.08, -0.42] })),
      { gable: [1.72, 0.66, 0.86], color: '#ffffff', team: true, p: [0.22, 0.92, -0.8] },
      ...chimney(0.62, -0.92, 0.62, 1.72, 1.0),
      // The stair tower.
      { lathe: [[0.34, 0], [0.34, 0.08], [0.3, 0.1], [0.3, 1.42], [0.36, 1.48], [0.36, 1.56]], sides: 8, color: GREY, p: [-0.88, 0.08, -0.78] },
      { lathe: [[0.42, 0], [0.0, 0.72]], sides: 8, color: '#ffffff', team: true, p: [-0.88, 1.62, -0.78] },
      ...[0.5, 1.02].map((y): Part => ({ box: [0.09, 0.2, 0.03], color: GLASS, p: [-0.88, y, -0.49] })),
      { box: [0.09, 0.2, 0.03], color: GLOW, p: [-0.88, 1.28, -0.49] },
      // The arcades: left and right wings with open arches toward the green.
      ...[-1, 1].flatMap((side): Part[] => [
        { box: [0.1, 0.5, 1.45], color: GREY, p: [side * 1.17, 0.08, 0.42] },
        ...[-0.22, 0.2, 0.62, 1.06].map((z): Part => ({ box: [0.09, 0.42, 0.09], color: TRIM, p: [side * 0.82, 0.08, z] })),
        { box: [0.11, 0.1, 1.45], color: GREY, p: [side * 0.82, 0.48, 0.42] },
        ...roofFacing(side * 1.0, 0.42, 0.56, 0.26, 1.55, 0.57, GREY),
      ]),
      { glb: 'town:tree', p: [0.22, 0.06, 0.28], s: 0.4 },
      { glb: 'town:stall-bench', p: [-0.35, 0.1, 0.5], s: 0.75 },
      ...lectern(-0.1, 0.98, 0.1, GREY_DARK),
    ],
  },
  {
    // Gunpowder: an observatory. A domed hall with its telescope out, two reading wings and a clipped garden.
    id: 'building:university@3',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#b5a88f' },
      ...[-1, 1].flatMap((side): Part[] => [
        ...block(side * 0.84, -0.72, 0.8, 0.82, 0.74, 0.08, BRICK, 3),
        { gable: [0.9, 0.36, 0.88], color: '#ffffff', team: true, p: [side * 0.84, 0.9, -0.72] },
      ]),
      ...chimney(1.0, -0.85, 0.6, 1.58, 0.9),
      // The middle: two storeys, a round drum and the dome.
      ...block(0, -0.68, 0.95, 1.12, 0.95, 0.08, TRIM, 0, '#d2c3a4'),
      ...[-0.3, 0.3].flatMap((x): Part[] => [{ box: [0.12, 0.26, 0.03], color: GLASS, p: [x, 0.78, -0.2] }]),
      { box: [0.16, 0.3, 0.03], color: GLOW, p: [0, 0.76, -0.2] },
      ...portico(0, -0.1, 0.72, 0.44, 0.34, 0.08, 4, TRIM, '#d2c3a4'),
      { lathe: [[0.46, 0], [0.46, 0.06], [0.41, 0.08], [0.41, 0.26], [0.45, 0.28], [0.45, 0.33]], sides: 14, color: '#d2c3a4', p: [0, 1.2, -0.68] },
      { lathe: [[0.42, 0], [0.41, 0.1], [0.36, 0.22], [0.26, 0.33], [0.13, 0.4], [0, 0.42]], sides: 14, color: '#ffffff', team: true, p: [0, 1.53, -0.68] },
      // The slit and the telescope looking out of it.
      { box: [0.13, 0.3, 0.16], color: '#2f2a26', p: [0.22, 1.56, -0.46], rx: -20, ry: 45 },
      { lathe: [[0.045, 0], [0.045, 0.3], [0.065, 0.3], [0.065, 0.46]], sides: 8, color: '#c8963e', p: [0.16, 1.62, -0.52], rx: 52, ry: 45 },
      // The garden.
      { box: [2.1, 0.02, 1.0], color: GREEN, p: [0, 0.08, 0.68] },
      { box: [0.34, 0.03, 1.1], color: '#d8ccb2', p: [0, 0.08, 0.68] },
      { box: [2.1, 0.03, 0.2], color: '#d8ccb2', p: [0, 0.08, 0.72] },
      ...[-1, 1].flatMap((side): Part[] => [0.38, 1.04].flatMap((z): Part[] => [
        hedge(side * 0.62, z + 0.15, 0.7, 0.08, 0.1), hedge(side * 0.62, z - 0.15, 0.7, 0.08, 0.1),
        { lathe: [[0.1, 0], [0.13, 0.1], [0.08, 0.24], [0, 0.3]], sides: 7, color: HEDGE, p: [side * 0.62, 0.1, z] },
      ])),
      // An armillary sphere where the paths cross.
      { lathe: [[0.13, 0], [0.13, 0.04], [0.04, 0.08], [0.04, 0.24], [0.08, 0.28]], sides: 8, color: TRIM, p: [0, 0.1, 0.72] },
      { lathe: [[0, 0], [0.07, 0.04], [0.09, 0.1], [0.07, 0.16], [0, 0.2]], sides: 8, color: '#c8963e', p: [0, 0.38, 0.72] },
      { lathe: [[0.17, 0], [0.17, 0.02], [0.14, 0.02]], sides: 12, color: '#c8963e', p: [0, 0.47, 0.72], rx: 28 },
    ],
  },
  {
    // Discovery: a college of natural philosophy. A long hall under an armillary sphere, a glasshouse of foreign plants, a sundial in the court and a telescope slung from its mast.
    id: 'building:university@4',
    parts: [
      box(2.6, 0.08, 2.6, '#c3ab88', 0, 0, 0), box(1.02, 0.014, 1.5, GRAVEL, 0.06, 0.08, 0.5),
      ...house(0, -0.86, 2.34, 0.82, 0.62, 0.08, { windows: 9, lit: [1, 7, 10, 15], skip: [4, 13] }),
      ...mansard(0, -0.86, 2.34, 0.62, 0.36, 0.9, 7, [2]),
      // The middle: an open gate, a tall lit window and the sphere on its lantern.
      box(0.56, 1.12, 0.74, STUCCO, 0, 0.08, -0.84), box(0.64, 0.06, 0.82, CHALK, 0, 1.18, -0.84), ...pair((s) => [box(0.07, 1.04, 0.05, CHALK, s * 0.25, 0.1, -0.47)]),
      ...archWindow(0, 0.1, -0.475, 0.26, 0.46, OAK_DARK, CHALK), ...archWindow(0, 0.68, -0.475, 0.2, 0.4, GLOW, CHALK),
      gable(0.6, 0.16, 0.66, CHALK, 0, 1.24, -0.76, { ry: 90 }), gable(0.62, 0.2, 0.76, '#ffffff', 0, 1.245, -0.8, { ry: 90, team: true }),
      ...cupola(0, -0.84, 0.17, 0.24, 1.42, false),
      ...[0, 60, 120].map((ry) => turned([[0.19, 0], [0.19, 0.022], [0.165, 0.022], [0.165, 0]], GOLD, 0, 2.17, -0.84, { rx: 90, ry, sides: 14, open: true })),
      turned([[0.19, 0], [0.19, 0.026], [0.16, 0.026], [0.16, 0]], GOLD, 0, 2.155, -0.84, { sides: 14, open: true }), turned([[0, 0], [0.05, 0.045], [0, 0.1]], '#4d92bb', 0, 2.12, -0.84, { sides: 8 }),
      box(0.014, 0.44, 0.014, GOLD, 0, 1.95, -0.84),
      ...stack(-0.92, -0.92, 1.12, 0.36), ...stack(0.92, -0.92, 1.12, 0.36),
      // The glasshouse: white ribs, pale glass, and what grows in it.
      box(0.62, 0.14, 1.36, CHALK, -0.9, 0.08, 0.3), box(0.54, 0.42, 1.28, '#8fb58f', -0.9, 0.22, 0.3),
      ...[-0.36, -0.12, 0.12, 0.36].flatMap((dz) => [-1, 1].map((s) => box(0.03, 0.44, 0.03, CHALK, -0.9 + s * 0.27, 0.2, 0.3 + dz * 1.7))),
      gable(1.36, 0.28, 0.66, '#b6d8de', -0.9, 0.63, 0.3, { ry: 90 }), ...[-0.62, -0.31, 0, 0.31, 0.62].map((dz) => gable(0.035, 0.3, 0.7, CHALK, -0.9, 0.63, 0.3 + dz, { ry: 90 })),
      box(0.05, 0.03, 1.4, CHALK, -0.9, 0.9, 0.3), ...archWindow(-0.9, 0.12, 0.985, 0.17, 0.36, '#4f7a5a', CHALK), ...pair((s) => [box(0.13, 0.3, 0.03, '#6f9f74', -0.9 + s * 0.19, 0.24, 0.945)]),
      ...pair((s) => [turned([[0.06, 0], [0.08, 0.1]], '#b5714a', -0.9 + s * 0.24, 0.08, 1.12, { sides: 7 }), turned([[0.02, 0], [0.13, 0.06], [0.05, 0.13], [0, 0.17]], LEAF, -0.9 + s * 0.24, 0.17, 1.12, { sides: 6 })]),
      // The great sundial, its hours and its gilt pointer.
      turned([[0.42, 0], [0.42, 0.05], [0.38, 0.05]], CHALK, 0.06, 0.09, 0.52, { sides: 20 }), turned([[0.38, 0], [0.38, 0.012]], '#e9dcc0', 0.06, 0.125, 0.52, { sides: 20 }),
      ...Array.from({ length: 9 }, (_, i) => { const a = ((i * 22.5 - 90) * Math.PI) / 180; return box(0.022, 0.012, 0.09, OAK_DARK, 0.06 + Math.sin(a) * 0.31, 0.136, 0.52 + Math.cos(a) * 0.31, { ry: i * 22.5 - 90 }); }),
      taper(0.02, 0.4, 0.02, 0.02, 0.3, GOLD, 0.06, 0.135, 0.44),
      // The telescope on its mast, over a lawn.
      box(0.62, 0.02, 1.44, LAWN, 0.94, 0.08, 0.5), ...longGlass(0.94, 0.12, 0.08),
      { box: [0.3, 0.12, 0.12], color: TIMBER, p: [0.94, 0.1, 0.92] },
      ...lamp(-0.42, 1.16, 0.08), ...lamp(0.54, 1.16, 0.08),
    ],
  },
];
