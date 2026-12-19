/**
 * The City Center's ground and the additions its city works raise on it
 * (decision 0073).
 *
 * The town (TOWNS in asset-recipes.ts, one look per age) stands at the back
 * of the 5-tile footprint. Before it and beside it lie the lots, where
 * packages/render/src/city-lots.ts draws a `work:<id>` model for every work
 * the city has, a `lot:site` for the one being built and a `lot:<n>` yard or
 * garden on the rest. Everything keeps inside the ring of the watch defences
 * and off the front-right corner, where the nation's flag stands.
 *
 * A work's model fits a lot of LOT tiles, is low enough not to hide the town
 * and faces the camera (+z). A look for its second and third level may be
 * added as `work:<id>@2` and `work:<id>@3`.
 */
import type { Part, Recipe } from './asset-recipes.js';

/** The town's scale on the larger footprint, and how far back it stands. */
const TOWN_SCALE = 1.15;
const TOWN_Z = -0.72;
/** Edge of a lot, in tiles. */
export const LOT = 0.86;

/** Ground and street colours per age look: trodden earth, pale stone, grey stone, warm cobble. */
const GROUND: readonly (readonly [string, string])[] = [['#9b8463', '#b39b76'], ['#b9ae9a', '#d3cab8'], ['#8d877b', '#a8a296'], ['#9c8d74', '#bcae94']];

/** The town's own paving: between the side lots, back to the defences. */
const SQUARE: readonly [number, number] = [2.54, 2.76];

/** A town recipe set on the full city ground. Its first part is its own paving, fitted between the lots. */
export function cityCentre(town: Recipe, age: number): Recipe {
  const [ground, street] = GROUND[age] ?? GROUND[0]!;
  const moved = town.parts.map((part, i): Part => {
    if (i === 0 && 'box' in part) return { ...part, box: [SQUARE[0], part.box[1] * TOWN_SCALE, SQUARE[1]], p: [0, 0, TOWN_Z] };
    const [x, y, z] = part.p ?? [0, 0, 0];
    return { ...part, p: [x * TOWN_SCALE, y * TOWN_SCALE, z * TOWN_SCALE + TOWN_Z], s: (part.s ?? 1) * TOWN_SCALE };
  });
  return {
    id: town.id,
    parts: [
      { box: [4.8, 0.05, 4.8], color: ground },
      // The street before the town and the lane down to the front.
      { box: [4.3, 0.02, 0.36], color: street, p: [0, 0.05, 0.86] },
      ...moved,
    ],
  };
}

const CREAM = '#e6d3ad';
const PLASTER = '#e9e2d2';
const STONE = '#b5ada0';
const STONE_PALE = '#d9d2c3';
const BRICK = '#a65f45';
const BRICK_DARK = '#7d4433';
const TIMBER = '#7a5634';
const TIMBER_PALE = '#b98d5a';
const PLANK = '#d0a873';
const IRON = '#3e4247';
const STEEL = '#a9b2ba';
const GOLD = '#e3b23c';
const GOLD_DARK = '#b98a22';
const EMBER = '#ff8a2b';
const FLAME = '#ffd25a';
const CRUST = '#c9822f';
const CRUST_PALE = '#e3ac57';
const GLASS = '#3b4750';
const PAPER = '#f7f1e1';

/** The lot's own ground. */
const pad = (color: string): Part => ({ box: [LOT, 0.04, LOT], color, p: [0, 0.04, 0] });

/** A small timber-framed house: walls `w` x `h` x `d`, a gabled roof in the side's colour, posts on its corners. */
function cottage(x: number, z: number, w: number, h: number, d: number, wall: string, roof: number): Part[] {
  const y = 0.08;
  return [
    { box: [w, h, d], color: wall, p: [x, y, z] },
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]): Part => ({ box: [0.04, h, 0.04], color: TIMBER, p: [x + (sx! * w) / 2, y, z + (sz! * d) / 2] })),
    { box: [w + 0.03, 0.035, d + 0.03], color: TIMBER, p: [x, y + h - 0.03, z] },
    { gable: [w + 0.1, roof, d + 0.14], color: '#ffffff', team: true, p: [x, y + h, z] },
  ];
}

