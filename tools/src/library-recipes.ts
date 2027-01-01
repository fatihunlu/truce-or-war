/**
 * The Library, one look per age: where a nation keeps what it has written.
 * Shelves and tall lit windows tell it apart from the Academy next door.
 */
import { chimney, type Part, type Recipe } from './asset-recipes.js';
import { BRICK, GLASS, GLOW, GREEN, GREY, GREY_DARK, MARBLE, MARBLE_DARK, PLASTER, TIMBER, TRIM, archWindow, block, column, hedge, lectern, pointedWindow, ring, roofFacing } from './civic-parts.js';
import { CHALK, CHALK_DARK, GRAVEL, LAWN, LEADEN, OAK_DARK, STUCCO, balustrade, globe, group, house, lamp, stack, topiary } from './discovery-parts.js';
import { box, pair, turned } from './hero-hall-recipes.js';

const PAPER = '#f4e9cc';
const CLAY = '#b5714a';
const GOLD = '#d8a443';
const SPINES = ['#8a3a2c', '#3d6a8a', '#c8963e', '#4f7a3e', '#6a4a7a', '#b98a6a'] as const;

/** Pigeonholes full of scrolls, their round ends toward the camera. */
function scrollShelf(x: number, y: number, z: number, w: number, rows: number): Part[] {
  const out: Part[] = [{ box: [w, rows * 0.16 + 0.04, 0.1], color: '#4a3524', p: [x, y, z] }];
  const n = Math.round(w / 0.15);
  for (let r = 0; r < rows; r++) {
    out.push({ box: [w + 0.04, 0.03, 0.14], color: TIMBER, p: [x, y + r * 0.16, z + 0.01] });
    for (let i = 0; i < n; i++) {
      // A gap here and there: some are being read.
      if ((i * 7 + r * 5) % 9 === 0) continue;
      out.push({ lathe: [[0.05, 0], [0.05, 0.08]], sides: 6, color: (i + r) % 3 === 0 ? '#d9c39a' : PAPER, p: [x + ((i + 0.5) / n - 0.5) * (w - 0.06), y + r * 0.16 + 0.085, z + 0.03], rx: 90 });
    }
  }
  out.push({ box: [w + 0.04, 0.03, 0.14], color: TIMBER, p: [x, y + rows * 0.16, z + 0.01] });
  return out;
}

/** A row of bound books standing on a shelf or a barrow. */
function books(x: number, y: number, z: number, n: number, ry = 0, from = 0): Part[] {
  const a = (ry * Math.PI) / 180;
  return Array.from({ length: n }, (_, i): Part => {
    const t = (i - (n - 1) / 2) * 0.07;
    return { box: [0.055, 0.15 + ((i * 5) % 3) * 0.02, 0.12], color: SPINES[(i + from) % SPINES.length]!, p: [x + Math.cos(a) * t, y, z - Math.sin(a) * t], ry };
  });
}

/** A clay jar with scrolls standing in it. */
function jar(x: number, z: number, base: number, s = 1): Part[] {
  return [
    { lathe: [[0.07, 0], [0.13, 0.1], [0.13, 0.18], [0.08, 0.26], [0.1, 0.29]], sides: 8, color: CLAY, p: [x, base, z], s },
    ...([[-0.03, 0.02, 8], [0.035, -0.01, -10], [0, 0.04, 2]] as const).map(([dx, dz, tip]): Part => ({ box: [0.035, 0.2, 0.035], color: PAPER, p: [x + dx * s, base + 0.22 * s, z + dz * s], rx: tip, ry: tip * 4, s })),
  ];
}

