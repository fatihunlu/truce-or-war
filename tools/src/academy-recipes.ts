/**
 * The Academy (content id university), one look per age: a small campus that
 * keeps to its 3-tile footprint, at the same wall height as its neighbours.
 * The tallest part stands at the back, the court opens toward the camera (+z).
 */
import { chimney, type Part, type Recipe } from './asset-recipes.js';
import { PLASTER, MARBLE, MARBLE_DARK, GREY, GREY_DARK, BRICK, TRIM, TIMBER, GLASS, GLOW, GREEN, HEDGE, WATER, column, block, door, roofFacing, lectern, hedge, portico } from './civic-parts.js';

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
];