const doorway = (x: number, z: number, h = 0.22): Part => ({ box: [0.12, h, 0.02], color: TIMBER, p: [x, 0.08, z] });
const pane = (x: number, y: number, z: number, w = 0.11, h = 0.1): Part[] => [
  { box: [w + 0.04, h + 0.04, 0.015], color: TIMBER, p: [x, y - 0.02, z] },
  { box: [w, h, 0.02], color: GLASS, p: [x, y, z + 0.002] },
];
const loaf = (x: number, y: number, z: number, ry: number, color: string = CRUST, s = 1): Part => ({
  lathe: [[0.03, 0], [0.045, 0.03], [0.045, 0.1], [0.03, 0.13]], sides: 7, color, p: [x, y, z], rx: 90, ry, s,
});
const sack = (x: number, z: number, color: string): Part => ({ lathe: [[0.06, 0], [0.085, 0.05], [0.07, 0.13], [0.025, 0.16], [0.045, 0.19]], sides: 7, color, p: [x, 0.08, z] });
const barrel = (x: number, z: number): Part[] => [
  { lathe: [[0.055, 0], [0.072, 0.07], [0.055, 0.15]], sides: 8, color: TIMBER_PALE, p: [x, 0.08, z] },
  { lathe: [[0.073, 0], [0.073, 0.02]], sides: 8, color: IRON, p: [x, 0.14, z] },
];
const coins = (x: number, z: number, h: number, r = 0.055): Part => ({ lathe: [[r, 0], [r, h]], sides: 10, color: GOLD, p: [x, 0.08, z] });