export const LIBRARIES: readonly Recipe[] = [
  {
    // Ancient: the scroll house. An open-fronted hall of pigeonholes, a round clay store for the tablets, sheets drying in the yard.
    id: 'building:library',
    parts: [
      { box: [2.6, 0.06, 2.6], color: '#b09a72' },
      { box: [1.2, 0.02, 1.0], color: '#c6b288', p: [0.25, 0.06, 0.55] },
      // The hall on its plinth.
      { box: [1.78, 0.16, 0.95], color: '#9a8763', p: [0.32, 0.06, -0.68] },
      { box: [0.7, 0.08, 0.22], color: '#9a8763', p: [0.32, 0.06, -0.12] },
      { box: [1.66, 0.76, 0.74], color: PLASTER, p: [0.32, 0.22, -0.74] },
      // Shelves stand under the eaves on either side of the door, where they can be read by daylight.
      ...scrollShelf(-0.17, 0.24, -0.33, 0.54, 4), ...scrollShelf(0.81, 0.24, -0.33, 0.54, 4),
      { box: [0.3, 0.6, 0.05], color: '#3a2b1e', p: [0.32, 0.22, -0.36] },
      ...[-0.83, -0.18, 0.18, 0.83].map((x): Part => ({ box: [0.07, 0.74, 0.07], color: TIMBER, p: [0.32 + x, 0.22, -0.27] })),
      { box: [1.8, 0.06, 0.09], color: TIMBER, p: [0.32, 0.93, -0.27] },
      { gable: [1.94, 0.46, 0.98], color: '#ffffff', team: true, p: [0.32, 0.98, -0.71] },
      { box: [2.0, 0.05, 0.07], color: TIMBER, p: [0.32, 1.42, -0.71] },
      // The tablet store, with a hearth that keeps it dry.
      { lathe: [[0.4, 0], [0.4, 0.06], [0.36, 0.08], [0.34, 0.8], [0.38, 0.86]], sides: 10, color: PLASTER, p: [-0.88, 0.06, -0.72] },
      { lathe: [[0.47, 0], [0.3, 0.24], [0, 0.52]], sides: 10, color: '#ffffff', team: true, p: [-0.88, 0.9, -0.72] },
      ...archWindow(-0.88, 0.12, -0.34, 0.2, 0.46, '#3a2b1e', TIMBER),
      ...chimney(-1.02, -0.98, 0.5, 1.5, 0.95),
      // Fresh sheets on a drying line.
      ...[-1.12, -0.48].map((x): Part => ({ box: [0.05, 0.62, 0.05], color: TIMBER, p: [x, 0.06, 0.5] })),
      { box: [0.74, 0.035, 0.035], color: TIMBER, p: [-0.8, 0.62, 0.5] },
      ...[-0.98, -0.8, -0.62].map((x, i): Part => ({ box: [0.14, 0.34 - i * 0.03, 0.02], color: i === 1 ? '#e3cf9f' : PAPER, p: [x, 0.28 + i * 0.03, 0.5] })),
      // The scribe's table and the jars.
      { box: [0.62, 0.05, 0.36], color: TIMBER, p: [0.25, 0.24, 0.6] },
      ...([[-0.02, 0.48], [0.52, 0.48], [-0.02, 0.72], [0.52, 0.72]] as const).map(([x, z]): Part => ({ box: [0.05, 0.18, 0.05], color: TIMBER, p: [x, 0.06, z] })),
      { box: [0.34, 0.015, 0.2], color: PAPER, p: [0.2, 0.29, 0.6], ry: 8 },
      { lathe: [[0.03, 0], [0.035, 0.07]], sides: 6, color: '#2f2a26', p: [0.46, 0.29, 0.54] },
      { box: [0.5, 0.1, 0.14], color: TIMBER, p: [0.25, 0.06, 0.95] },
      ...jar(1.02, 0.0, 0.06, 1.15), ...jar(1.06, 0.36, 0.06), ...jar(0.82, 0.2, 0.06, 0.85),
      { glb: 'town:rock-small', p: [-1.0, 0.04, 1.02], s: 0.16 },
    ],
  },
  {
    // Classical: a round marble hall. A ring of columns, a lit drum and a dome, like no other roof in the city.
    id: 'building:library@1',
    parts: [
      { box: [2.6, 0.08, 2.6], color: MARBLE_DARK },
      ...([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([x, z]): Part => ({ box: [0.62, 0.02, 0.62], color: GREEN, p: [x * 0.92, 0.08, z * 0.92] })),
      { lathe: [[1.16, 0], [1.16, 0.06], [1.08, 0.06], [1.08, 0.12], [1.0, 0.12], [1.0, 0.18]], sides: 20, color: MARBLE, p: [0, 0.08, -0.1] },
      // The hall inside the ring, with shelves beside its door.
      { lathe: [[0.64, 0], [0.64, 0.74]], sides: 16, color: PLASTER, p: [0, 0.26, -0.1] },
      ...archWindow(0, 0.26, 0.535, 0.28, 0.58, TIMBER, MARBLE_DARK),
      ...[-1, 1].flatMap((side): Part[] => [0, 1, 2].map((r): Part => ({ box: [0.3, 0.1, 0.05], color: r % 2 ? PAPER : '#d9c39a', p: [side * 0.38, 0.36 + r * 0.16, 0.42], ry: side * 38 }))),
      ...ring(0, -0.1, 0.88, 12, 0, 360, (x, z) => column(x, z, 0.7, 0.26, MARBLE, 0.05)),
      { lathe: [[0.97, 0], [0.97, 0.1], [1.02, 0.12], [1.02, 0.15]], sides: 20, color: MARBLE, p: [0, 0.96, -0.1] },
      { lathe: [[1.03, 0], [0.58, 0.2]], sides: 20, color: '#ffffff', team: true, p: [0, 1.11, -0.1] },
      // The drum with its windows, and the dome.
      { lathe: [[0.56, 0], [0.56, 0.32], [0.61, 0.34], [0.61, 0.38]], sides: 16, color: MARBLE, p: [0, 1.22, -0.1] },
      ...ring(0, -0.1, 0.555, 8, 22.5, 382.5, (x, z, _w, ry) => [{ box: [0.15, 0.2, 0.04], color: GLOW, p: [x, 1.31, z], ry }]),
      { lathe: [[0.59, 0], [0.57, 0.12], [0.49, 0.27], [0.35, 0.39], [0.17, 0.46], [0, 0.48]], sides: 16, color: '#ffffff', team: true, p: [0, 1.6, -0.1] },
      { lathe: [[0.08, 0], [0.05, 0.05], [0.08, 0.1], [0.03, 0.17], [0, 0.26]], sides: 8, color: GOLD, p: [0, 2.06, -0.1] },
      // Steps, and a lamp on either side that burns through the night.
      { box: [0.7, 0.12, 0.3], color: MARBLE, p: [0, 0.08, 1.0] },
      { box: [0.82, 0.06, 0.46], color: MARBLE, p: [0, 0.08, 1.04] },
      ...[-1, 1].flatMap((side): Part[] => [
        { lathe: [[0.12, 0], [0.12, 0.05], [0.05, 0.08], [0.05, 0.34], [0.13, 0.42], [0.13, 0.46]], sides: 8, color: MARBLE, p: [side * 0.56, 0.08, 1.06] },
        { lathe: [[0.08, 0], [0.06, 0.08], [0, 0.2]], sides: 6, color: '#f2a640', p: [side * 0.56, 0.53, 1.06], ...(side === 1 ? { smoke: true } : {}) },
        ...lectern(side * 0.98, 0.95, 0.1, MARBLE_DARK),
        hedge(side * 0.98, 1.17, 0.5, 0.08, 0.1),
        { lathe: [[0.1, 0], [0.15, 0.14], [0.1, 0.36], [0, 0.52]], sides: 7, color: '#4f7a3e', p: [side * 1.04, 0.1, -1.04] },
      ]),
    ],
  },
  {
    // Medieval: the writing hall. A steep nave with one great stained window, lower aisles, buttresses and a stair turret.
    id: 'building:library@2',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#a39c8f' },
      // The nave, its gable toward the camera.
      { box: [1.02, 0.94, 1.62], color: GREY, p: [0, 0.08, -0.38] },
      { box: [1.08, 0.07, 1.68], color: GREY_DARK, p: [0, 0.08, -0.38] },
      ...roofFacing(0, -0.38, 1.2, 0.74, 1.74, 1.0, GREY),
      { lathe: [[0.05, 0], [0.03, 0.05], [0.06, 0.11], [0.02, 0.17], [0, 0.24]], sides: 8, color: GOLD, p: [0, 1.7, 0.46] },
      // The great window: three lights of coloured glass.
      ...pointedWindow(0, 0.6, 0.51, 0.6, 0.84, '#2f3b46'),
      ...([[-0.2, 0.5, '#3f7fb0'], [0, 0.68, '#e0b04a'], [0.2, 0.5, '#b8453a']] as const).flatMap(([x, h, color]): Part[] => [
        { box: [0.15, h * 0.48, 0.03], color, p: [x, 0.63, 0.53] },
        { box: [0.15, h * 0.4, 0.03], color: x === 0 ? '#c8644a' : '#e7c66a', p: [x, 0.645 + h * 0.5, 0.53] },
      ]),
      ...pointedWindow(0, 0.08, 0.46, 0.28, 0.42, TIMBER),
      { box: [0.44, 0.05, 0.16], color: TRIM, p: [0, 0.08, 0.55] },
      // The aisles with their lean-to roofs and lit windows.
      ...[-1, 1].flatMap((side): Part[] => [
        { box: [0.46, 0.56, 1.42], color: GREY, p: [side * 0.72, 0.08, -0.42] },
        { box: [0.6, 0.05, 1.5], color: '#ffffff', team: true, p: [side * 0.74, 0.7, -0.42] },
        { box: [0.3, 0.06, 1.5], color: '#e4e4e4', team: true, p: [side * 0.62, 0.74, -0.42] },
        ...pointedWindow(side * 0.74, 0.22, 0.295, 0.2, 0.34, GLOW),
        ...[-0.95, -0.42, 0.12].map((z): Part => ({ box: [0.14, 0.5, 0.12], color: GREY_DARK, p: [side * 1.0, 0.08, z] })),
        { box: [0.12, 1.06, 0.14], color: GREY_DARK, p: [side * 0.52, 0.08, 0.44] },
        { lathe: [[0.09, 0], [0, 0.22]], sides: 4, color: GREY_DARK, p: [side * 0.52, 1.14, 0.44] },
      ]),
      // The stair turret at the back corner.
      { lathe: [[0.27, 0], [0.27, 1.36], [0.32, 1.42], [0.32, 1.5]], sides: 8, color: GREY, p: [0.82, 0.08, -0.96] },
      { lathe: [[0.37, 0], [0, 0.62]], sides: 8, color: '#ffffff', team: true, p: [0.82, 1.56, -0.96] },
      { box: [0.08, 0.2, 0.03], color: GLOW, p: [0.82, 1.2, -0.71] },
      ...chimney(-0.78, -0.95, 0.56, 1.5, 0.7),
      // The court: a bookseller's stall, a green with a tree, a reading desk.
      { box: [0.82, 0.02, 0.62], color: GREEN, p: [0.82, 0.08, 0.88] },
      { glb: 'town:tree', p: [0.94, 0.06, 0.84], s: 0.36 },
      ...lectern(0.5, 1.02, 0.1, GREY_DARK),
      { box: [0.72, 0.3, 0.3], color: TIMBER, p: [-0.76, 0.08, 0.9] },
      { box: [0.78, 0.04, 0.36], color: '#9a7450', p: [-0.76, 0.38, 0.9] },
      ...books(-0.9, 0.42, 0.88, 5), ...books(-0.58, 0.42, 0.9, 3, 0, 3),
      ...[-1.12, -0.4].map((x): Part => ({ box: [0.05, 0.86, 0.05], color: TIMBER, p: [x, 0.08, 0.72] })),
      { box: [0.86, 0.04, 0.52], color: '#ffffff', team: true, p: [-0.76, 0.9, 0.86], rx: 14 },
    ],
  },
  {
    // Gunpowder: the great library. Two brick pavilions either side of a reading room lit through a glass roof, and a globe in the forecourt.
    id: 'building:library@3',
    parts: [
      { box: [2.6, 0.08, 2.6], color: '#b5a88f' },
      // The reading room: tall round-headed windows, a roof of glass along its ridge.
      { box: [1.3, 1.0, 0.95], color: TRIM, p: [0, 0.08, -0.66] },
      { box: [1.36, 0.07, 1.0], color: '#d2c3a4', p: [0, 1.04, -0.66] },
      ...[-0.45, -0.15, 0.15, 0.45].flatMap((x) => archWindow(x, 0.5, -0.185, 0.19, 0.46, GLOW, '#d2c3a4')),
      { gable: [1.42, 0.5, 1.1], color: '#ffffff', team: true, p: [0, 1.11, -0.66] },
      { box: [1.06, 0.24, 0.34], color: '#d2c3a4', p: [0, 1.4, -0.66] },
      { box: [1.0, 0.17, 0.36], color: GLOW, p: [0, 1.44, -0.66] },
      ...[-0.34, 0, 0.34].map((x): Part => ({ box: [0.04, 0.2, 0.38], color: '#d2c3a4', p: [x, 1.43, -0.66] })),
      { gable: [1.12, 0.17, 0.44], color: '#8fb3c4', p: [0, 1.64, -0.66] },
      // The door under its porch.
      ...[-0.24, 0.24].flatMap((x) => column(x, 0.02, 0.36, 0.14, TRIM, 0.045)),
      { box: [0.7, 0.06, 0.36], color: '#d2c3a4', p: [0, 0.08, -0.02] },
      { box: [0.68, 0.07, 0.28], color: TRIM, p: [0, 0.5, -0.04] },
      ...archWindow(0, 0.14, -0.185, 0.22, 0.34, TIMBER, '#d2c3a4'),
      // The pavilions, standing forward.
      ...[-1, 1].flatMap((side): Part[] => [
        ...block(side * 0.9, -0.46, 0.62, 0.94, 1.36, 0.08, BRICK, 0),
        ...[-0.14, 0.14].flatMap((dx) => archWindow(side * 0.9 + dx, 0.2, 0.225, 0.14, 0.32, GLASS)),
        ...[-0.14, 0.14].flatMap((dx) => archWindow(side * 0.9 + dx, 0.6, 0.225, 0.14, 0.3, side === 1 && dx < 0 ? GLOW : GLASS)),
        { box: [0.68, 0.05, 0.04], color: TRIM, p: [side * 0.9, 0.54, 0.23] },
        ...roofFacing(side * 0.9, -0.46, 0.74, 0.42, 1.46, 1.02, BRICK),
        { lathe: [[0.07, 0], [0.07, 0.04]], sides: 10, color: TRIM, p: [side * 0.9, 1.15, 0.245], rx: 90 },
        // A clipped tree in a stone tub before each.
        { lathe: [[0.1, 0], [0.14, 0.14], [0.14, 0.17]], sides: 8, color: TRIM, p: [side * 0.9, 0.08, 0.5] },
        { box: [0.04, 0.16, 0.04], color: TIMBER, p: [side * 0.9, 0.24, 0.5] },
        { lathe: [[0, 0], [0.11, 0.05], [0.14, 0.13], [0.1, 0.22], [0, 0.26]], sides: 8, color: '#4f7a3e', p: [side * 0.9, 0.36, 0.5] },
        // Clipped beds along the forecourt.
        { box: [0.78, 0.02, 0.5], color: GREEN, p: [side * 0.84, 0.08, 0.96] },
        hedge(side * 0.84, 0.76, 0.78, 0.08, 0.1), hedge(side * 0.84, 1.17, 0.78, 0.08, 0.1),
        hedge(side * 1.19, 0.96, 0.08, 0.34, 0.1),
      ]),
      ...chimney(-1.02, -0.95, 0.58, 1.78, 1.0),
      { box: [0.42, 0.03, 1.0], color: '#d8ccb2', p: [0, 0.08, 0.72] },
      // The globe in its brass meridian.
      { lathe: [[0.17, 0], [0.17, 0.05], [0.06, 0.09], [0.06, 0.2], [0.11, 0.24]], sides: 8, color: TRIM, p: [0, 0.1, 0.78] },
      { lathe: [[0, 0], [0.13, 0.05], [0.19, 0.13], [0.2, 0.2], [0.19, 0.27], [0.13, 0.35], [0, 0.4]], sides: 10, color: '#4f8fb4', p: [0, 0.35, 0.78] },
      ...([[0.1, 0.56, 0.17, 20], [-0.1, 0.62, 0.13, -30], [0.02, 0.45, 0.185, 4]] as const).map(([x, y, z, ry]): Part => ({ box: [0.13, 0.09, 0.04], color: '#8aa860', p: [x, y, 0.78 + z], ry })),
      { lathe: [[0.24, 0], [0.24, 0.03], [0.21, 0.03]], sides: 14, color: GOLD, p: [0, 0.54, 0.78], rx: 22 },
      // A barrow of new books on its way in.
      { box: [0.3, 0.06, 0.2], color: TIMBER, p: [0.42, 0.2, 0.5], ry: 20 },
      ...books(0.42, 0.26, 0.5, 4, 20, 1),
      ...[-0.1, 0.1].map((dz): Part => ({ lathe: [[0.07, 0], [0.07, 0.03]], sides: 8, color: '#4a3524', p: [0.42, 0.16, 0.5 + dz], rx: 90 })),
    ],
  },
  {
    // Discovery: the long library. One barrel vault with a great fan window at its end, galleries under balustrades either side, and globes of the earth and the heavens at the door.
    id: 'building:library@4',
    parts: [
      box(2.6, 0.08, 2.6, '#c3ab88', 0, 0, 0), box(0.72, 0.014, 1.2, GRAVEL, 0, 0.08, 0.68),
      // The hall and its vault, ribbed in white.
      box(1.24, 0.78, 1.72, STUCCO, 0, 0.08, -0.42), box(1.32, 0.06, 1.8, CHALK, 0, 0.83, -0.42),
      turned([[0.63, 0], [0.63, 1.7]], '#ffffff', 0, 0.88, -1.27, { rx: 90, sides: 20, team: true }),
      ...[-1.29, -0.88, -0.44, 0.0].map((z) => turned([[0.66, 0], [0.66, 0.07], [0.6, 0.07], [0.6, 0]], CHALK, 0, 0.88, z, { rx: 90, sides: 20, open: true })),
      // The end wall: an arch of white stone, the fan window lit, the shelves showing through it.
      turned([[0.7, 0], [0.7, 0.09]], CHALK, 0, 0.88, 0.41, { rx: 90, sides: 20 }), turned([[0.54, 0], [0.54, 0.1]], GLOW, 0, 0.88, 0.41, { rx: 90, sides: 20 }),
      ...[-54, -18, 18, 54].map((rz) => box(0.028, 0.54, 0.03, CHALK, 0, 0.88, 0.5, { rz })), turned([[0.3, 0], [0.3, 0.115], [0.27, 0.115], [0.27, 0]], CHALK, 0, 0.88, 0.41, { rx: 90, sides: 16, open: true }),
      turned([[0.13, 0], [0.13, 0.12]], CHALK, 0, 0.88, 0.41, { rx: 90, sides: 12 }),
      box(1.3, 0.8, 0.1, STUCCO, 0, 0.08, 0.43), box(1.44, 0.07, 0.16, CHALK, 0, 0.83, 0.45), ...pair((s) => [box(0.11, 0.76, 0.05, CHALK, s * 0.58, 0.09, 0.49), box(0.09, 0.76, 0.05, CHALK, s * 0.27, 0.09, 0.49)]),
      ...archWindow(0, 0.1, 0.485, 0.3, 0.54, OAK_DARK, CHALK), box(0.6, 0.05, 0.24, CHALK_DARK, 0, 0.08, 0.58),
      // Shelves of books behind the windows beside the door.
      ...pair((s) => [box(0.22, 0.56, 0.035, CHALK, s * 0.425, 0.16, 0.482), box(0.17, 0.5, 0.045, '#4a3524', s * 0.425, 0.19, 0.482), ...[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((i) => box(0.034, 0.085 - ((i + r) % 3) * 0.012, 0.03, SPINES[(i * 2 + r + (s > 0 ? 3 : 0)) % SPINES.length]!, s * 0.425 + (i - 1.5) * 0.041, 0.2 + r * 0.122, 0.497)))]),
      // The galleries either side.
      ...pair((s) => [
        ...house(s * 0.95, -0.42, 0.62, 0.62, 1.5, 0.08, { floors: 1, windows: 2, lit: [s > 0 ? 0 : 1] }), box(0.6, 0.02, 1.48, LEADEN, s * 0.95, 0.705, -0.42), ...balustrade(s * 0.95, 0.33, 0.58, 0.71), ...balustrade(s * 1.24, -0.42, 1.46, 0.71, 90),
        turned([[0.05, 0], [0.08, 0.1], [0.05, 0.16], [0.07, 0.19]], CHALK, s * 0.95, 0.73, -0.42, { sides: 8 }),
      ]),
      ...stack(-0.95, -0.98, 0.7, 0.66),
      // The two globes, clipped trees, lamps, and a barrow of books on its way in.
      ...globe(-0.62, 0.92, 0.08, 0.2), ...globe(0.62, 0.92, 0.08, 0.2, false),
      ...pair((s) => [box(0.42, 0.02, 0.8, LAWN, s * 1.06, 0.08, 0.84), ...topiary(s * 1.06, 0.62, 0.09, 0.9), ...topiary(s * 1.06, 1.06, 0.09, 0.9), ...lamp(s * 0.3, 1.18, 0.08)]),
      ...group([box(0.3, 0.05, 0.2, TIMBER, 0, 0.13, 0), ...books(0, 0.18, 0, 4), ...pair((s) => [turned([[0.06, 0], [0.06, 0.025]], OAK_DARK, 0, 0.08, s * 0.1, { rx: 90, sides: 8 })])], 0.2, 0.08, 0.86, 30),
    ],
  },
];
