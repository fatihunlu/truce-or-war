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
 * and faces the camera (+z). `work:<id>@2` is its look from its second level
 * on; one for a third may be added as `work:<id>@3`.
 */
import type { Part, Recipe } from './asset-recipes.js';
import { archWindow, column } from './civic-parts.js';
import { CHALK, CHALK_DARK, OAK_DARK, OCHRE, ROSE, ROSE_DARK, awning, group, halfDisc, house, lamp, mansard, sash } from './discovery-parts.js';

/** The town's scale on the larger footprint, and how far back it stands. */
const TOWN_SCALE = 1.15;
const TOWN_Z = -0.72;
/** Edge of a lot, in tiles. */
export const LOT = 0.86;

/** Ground and street colours per age look: trodden earth, pale stone, grey stone, warm cobble, brick setts and gravel. */
const GROUND: readonly (readonly [string, string])[] = [['#9b8463', '#b39b76'], ['#b9ae9a', '#d3cab8'], ['#8d877b', '#a8a296'], ['#9c8d74', '#bcae94'], ['#ab9579', '#dccfb2']];

/** The town's own paving: between the side lots, back to the defences. */
export const SQUARE: readonly [number, number] = [2.54, 2.76];

/** The ground of a city, its street and its lane, with a town's parts moved to the town's place. */
export const cityGround = (ground: string, street: string, town: readonly Part[]): Part[] => [
  { box: [4.8, 0.05, 4.8], color: ground },
  // The street before the town and the lane down to the front.
  { box: [4.3, 0.02, 0.36], color: street, p: [0, 0.05, 0.86] },
  ...town.map((part): Part => { const [x, y, z] = part.p ?? [0, 0, 0]; return { ...part, p: [x, y, z + TOWN_Z] }; }),
];