const WORKS: readonly Recipe[] = [
  {
    // A cottage with a domed brick oven against it, its mouth glowing, and fresh loaves on the table.
    id: 'work:bakery',
    parts: [
      pad('#cdb78d'),
      ...cottage(-0.15, -0.19, 0.46, 0.3, 0.38, CREAM, 0.24),
      doorway(-0.25, 0.005),
      ...pane(-0.04, 0.2, 0.005),
      // The oven and its flue.
      { box: [0.3, 0.1, 0.34], color: STONE, p: [0.25, 0.08, -0.12] },
      { lathe: [[0.17, 0], [0.165, 0.08], [0.125, 0.16], [0.06, 0.205], [0, 0.215]], sides: 10, color: BRICK, p: [0.25, 0.18, -0.12] },
      { box: [0.15, 0.12, 0.03], color: BRICK_DARK, p: [0.25, 0.18, 0.035] },
      { box: [0.1, 0.08, 0.035], color: EMBER, p: [0.25, 0.185, 0.037] },
      { box: [0.05, 0.04, 0.04], color: FLAME, p: [0.25, 0.185, 0.038] },
      { lathe: [[0.055, 0], [0.045, 0.2], [0.06, 0.21], [0.06, 0.25]], sides: 8, color: BRICK_DARK, p: [0.25, 0.36, -0.2], smoke: true },
      // The table, the bread and the flour.
      { box: [0.44, 0.1, 0.17], color: TIMBER_PALE, p: [-0.12, 0.08, 0.26] },
      { box: [0.46, 0.015, 0.19], color: PAPER, p: [-0.12, 0.18, 0.26] },
      ...[-0.26, -0.17, -0.08, 0.02].map((x, i) => loaf(x, 0.235, 0.2, 0, i % 2 === 0 ? CRUST : CRUST_PALE)),
      sack(0.24, 0.24, PAPER), sack(0.33, 0.31, '#efe3c6'),
      // The sign: a loaf on a board over the door.
      { box: [0.24, 0.16, 0.025], color: TIMBER, p: [-0.15, 0.42, 0.07] },
      { lathe: [[0.025, 0], [0.05, 0.04], [0.05, 0.14], [0.025, 0.18]], sides: 8, color: CRUST_PALE, p: [-0.06, 0.5, 0.095], rx: 90, ry: -90 },
    ],
  },
  {
    // An open shed over the saw bench, the round blade biting into a log, and the stacks either side.
    id: 'work:sawmill',
    parts: [
      pad('#b79a6b'),
      ...[[-0.34, -0.36], [0.34, -0.36], [-0.34, 0.0], [0.34, 0.0]].map(([x, z]): Part => ({ box: [0.05, 0.4, 0.05], color: TIMBER, p: [x!, 0.08, z!] })),
      { gable: [0.82, 0.22, 0.52], color: '#ffffff', team: true, p: [0, 0.48, -0.19] },
      // Sawn boards under the roof.
      ...[0, 1, 2, 3].map((i): Part => ({ box: [0.52 - i * 0.03, 0.035, 0.22], color: i % 2 === 0 ? PLANK : '#c39a63', p: [0, 0.08 + i * 0.045, -0.24] })),
      // The bench, the blade and its log.
      { box: [0.66, 0.1, 0.16], color: TIMBER, p: [0, 0.08, 0.14] },
      { lathe: [[0.15, 0], [0.15, 0.014]], sides: 14, color: STEEL, p: [0.05, 0.21, 0.13], rx: 90 },
      { lathe: [[0.03, 0], [0.03, 0.03]], sides: 8, color: IRON, p: [0.05, 0.21, 0.125], rx: 90 },
      { lathe: [[0.055, 0], [0.055, 0.32]], sides: 8, color: '#8a6238', p: [-0.33, 0.235, 0.14], rx: 90, ry: 90 },
      { lathe: [[0.05, 0], [0.05, 0.006]], sides: 8, color: PLANK, p: [-0.336, 0.235, 0.14], rx: 90, ry: -90 },
      // Logs waiting, and sawdust.
      ...[[0, 0], [0.11, 0], [0.22, 0], [0.055, 0.09], [0.165, 0.09]].flatMap(([dx, dy]): Part[] => [
        { lathe: [[0.055, 0], [0.055, 0.2]], sides: 8, color: '#8a6238', p: [-0.35 + dx!, 0.135 + dy!, 0.21], rx: 90 },
        { lathe: [[0.045, 0], [0.045, 0.005]], sides: 8, color: PLANK, p: [-0.35 + dx!, 0.135 + dy!, 0.41], rx: 90 },
      ]),
      { lathe: [[0.14, 0], [0.05, 0.06], [0, 0.07]], sides: 8, color: '#e2c48c', p: [0.22, 0.08, 0.31] },
    ],
  },
  {
    // A brick furnace with a tall stack, its mouth alight, the anvil before it and ingots cooling.
    id: 'work:foundry',
    parts: [
      pad('#8d8377'),
      { box: [0.44, 0.34, 0.38], color: STONE, p: [0.15, 0.08, -0.19] },
      { gable: [0.54, 0.2, 0.5], color: '#ffffff', team: true, p: [0.15, 0.42, -0.19] },
      // The furnace.
      { lathe: [[0.2, 0], [0.2, 0.12], [0.15, 0.36], [0.085, 0.44], [0.075, 0.74], [0.095, 0.76], [0.095, 0.82]], sides: 9, color: BRICK, p: [-0.2, 0.08, -0.17], smoke: true },
      { lathe: [[0.208, 0], [0.205, 0.04]], sides: 9, color: IRON, p: [-0.2, 0.19, -0.17] },
      { box: [0.17, 0.17, 0.05], color: BRICK_DARK, p: [-0.2, 0.08, 0.02] },
      { box: [0.11, 0.12, 0.055], color: EMBER, p: [-0.2, 0.08, 0.022] },
      { box: [0.06, 0.06, 0.06], color: FLAME, p: [-0.2, 0.08, 0.024] },
      // Molten metal running to the moulds.
      { box: [0.05, 0.02, 0.2], color: EMBER, p: [-0.2, 0.08, 0.13] },
      { box: [0.26, 0.03, 0.07], color: IRON, p: [-0.2, 0.08, 0.27] },
      { box: [0.22, 0.034, 0.04], color: FLAME, p: [-0.2, 0.08, 0.27] },
      // The anvil on its block.
      { box: [0.13, 0.1, 0.13], color: TIMBER, p: [0.12, 0.08, 0.16] },
      { box: [0.06, 0.05, 0.08], color: IRON, p: [0.12, 0.18, 0.16] },
      { box: [0.21, 0.05, 0.09], color: IRON, p: [0.13, 0.23, 0.16] },
      // Ingots and ore.
      ...[[0.26, 0, 0.32], [0.35, 0, 0.32], [0.305, 0.05, 0.32]].map(([x, y, z]): Part => ({ box: [0.075, 0.045, 0.16], color: STEEL, p: [x!, 0.08 + y!, z!] })),
      { lathe: [[0.1, 0], [0.07, 0.08], [0, 0.12]], sides: 6, color: '#54493f', p: [0.33, 0.08, 0.1] },
    ],
  },
  {
    // A tall gabled house with wide windows, the press in its yard and printed sheets drying on a line.
    id: 'work:printing_house',
    parts: [
      pad('#c4b89f'),
      ...cottage(-0.02, -0.21, 0.62, 0.42, 0.34, PLASTER, 0.26),
      doorway(-0.02, -0.035, 0.24),
      ...pane(-0.21, 0.16, -0.035, 0.12, 0.13), ...pane(0.17, 0.16, -0.035, 0.12, 0.13),
      ...pane(-0.21, 0.36, -0.035, 0.12, 0.09), ...pane(-0.02, 0.36, -0.035, 0.12, 0.09), ...pane(0.17, 0.36, -0.035, 0.12, 0.09),
      // The press: a frame, its screw and bar, and the bed with a fresh sheet.
      { box: [0.2, 0.1, 0.3], color: TIMBER, p: [-0.24, 0.08, 0.2] },
      { box: [0.15, 0.012, 0.13], color: PAPER, p: [-0.24, 0.18, 0.27] },
      ...[-1, 1].map((x): Part => ({ box: [0.04, 0.34, 0.06], color: TIMBER_PALE, p: [-0.24 + x * 0.11, 0.08, 0.13] })),
      { box: [0.28, 0.05, 0.08], color: TIMBER_PALE, p: [-0.24, 0.41, 0.13] },
      { lathe: [[0.022, 0], [0.022, 0.18]], sides: 7, color: STEEL, p: [-0.24, 0.24, 0.13] },
      { box: [0.14, 0.04, 0.12], color: IRON, p: [-0.24, 0.21, 0.13] },
      { box: [0.26, 0.02, 0.02], color: STEEL, p: [-0.18, 0.33, 0.16], ry: 25 },
      // The line of sheets.
      ...[0.0, 0.4].map((x): Part => ({ box: [0.025, 0.36, 0.025], color: TIMBER, p: [x, 0.08, 0.2] })),
      { box: [0.42, 0.012, 0.012], color: TIMBER, p: [0.2, 0.42, 0.2] },
      ...[0.08, 0.2, 0.32].flatMap((x): Part[] => [
        { box: [0.09, 0.14, 0.01], color: PAPER, p: [x, 0.285, 0.2] },
        { box: [0.06, 0.012, 0.014], color: '#6c6a66', p: [x, 0.385, 0.2] },
        { box: [0.06, 0.012, 0.014], color: '#6c6a66', p: [x, 0.35, 0.2] },
        { box: [0.06, 0.012, 0.014], color: '#6c6a66', p: [x, 0.315, 0.2] },
      ]),
      // Bound books, stacked.
      { box: [0.15, 0.035, 0.11], color: '#8a3a2c', p: [0.14, 0.08, 0.34] },
      { box: [0.14, 0.035, 0.1], color: '#2f5d62', p: [0.14, 0.115, 0.34], ry: 12 },
      { box: [0.14, 0.035, 0.1], color: '#b98a22', p: [0.145, 0.15, 0.34], ry: -8 },
    ],
  },
  {
    // A squat stone strongroom with a coin over its door, and coins counted out in the yard.
    id: 'work:mint',
    parts: [
      pad('#b9b1a2'),
      { box: [0.68, 0.05, 0.5], color: STONE, p: [0, 0.08, -0.16] },
      { box: [0.58, 0.36, 0.4], color: STONE_PALE, p: [0, 0.13, -0.17] },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): Part => ({ box: [0.1, 0.38, 0.1], color: STONE, p: [x! * 0.28, 0.13, -0.17 + z! * 0.19] })),
      { box: [0.7, 0.05, 0.52], color: STONE, p: [0, 0.5, -0.17] },
      { lathe: [[0.4, 0], [0.16, 0.2], [0.16, 0.24]], sides: 4, color: '#ffffff', team: true, p: [0, 0.55, -0.17] },
      // An iron door, and the great coin above it.
      { box: [0.2, 0.25, 0.025], color: IRON, p: [0, 0.13, 0.035] },
      { box: [0.22, 0.025, 0.03], color: STEEL, p: [0, 0.2, 0.036] },
      { box: [0.22, 0.025, 0.03], color: STEEL, p: [0, 0.3, 0.036] },
      { lathe: [[0.14, 0], [0.14, 0.03], [0.11, 0.035]], sides: 14, color: GOLD, p: [0, 0.6, 0.06], rx: 74 },
      { lathe: [[0.075, 0], [0.075, 0.008]], sides: 14, color: GOLD_DARK, p: [0, 0.609, 0.094], rx: 74 },
      // Stacks of coins, the coining block and a strongbox.
      coins(-0.3, 0.2, 0.12), coins(-0.18, 0.25, 0.19), coins(-0.3, 0.33, 0.07), coins(-0.07, 0.33, 0.1), coins(-0.19, 0.37, 0.05),
      { box: [0.24, 0.12, 0.16], color: TIMBER, p: [0.22, 0.08, 0.28] },
      { box: [0.25, 0.02, 0.17], color: IRON, p: [0.22, 0.13, 0.28] },
      { box: [0.2, 0.03, 0.12], color: GOLD, p: [0.22, 0.2, 0.28] },
      { box: [0.24, 0.12, 0.03], color: TIMBER, p: [0.22, 0.19, 0.19], rx: -20 },
    ],
  },
  {
    // A round timber playhouse, open to the sky over its stage, with a red curtain and a pennant.
    id: 'work:playhouse',
    parts: [
      pad('#c2ad86'),
      { lathe: [[0.4, 0], [0.4, 0.44], [0.3, 0.44], [0.3, 0.08], [0, 0.08]], sides: 12, color: CREAM, p: [0, 0.08, -0.02], open: true },
      // The timber frame: rings and posts.
      ...[0.0, 0.2, 0.4].map((y): Part => ({ lathe: [[0.41, 0], [0.41, 0.035]], sides: 12, color: TIMBER, p: [0, 0.08 + y, -0.02], open: true })),
      ...Array.from({ length: 12 }, (_, i): Part => {
        const a = (i * 30 * Math.PI) / 180 + Math.PI / 12;
        return { box: [0.035, 0.44, 0.035], color: TIMBER, p: [Math.sin(a) * 0.4, 0.08, -0.02 + Math.cos(a) * 0.4], ry: i * 30 + 15 };
      }),
      // The thatch ring in the side's colour.
      { lathe: [[0.47, 0], [0.36, 0.13], [0.26, 0.0]], sides: 12, color: '#ffffff', team: true, p: [0, 0.5, -0.02], open: true },
      // The stage, its curtain and a player's lamp at each side.
      { box: [0.36, 0.1, 0.2], color: PLANK, p: [0, 0.16, -0.14] },
      { box: [0.4, 0.34, 0.03], color: '#a12b2b', p: [0, 0.26, -0.25] },
      ...[-0.15, -0.05, 0.05, 0.15].map((x): Part => ({ box: [0.03, 0.34, 0.045], color: '#7f1f22', p: [x, 0.26, -0.245] })),
      { box: [0.42, 0.05, 0.06], color: GOLD, p: [0, 0.58, -0.24] },
      // The door, its steps and the playbill.
      { box: [0.18, 0.28, 0.05], color: TIMBER, p: [0, 0.08, 0.37] },
      { box: [0.12, 0.23, 0.055], color: '#2c231c', p: [0, 0.08, 0.372] },
      { box: [0.09, 0.12, 0.012], color: PAPER, p: [0.2, 0.2, 0.35], ry: 28 },
      { box: [0.025, 0.4, 0.025], color: TIMBER, p: [0, 0.6, -0.36] },
      { box: [0.2, 0.1, 0.012], color: '#ffffff', team: true, p: [0.11, 0.88, -0.36] },
    ],
  },
];

/** Yards and gardens on lots that have no work, so a young city does not look unfinished. */
const YARDS: readonly Recipe[] = [
  {
    // Kitchen garden: beds of greens in a low fence.
    id: 'lot:0',
    parts: [
      { box: [LOT, 0.03, LOT], color: '#8a7350', p: [0, 0.04, 0] },
      ...[-0.24, 0, 0.24].flatMap((z): Part[] => [
        { box: [0.66, 0.05, 0.15], color: '#5d4630', p: [0, 0.06, z] },
        ...[-0.25, -0.125, 0, 0.125, 0.25].map((x): Part => ({ lathe: [[0.03, 0], [0.05, 0.04], [0, 0.09]], sides: 5, color: z === 0 ? '#b5c255' : '#5f9142', p: [x, 0.1, z] })),
      ]),
      ...[-1, 1].map((x): Part => ({ box: [0.025, 0.14, LOT], color: TIMBER_PALE, p: [x * 0.4, 0.06, 0] })),
    ],
  },
  {
    // A green with a tree and a bench.
    id: 'lot:1',
    parts: [
      { box: [LOT, 0.03, LOT], color: '#6f9450', p: [0, 0.04, 0] },
      { glb: 'town:tree', p: [-0.12, 0.05, -0.12], s: 0.34 },
      { lathe: [[0.09, 0], [0.12, 0.08], [0.06, 0.16], [0, 0.18]], sides: 7, color: '#4f7a3e', p: [0.25, 0.06, -0.22] },
      { box: [0.3, 0.07, 0.1], color: TIMBER, p: [0.16, 0.06, 0.22] },
    ],
  },
  {
    // A yard: barrels, sacks and a covered stack.
    id: 'lot:2',
    parts: [
      { box: [LOT, 0.03, LOT], color: '#a08a66', p: [0, 0.04, 0] },
      ...barrel(-0.26, -0.22), ...barrel(-0.1, -0.26), ...barrel(-0.2, -0.06),
      { box: [0.3, 0.2, 0.22], color: TIMBER_PALE, p: [0.2, 0.06, -0.16] },
      { box: [0.2, 0.14, 0.18], color: '#a87c49', p: [0.22, 0.06, 0.12], ry: 18 },
      sack(-0.1, 0.22, '#e6d9b8'), sack(0.02, 0.28, '#d8c79f'),
    ],
  },
  {
    // A work being built: posts and beams, a heap of stone and the boards for it.
    id: 'lot:site',
    parts: [
      { box: [LOT, 0.03, LOT], color: '#8f7a58', p: [0, 0.04, 0] },
      ...[[-0.28, -0.3], [0.28, -0.3], [-0.28, 0.08], [0.28, 0.08]].map(([x, z]): Part => ({ box: [0.045, 0.5, 0.045], color: TIMBER_PALE, p: [x!, 0.06, z!] })),
      ...[-0.3, 0.08].flatMap((z): Part[] => [{ box: [0.62, 0.04, 0.04], color: PLANK, p: [0, 0.3, z] }, { box: [0.62, 0.04, 0.04], color: PLANK, p: [0, 0.52, z] }]),
      ...[-0.28, 0.28].map((x): Part => ({ box: [0.04, 0.04, 0.42], color: PLANK, p: [x, 0.52, -0.11] })),
      { box: [0.54, 0.14, 0.36], color: STONE, p: [0, 0.06, -0.11] },
      { box: [0.4, 0.06, 0.14], color: PLANK, p: [-0.14, 0.06, 0.3], ry: 8 },
      { lathe: [[0.11, 0], [0.07, 0.08], [0, 0.11]], sides: 6, color: STONE_PALE, p: [0.26, 0.06, 0.29] },
    ],
  },
];

export const CITY_LOTS: readonly Recipe[] = [...WORKS, ...YARDS];