/** A town recipe set on the full city ground. Its first part is its own paving, fitted between the lots. */
export function cityCentre(town: Recipe, age: number): Recipe {
  const [ground, street] = GROUND[age] ?? GROUND[0]!;
  const moved = town.parts.map((part, i): Part => {
    if (i === 0 && 'box' in part) return { ...part, box: [SQUARE[0], part.box[1] * TOWN_SCALE, SQUARE[1]], p: [0, 0, 0] };
    const [x, y, z] = part.p ?? [0, 0, 0];
    return { ...part, p: [x * TOWN_SCALE, y * TOWN_SCALE, z * TOWN_SCALE], s: (part.s ?? 1) * TOWN_SCALE };
  });
  return { id: town.id, parts: cityGround(ground, street, moved) };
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

/** A narrow shop on a lot: brick or limewash under a mansard roof, its cornice at height `h`. */
const shop = (x: number, z: number, w: number, h: number, d: number, wall: string, windows: number, more: { lit?: readonly number[]; skip?: readonly number[] } = {}): Part[] => [
  ...house(x, z, w, h, d, 0.08, { wall, floors: 2, windows, ...more }), ...mansard(x, z, w, d, 0.22, 0.08 + h, 0),
];
/** One of a windmill's four sails: a spar with its lattice. */
const sail = (rz: number): Part[] => {
  const a = (rz * Math.PI) / 180, n = Math.sin(a), k = Math.cos(a);
  const at = (u: number, v: number): readonly [number, number, number] => [-n * v + k * u, k * v + n * u, 0];
  return [{ box: [0.022, 0.4, 0.02], color: OAK_DARK, p: [0, 0, 0], rz }, { box: [0.085, 0.3, 0.012], color: PAPER, p: at(0.05, 0.08), rz }, ...[0.12, 0.2, 0.28, 0.36].map((v): Part => ({ box: [0.09, 0.01, 0.018], color: OAK_DARK, p: at(0.05, v), rz }))];
};

/** What each work grows into at its second level, in the Age of Discovery's manner (decision 0086). */
const GROWN: readonly Recipe[] = [
  {
    // A baker's shop with a striped awning, two ovens at work and cakes among the loaves.
    id: 'work:bakery@2',
    parts: [
      pad('#d6c197'), ...shop(-0.14, -0.2, 0.54, 0.5, 0.36, OCHRE, 3, { lit: [3, 5], skip: [0, 1, 2] }),
      { box: [0.1, 0.2, 0.03], color: OAK_DARK, p: [-0.32, 0.08, -0.018] }, { box: [0.28, 0.16, 0.03], color: CHALK, p: [-0.08, 0.14, -0.018] }, { box: [0.24, 0.12, 0.035], color: FLAME, p: [-0.08, 0.16, -0.017] },
      ...[-0.15, -0.08, -0.01].map((x) => loaf(x, 0.185, 0.0, 0, CRUST, 0.5)), ...awning(-0.12, 0.08, 0.5, 0.2, 0.34, 0.08),
      // The ovens, back to back under one flue.
      { box: [0.32, 0.1, 0.52], color: STONE, p: [0.26, 0.08, -0.12] },
      ...[-0.25, 0.02].flatMap((z): Part[] => [{ lathe: [[0.14, 0], [0.135, 0.07], [0.1, 0.14], [0.04, 0.18], [0, 0.185]], sides: 10, color: ROSE, p: [0.26, 0.18, z] }]),
      { box: [0.14, 0.11, 0.03], color: ROSE_DARK, p: [0.26, 0.18, 0.145] }, { box: [0.09, 0.075, 0.035], color: EMBER, p: [0.26, 0.185, 0.147] }, { box: [0.045, 0.035, 0.04], color: FLAME, p: [0.26, 0.185, 0.148] },
      { box: [0.13, 0.4, 0.11], color: ROSE, p: [0.26, 0.28, -0.12] }, { box: [0.17, 0.035, 0.15], color: CHALK_DARK, p: [0.26, 0.66, -0.12] }, { lathe: [[0.03, 0], [0.025, 0.08]], sides: 6, color: ROSE_DARK, p: [0.26, 0.69, -0.12], smoke: true },
      // The table: loaves, a tall cake and a tray of buns; flour by the sack.
      { box: [0.5, 0.1, 0.17], color: OAK_DARK, p: [-0.12, 0.08, 0.29] }, { box: [0.52, 0.015, 0.19], color: PAPER, p: [-0.12, 0.18, 0.29] },
      ...[-0.31, -0.22].map((x, i) => loaf(x, 0.235, 0.23, 0, i ? CRUST_PALE : CRUST)), { lathe: [[0.05, 0], [0.05, 0.04], [0.036, 0.04], [0.036, 0.08], [0.02, 0.08], [0.02, 0.11]], sides: 9, color: '#f5e3e0', p: [-0.1, 0.195, 0.29] }, { lathe: [[0, 0], [0.014, 0.012], [0, 0.026]], sides: 5, color: '#c8333a', p: [-0.1, 0.3, 0.29] },
      ...[0, 1, 2, 3].map((i): Part => ({ lathe: [[0.026, 0], [0.026, 0.02], [0, 0.036]], sides: 7, color: CRUST_PALE, p: [0.01 + (i % 2) * 0.06, 0.195, 0.26 + (i >> 1) * 0.06] })),
      sack(0.24, 0.3, PAPER), sack(0.34, 0.26, '#efe3c6'), sack(0.33, 0.36, PAPER),
      // The gilt pretzel over the shop.
      ...[-0.045, 0.045].map((dx): Part => ({ lathe: [[0.05, 0], [0.05, 0.022], [0.028, 0.022], [0.028, 0]], sides: 10, open: true, color: GOLD, p: [-0.08 + dx, 0.5, 0.0], rx: 90 })), { lathe: [[0.05, 0], [0.05, 0.022], [0.028, 0.022], [0.028, 0]], sides: 10, open: true, color: GOLD, p: [-0.08, 0.44, 0.0], rx: 90 },
    ],
  },
  {
    // The wind does the sawing: a mill on its boarded tower, the frame saw under it and boards by the stack.
    id: 'work:sawmill@2',
    parts: [
      pad('#b79a6b'), { box: [0.5, 0.26, 0.4], color: ROSE, p: [-0.05, 0.08, -0.2] }, { box: [0.54, 0.03, 0.44], color: CHALK_DARK, p: [-0.05, 0.34, -0.2] }, { box: [0.24, 0.2, 0.02], color: '#33261c', p: [-0.05, 0.08, 0.005] },
      { lathe: [[0.2, 0], [0.13, 0.5]], sides: 8, color: PLANK, p: [-0.05, 0.36, -0.2] }, ...[0.12, 0.28, 0.42].map((y): Part => ({ lathe: [[0.196 - y * 0.14, 0], [0.194 - y * 0.14, 0.02]], sides: 8, color: OAK_DARK, p: [-0.05, 0.36 + y, -0.2] })), ...sash(-0.05, 0.52, -0.02, 0.06, 0.1),
      { lathe: [[0.17, 0], [0.13, 0.1], [0, 0.18]], sides: 8, color: '#ffffff', team: true, p: [-0.05, 0.86, -0.2] }, { lathe: [[0.025, 0], [0.025, 0.2]], sides: 6, color: IRON, p: [-0.05, 0.92, -0.2], rx: 90 },
      ...group([20, 110, 200, 290].flatMap(sail), -0.05, 0.92, -0.0), { lathe: [[0.035, 0], [0.035, 0.03]], sides: 8, color: GOLD, p: [-0.05, 0.92, 0.0], rx: 90 },
      // The frame saw at a log, its sawdust, and the boards.
      { lathe: [[0.06, 0], [0.06, 0.5]], sides: 8, color: '#8a6238', p: [-0.38, 0.16, 0.2], rx: 90, ry: 90 }, { lathe: [[0.054, 0], [0.054, 0.006]], sides: 8, color: PLANK, p: [-0.386, 0.16, 0.2], rx: 90, ry: -90 },
      ...[-0.09, 0.09].map((dz): Part => ({ box: [0.03, 0.26, 0.03], color: OAK_DARK, p: [-0.06, 0.08, 0.2 + dz] })), ...[0.1, 0.31].map((y): Part => ({ box: [0.035, 0.03, 0.22], color: OAK_DARK, p: [-0.06, y, 0.2] })), { box: [0.012, 0.22, 0.03], color: STEEL, p: [-0.06, 0.1, 0.2] },
      { lathe: [[0.11, 0], [0.04, 0.05], [0, 0.06]], sides: 8, color: '#e2c48c', p: [-0.04, 0.08, 0.34] },
      ...[0, 1, 2, 3, 4, 5].map((i): Part => ({ box: [0.2, 0.03, 0.5 - i * 0.012], color: i % 2 === 0 ? PLANK : '#c39a63', p: [0.3, 0.08 + i * 0.038, 0.14] })), ...[0, 1, 2].map((i): Part => ({ box: [0.18, 0.03, 0.3], color: i % 2 === 0 ? '#c39a63' : PLANK, p: [0.31, 0.08 + i * 0.038, -0.26] })),
    ],
  },
  {
    // Two furnaces under a brick roof, a bell fresh from its mould and barrels cooling.
    id: 'work:foundry@2',
    parts: [
      pad('#8d8377'), ...shop(0.13, -0.2, 0.5, 0.4, 0.36, ROSE, 2, { lit: [0, 1, 3] }),
      ...[-0.31, -0.13].flatMap((x, i): Part[] => [
        { lathe: [[0.13, 0], [0.13, 0.14], [0.1, 0.34], [0.06, 0.42], [0.055, 0.78 + i * 0.08], [0.075, 0.8 + i * 0.08], [0.075, 0.86 + i * 0.08]], sides: 9, color: i ? ROSE_DARK : BRICK, p: [x, 0.08, -0.24 + i * 0.03], ...(i ? {} : { smoke: true }) },
        { lathe: [[0.136, 0], [0.134, 0.035]], sides: 9, color: IRON, p: [x, 0.2, -0.24 + i * 0.03] }, { box: [0.12, 0.13, 0.04], color: BRICK_DARK, p: [x, 0.08, -0.115 + i * 0.03] }, { box: [0.08, 0.09, 0.045], color: EMBER, p: [x, 0.08, -0.113 + i * 0.03] }, { box: [0.04, 0.05, 0.05], color: FLAME, p: [x, 0.08, -0.111 + i * 0.03] },
      ]),
      { box: [0.04, 0.02, 0.22], color: EMBER, p: [-0.31, 0.08, 0.03] }, { box: [0.26, 0.04, 0.08], color: IRON, p: [-0.25, 0.08, 0.17] }, { box: [0.22, 0.045, 0.045], color: FLAME, p: [-0.25, 0.08, 0.17] },
      // The bell in its frame.
      ...[-0.14, 0.14].map((dx): Part => ({ box: [0.045, 0.36, 0.06], color: TIMBER, p: [0.14 + dx, 0.08, 0.2] })), { box: [0.36, 0.05, 0.07], color: TIMBER, p: [0.14, 0.42, 0.2] },
      { lathe: [[0.105, 0], [0.09, 0.03], [0.065, 0.12], [0.055, 0.18], [0, 0.21]], sides: 10, color: '#d8a43c', p: [0.14, 0.2, 0.2] }, { lathe: [[0.108, 0], [0.104, 0.02]], sides: 10, color: '#a9772a', p: [0.14, 0.2, 0.2] },
      // Barrels cooling, ingots and coal.
      ...[0, 1, 2].map((i): Part => ({ lathe: [[0.032, 0], [0.045, 0.03], [0.034, 0.28], [0.042, 0.3]], sides: 8, color: i === 1 ? '#b98a3e' : '#4c4f55', p: [-0.36 + i * 0.1, 0.12, 0.32], rx: 90, s: 0.34 })),
      ...[[0.3, 0, 0.36], [0.385, 0, 0.36], [0.3425, 0.045, 0.36]].map(([x, y, z]): Part => ({ box: [0.07, 0.04, 0.12], color: STEEL, p: [x!, 0.08 + y!, z!] })), { lathe: [[0.09, 0], [0.06, 0.07], [0, 0.1]], sides: 6, color: '#33302d', p: [0.36, 0.08, 0.1] },
    ],
  },
  {
    // A publisher's: tall lit windows over a shopfront, the sign of the open book, the press at work and the day's papers in bales.
    id: 'work:printing_house@2',
    parts: [
      pad('#cfc2a8'), ...shop(-0.03, -0.21, 0.7, 0.58, 0.34, PLASTER, 4, { lit: [4, 6, 7], skip: [0, 1, 2, 3] }),
      { box: [0.68, 0.23, 0.03], color: '#3f5a4d', p: [-0.03, 0.08, -0.035] }, { box: [0.2, 0.15, 0.036], color: FLAME, p: [-0.24, 0.12, -0.034] }, { box: [0.2, 0.15, 0.036], color: FLAME, p: [0.18, 0.12, -0.034] }, { box: [0.1, 0.19, 0.037], color: OAK_DARK, p: [-0.03, 0.08, -0.034] }, { box: [0.7, 0.03, 0.05], color: GOLD, p: [-0.03, 0.315, -0.03] },
      // The open book over the door.
      ...[-1, 1].map((s): Part => ({ box: [0.11, 0.13, 0.014], color: PAPER, p: [-0.03 + s * 0.052, 0.42, 0.005], ry: s * 20 })), { box: [0.24, 0.15, 0.012], color: '#8a3a2c', p: [-0.03, 0.41, -0.012] },
      // The press.
      { box: [0.2, 0.1, 0.32], color: TIMBER, p: [-0.26, 0.08, 0.2] }, { box: [0.15, 0.012, 0.13], color: PAPER, p: [-0.26, 0.18, 0.28] }, ...[-1, 1].map((x): Part => ({ box: [0.04, 0.36, 0.06], color: TIMBER_PALE, p: [-0.26 + x * 0.11, 0.08, 0.13] })), { box: [0.3, 0.06, 0.08], color: TIMBER_PALE, p: [-0.26, 0.43, 0.13] },
      { lathe: [[0.022, 0], [0.022, 0.18]], sides: 7, color: STEEL, p: [-0.26, 0.26, 0.13] }, { box: [0.14, 0.04, 0.12], color: IRON, p: [-0.26, 0.21, 0.13] }, { box: [0.26, 0.02, 0.02], color: STEEL, p: [-0.2, 0.35, 0.16], ry: 25 }, { lathe: [[0, 0], [0.028, 0.025], [0, 0.055]], sides: 6, color: GOLD, p: [-0.26, 0.49, 0.13] },
      // Bales of papers tied with string, a board with the news, bound books.
      ...[[0.12, 0, 0.18], [0.27, 0, 0.2], [0.19, 0.09, 0.19]].flatMap(([x, y, z]): Part[] => [{ box: [0.13, 0.085, 0.1], color: PAPER, p: [x!, 0.08 + y!, z!], ry: x! * 40 }, { box: [0.134, 0.087, 0.014], color: '#a9743d', p: [x!, 0.08 + y!, z!], ry: x! * 40 }]),
      { box: [0.16, 0.24, 0.02], color: OAK_DARK, p: [0.35, 0.08, 0.36], rx: -14 }, { box: [0.13, 0.19, 0.02], color: PAPER, p: [0.35, 0.115, 0.366], rx: -14 }, ...[0.25, 0.21, 0.18, 0.15].map((y, i): Part => ({ box: [0.1, i === 0 ? 0.022 : 0.01, 0.02], color: '#55524e', p: [0.35, y, 0.374 - (y - 0.115) * 0.25], rx: -14 })),
      { box: [0.15, 0.035, 0.11], color: '#8a3a2c', p: [0.1, 0.08, 0.35] }, { box: [0.14, 0.035, 0.1], color: '#2f5d62', p: [0.1, 0.115, 0.35], ry: 12 }, { box: [0.14, 0.035, 0.1], color: '#b98a22', p: [0.105, 0.15, 0.35], ry: -8 },
    ],
  },
  {
    // A treasury with columns and a dome, the coining press before it and coins by the chest.
    id: 'work:mint@2',
    parts: [
      pad('#c4bcac'), { box: [0.76, 0.06, 0.54], color: STONE, p: [0, 0.08, -0.15] }, { box: [0.62, 0.4, 0.36], color: STONE_PALE, p: [0, 0.14, -0.2] }, { box: [0.7, 0.05, 0.46], color: CHALK, p: [0, 0.54, -0.16] },
      ...[-0.27, -0.12, 0.12, 0.27].flatMap((x) => column(x, 0.02, 0.4, 0.14, CHALK, 0.03)), { gable: [0.44, 0.14, 0.7], color: CHALK, p: [0, 0.59, -0.16], ry: 90 }, { gable: [0.42, 0.17, 0.78], color: '#ffffff', team: true, p: [0, 0.595, -0.19], ry: 90 },
      { lathe: [[0.17, 0], [0.17, 0.12], [0.2, 0.14], [0.2, 0.17]], sides: 10, color: CHALK, p: [0, 0.68, -0.2] }, { lathe: [[0.19, 0], [0.16, 0.1], [0.07, 0.17], [0, 0.18]], sides: 10, color: GOLD, p: [0, 0.85, -0.2] }, { lathe: [[0, 0], [0.022, 0.02], [0, 0.09]], sides: 6, color: GOLD_DARK, p: [0, 1.02, -0.2] },
      { box: [0.17, 0.27, 0.03], color: IRON, p: [0, 0.14, -0.02] }, ...[0.2, 0.3].map((y): Part => ({ box: [0.19, 0.022, 0.035], color: STEEL, p: [0, y, -0.019] })), { lathe: [[0.05, 0], [0.05, 0.02]], sides: 12, color: GOLD, p: [0, 0.65, 0.065], rx: 90 },
      // The coining press with its weighted arm.
      { box: [0.16, 0.08, 0.14], color: TIMBER, p: [0.26, 0.08, 0.24] }, ...[-0.05, 0.05].map((dx): Part => ({ box: [0.03, 0.2, 0.05], color: IRON, p: [0.26 + dx, 0.16, 0.24] })), { box: [0.14, 0.035, 0.06], color: IRON, p: [0.26, 0.36, 0.24] }, { lathe: [[0.016, 0], [0.016, 0.22]], sides: 6, color: STEEL, p: [0.26, 0.24, 0.24] },
      { box: [0.3, 0.02, 0.02], color: IRON, p: [0.26, 0.45, 0.24], ry: 24 }, ...[-1, 1].map((s): Part => ({ lathe: [[0, 0], [0.03, 0.028], [0, 0.058]], sides: 7, color: '#b98a3e', p: [0.26 + s * 0.137, 0.43, 0.24 - s * 0.061] })),
      coins(-0.33, 0.2, 0.17), coins(-0.21, 0.24, 0.24), coins(-0.33, 0.33, 0.1), coins(-0.09, 0.32, 0.14), coins(-0.2, 0.37, 0.07), coins(0.02, 0.38, 0.05), coins(-0.1, 0.2, 0.09),
      { box: [0.22, 0.1, 0.14], color: TIMBER, p: [0.27, 0.08, 0.37] }, { box: [0.18, 0.035, 0.1], color: GOLD, p: [0.27, 0.17, 0.37] }, { box: [0.23, 0.018, 0.15], color: IRON, p: [0.27, 0.12, 0.37] },
    ],
  },
  {
    // A town theatre: a pillared front under the two masks, playbills by the doors and lamps for the evening.
    id: 'work:playhouse@2',
    parts: [
      pad('#ccb68f'), ...house(0, -0.14, 0.72, 0.56, 0.5, 0.08, { wall: CREAM, floors: 2, windows: 4, lit: [4, 5, 6, 7], skip: [0, 1, 2, 3] }), ...mansard(0, -0.14, 0.72, 0.5, 0.24, 0.64, 0),
      ...[-0.24, 0, 0.24].flatMap((x) => archWindow(x, 0.09, 0.115, 0.14, 0.22, x === 0 ? '#a12b2b' : FLAME, CHALK)), { box: [0.8, 0.035, 0.12], color: CHALK, p: [0, 0.34, 0.15] }, ...[-0.36, -0.12, 0.12, 0.36].flatMap((x) => column(x, 0.19, 0.25, 0.08, CHALK, 0.024)),
      ...halfDisc(0, 0.62, 0.1, 0.24, 0.05, CHALK), ...halfDisc(0, 0.62, 0.05, 0.28, 0.06, '#ffffff', { team: true }),
      ...[-1, 1].flatMap((s): Part[] => [
        { lathe: [[0.03, 0], [0.058, 0.03], [0.058, 0.08], [0.048, 0.11]], sides: 9, color: s < 0 ? GOLD : '#f4f0e2', p: [s * 0.09, 0.65, 0.165] }, ...[-0.02, 0.02].map((dx): Part => ({ box: [0.018, 0.014, 0.012], color: '#2c231c', p: [s * 0.09 + dx, 0.725, 0.222] })), { box: [0.05, 0.013, 0.012], color: '#2c231c', p: [s * 0.09, 0.68, 0.22] },
        ...lamp(s * 0.37, 0.36, 0.08, 0.26), { box: [0.08, 0.11, 0.012], color: PAPER, p: [s * 0.12, 0.15, 0.128] }, { box: [0.06, 0.02, 0.016], color: '#a12b2b', p: [s * 0.12, 0.225, 0.129] },
      ]),
      { box: [0.16, 0.022, 0.26], color: '#a12b2b', p: [0, 0.08, 0.28] }, { box: [0.02, 0.32, 0.02], color: TIMBER, p: [0.28, 0.8, -0.2] }, { box: [0.17, 0.09, 0.012], color: '#ffffff', team: true, p: [0.37, 1.0, -0.2] },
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

export const CITY_LOTS: readonly Recipe[] = [...WORKS, ...GROWN, ...YARDS];
