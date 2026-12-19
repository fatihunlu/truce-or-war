/**
 * How each building and unit is assembled from the CC0 kit pieces, in tile
 * units. Every model is centred on its footprint, with its base at y = 0.
 *
 * `team` marks what takes the side's colour: true for the whole part, 'roof'
 * for the kits' blue and violet surfaces, 'cloth' for a character's shirt.
 */
export type Team = true | 'roof' | 'cloth';

import { ACADEMIES } from './academy-recipes.js';
import { CULTURE_CENTERS } from './culture-recipes.js';
import { LIBRARIES } from './library-recipes.js';
import { CITY_LOTS, cityCentre } from './city-recipes.js';
import { HERO_HALLS } from './hero-hall-recipes.js';
import { HEROES } from './hero-recipes.js';

/** Where a part stands: scaled by `s`, leaned by `rz` degrees (its top toward -x), tipped by `rx` (its top toward +z), turned by `ry`, moved by `p`. */
interface Placed {
  readonly p?: readonly [number, number, number];
  readonly rz?: number;
  readonly rx?: number;
  readonly ry?: number;
  readonly s?: number;
  readonly team?: Team;
  /** A chimney's mouth: the middle of the part's top is where smoke rises (the manifest's `smoke`). */
  readonly smoke?: boolean;
}

export type Part =
  | Placed & {
    readonly glb: string; readonly pose?: string;
    /** Keep only the triangles these joints move (a rigged character's limb, decision 0053). */
    readonly joints?: readonly string[];
  }
  | Placed & { readonly disc: number; readonly color: string }
  | Placed & { readonly box: readonly [number, number, number]; readonly color: string }
  /** A gabled roof or pediment, [width, height, depth]: its ridge runs along x, its base is centred on the origin. */
  | Placed & { readonly gable: readonly [number, number, number]; readonly color: string }
  /** A tapered block, [width, depth] at the base, [width, depth] at the top and its height: tents, hipped roofs, coats and cloaks. */
  | Placed & { readonly taper: readonly [number, number, number, number, number]; readonly color: string }
  /** A turned shape (columns, domes, barrels): its outline as [radius, height] from the bottom up, round y in `sides` flats. Its ends are closed unless `open`. */
  | Placed & { readonly lathe: readonly (readonly [number, number])[]; readonly sides: number; readonly color: string; readonly open?: boolean };

export interface Recipe {
  /**
   * 'building:<id>' or 'unit:<id>' from the content tables; '<id>@<age>' is the look from that age on;
   * 'building:<id>:<path>@<level>' a building's look on an upgrade path from that level on.
   */
  readonly id: string;
  readonly parts: readonly Part[];
  /** Where the renderer mounts a moving part (a tower's gun), written to the manifest. */
  readonly mount?: readonly [number, number, number];
  /**
   * A rigged part turns about this joint of a posed character, placed like a
   * part (scale `s`, offset `p`), or about the point `at`: the joint becomes the model's origin and the
   * manifest keeps where it was (`pivot`), so the renderer can turn the part.
   */
  readonly pivot?: { readonly at: readonly [number, number, number] } | { readonly glb: string; readonly pose?: string; readonly joint: string; readonly s?: number; readonly p?: readonly [number, number, number] };
}

/** One square room of four walls and a roof. `walls` go +x, -z, -x, +z. */
function room(x: number, z: number, s: number, walls: readonly string[], roof: string, floors = 1, base = 0): Part[] {
  const out: Part[] = [];
  for (let f = 0; f < floors; f++) {
    walls.forEach((wall, i) => out.push({ glb: `town:${wall}`, p: [x, base + f * s, z], ry: i * 90, s, team: 'roof' }));
  }
  out.push({ glb: `town:${roof}`, p: [x, base + floors * s, z], s, team: true });
  return out;
}

/**
 * A chimney of `size`, its mouth at height `mouth`, its stack reaching down to
 * `floor` so it never floats. The kit's chimney stands on the +x side of its
 * tile; `ry` turns it about (x, z).
 */
export function chimney(x: number, z: number, size: number, mouth: number, floor: number, ry = 0): Part[] {
  const out: Part[] = [{ glb: 'town:chimney-top', p: [x, mouth - 0.63 * size, z], ry, s: size, smoke: true }];
  for (let y = mouth - 0.63 * size; y > floor; y -= size) out.push({ glb: 'town:chimney', p: [x, y - size, z], ry, s: size });
  return out;
}

/** Mouth heights above the roof's base, in room sizes, that clear each roof. */
const CHIMNEY_TOP: Readonly<Record<string, number>> = { 'roof-gable': 0.72, 'roof-high-gable': 1.24, 'roof-high-point': 0.95, 'roof-flat': 0.55, 'roof-point': 0.8 };

/** A chimney through the roof of a room made by `room` (same x, z, size, roof, floors and base). */
function roomChimney(x: number, z: number, s: number, roof: string, floors = 1, base = 0, ry = 0): Part[] {
  const size = Math.min(s, 1.3);
  const mouth = base + floors * s + CHIMNEY_TOP[roof]! * s;
  return chimney(x, z, size, mouth, mouth - 1.63 * size, ry);
}

const WALLS_WOOD = ['wall-wood-door', 'wall-wood-window-shutters', 'wall-wood', 'wall-wood-window-small'];

function tower(x: number, z: number, s: number): Part[] {
  return [
    { glb: 'castle:tower-square-base', p: [x, 0, z], s, team: 'roof' },
    { glb: 'castle:tower-square-top-roof-high', p: [x, 1.31 * s * 0.76, z], s, team: 'roof' },
  ];
}

/** An open doorway on the +z side: walls go +x, -z, -x, +z. */
const GUARD_WALLS_WOOD = ['wall-wood-window-small', 'wall-wood', 'wall-wood-window-small', 'wall-wood-doorway-square'];
const GUARD_WALLS_STONE = ['wall-window-small', 'wall', 'wall-window-small', 'wall-doorway-square'];

/** A rack of spears leaning on a crossbar, at (x, z), along x. */
function spearRack(x: number, z: number): Part[] {
  return [
    { box: [0.5, 0.05, 0.05], color: '#6b4d35', p: [x, 0.34, z] },
    { box: [0.05, 0.38, 0.05], color: '#6b4d35', p: [x - 0.24, 0, z] },
    { box: [0.05, 0.38, 0.05], color: '#6b4d35', p: [x + 0.24, 0, z] },
    ...[-0.15, 0, 0.15].map((dx): Part => ({ glb: 'mini:weapon-spear', p: [x + dx, 0, z - 0.04], s: 1.05 })),
  ];
}

/** A fire bowl on a short stand: the watch keeps a light. */
function brazier(x: number, z: number): Part[] {
  return [
    { box: [0.08, 0.22, 0.08], color: '#4a3a2c', p: [x, 0, z] },
    { box: [0.24, 0.08, 0.24], color: '#3b3632', p: [x, 0.22, z] },
    { box: [0.16, 0.08, 0.16], color: '#f2a13a', p: [x, 0.28, z] },
    { box: [0.08, 0.08, 0.08], color: '#ffd76a', p: [x, 0.34, z] },
  ];
}

const GUARDHOUSES: readonly Recipe[] = [
  {
    // Ancient: a timber watch post with a spear rack and a fire.
    id: 'building:police_station',
    parts: [
      { box: [1.9, 0.06, 1.9], color: '#8b7355' },
      ...room(0, -0.25, 1.2, GUARD_WALLS_WOOD, 'roof-gable'),
      ...roomChimney(0, -0.25, 1.2, 'roof-gable'),
      ...spearRack(-0.55, 0.62),
      ...brazier(0.6, 0.62),
      { glb: 'town:banner-red', p: [0.0, 0.32, 0.17], s: 0.8, ry: 270, team: true },
    ],
  },
  {
    // Classical: a stone guardhouse with columns at the door.
    id: 'building:police_station@1',
    parts: [
      { box: [1.9, 0.08, 1.9], color: '#c7bfb0' },
      ...room(0, -0.2, 1.3, GUARD_WALLS_STONE, 'roof-gable', 1, 0.08),
      ...roomChimney(0, -0.2, 1.3, 'roof-gable', 1, 0.08),
      { glb: 'town:pillar-stone', p: [-0.5, 0.08, 0.68], s: 0.95 },
      { glb: 'town:pillar-stone', p: [0.5, 0.08, 0.68], s: 0.95 },
      { box: [1.2, 0.1, 0.36], color: '#d8d0c0', p: [0, 1.0, 0.55] },
      ...spearRack(-0.62, -0.72),
      { glb: 'town:banner-red', p: [0.0, 0.42, 0.24], s: 0.85, ry: 270, team: true },
    ],
  },
  {
    // Medieval: stone, with a watchtower and lanterns by the door.
    id: 'building:police_station@2',
    parts: [
      { box: [1.9, 0.08, 1.9], color: '#9a9488' },
      ...room(-0.3, 0.0, 1.1, GUARD_WALLS_STONE, 'roof-high-gable', 1, 0.08),
      ...roomChimney(-0.3, 0.0, 1.1, 'roof-high-gable', 1, 0.08, 180),
      { glb: 'castle:tower-square-base', p: [0.58, 0, -0.42], s: 0.72, team: 'roof' },
      { glb: 'castle:tower-square-mid-windows', p: [0.58, 0.72, -0.42], s: 0.72, team: 'roof' },
      { glb: 'castle:tower-square-top-roof-high', p: [0.58, 1.44, -0.42], s: 0.72, team: 'roof' },
      { glb: 'castle:flag-pennant', p: [0.58, 2.35, -0.42], s: 0.6, team: true },
      { glb: 'town:lantern', p: [-0.95, 0.08, 0.75], s: 0.55 },
      { glb: 'town:lantern', p: [0.35, 0.08, 0.75], s: 0.55 },
      { glb: 'town:banner-red', p: [-0.3, 0.45, 0.17], s: 0.8, ry: 270, team: true },
    ],
  },
  {
    // Gunpowder: a two-storey watch house with a flag on the roof.
    id: 'building:police_station@3',
    parts: [
      { box: [1.9, 0.08, 1.9], color: '#a89a82' },
      ...room(0, -0.15, 1.05, GUARD_WALLS_STONE, 'roof-flat', 2, 0.08),
      ...roomChimney(0, -0.15, 1.05, 'roof-flat', 2, 0.08, 180),
      { glb: 'castle:flag', p: [0.3, 2.2, -0.35], s: 0.9, team: true },
      { glb: 'town:lantern', p: [-0.7, 0.08, 0.6], s: 0.5 },
      { glb: 'town:lantern', p: [0.7, 0.08, 0.6], s: 0.5 },
      { glb: 'town:banner-red', p: [0.0, 1.2, 0.2], s: 0.75, ry: 270, team: true },
    ],
  },
];

/* Towers on an upgrade path (decision 0051): one look per level. Both keep the plain tower's footprint. */

/** A small archer standing at (x, y, z), turned by `ry` degrees from facing +z, bow in hand. */
function towerArcher(x: number, y: number, z: number, ry: number): Part[] {
  const a = (ry * Math.PI) / 180;
  return [
    { glb: 'mini:character-female-b', pose: 'idle', p: [x, y, z], s: 0.62, ry, team: 'cloth' },
    { glb: 'mini:weapon-bow', p: [x - 0.19 * Math.cos(a), y + 0.15, z + 0.19 * Math.sin(a)], s: 0.7, ry },
  ];
}

const TOWER_BASE = 1.3;
const TOWER_MID = 1.2;
/** Height of the archers' fighting top (the floor inside the battlements). Mirrored in packages/render/src/towers.ts. */
export const ARCHERY_FLOOR = 1.01 * TOWER_BASE + 1.01 * TOWER_MID;

/**
 * An archers' tower: a second storey and a battlemented top with archers on
 * it. Level 2 hangs the side's banner, level 3 gives the storey arrow slits
 * and pennants, level 4 roofs the top as an open gallery. An archer more on
 * each of the first three levels.
 */
function archeryTower(level: number): Part[] {
  const parts: Part[] = [
    { glb: 'castle:tower-square-base', s: TOWER_BASE, team: 'roof' },
    { glb: level >= 3 ? 'castle:tower-square-mid-windows' : 'castle:tower-square-mid', p: [0, 1.01 * TOWER_BASE, 0], s: TOWER_MID, team: 'roof' },
    { glb: 'castle:tower-square-top', p: [0, ARCHERY_FLOOR, 0], s: 1.45, team: 'roof' },
  ];
  const spots: readonly (readonly [number, number, number])[] = [[-0.28, 0.3, 0], [0.3, 0.28, 20], [0.05, -0.3, 180]];
  for (const [x, z, ry] of spots.slice(0, Math.min(3, level))) parts.push(...towerArcher(x, ARCHERY_FLOOR + 0.05, z, ry));
  if (level >= 2) parts.push({ glb: 'castle:flag-banner-short', p: [0, 1.01 * TOWER_BASE + 0.25, TOWER_BASE * 0.5 + 0.01], ry: 90, s: 1.1, team: true });
  if (level >= 3) for (const x of [-1, 1]) parts.push({ glb: 'castle:flag-pennant', p: [x * 0.62, ARCHERY_FLOOR + 0.4, 0.62], s: 0.8, team: true });
  if (level >= 4) {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) parts.push({ box: [0.09, 0.95, 0.09], color: '#7a5634', p: [x * 0.6, ARCHERY_FLOOR + 0.3, z * 0.6] });
    parts.push({ glb: 'castle:tower-square-top-roof', p: [0, ARCHERY_FLOOR + 1.2, 0], s: 1.5, team: 'roof' });
  }
  return parts;
}

const BOMBARD_BASE = 1.5;
const BOMBARD_MID = 1.38;
/** Height of the gun platform. Mirrored in packages/render/src/towers.ts. */
export const BOMBARD_FLOOR = 1.01 * BOMBARD_BASE + 1.01 * BOMBARD_MID;

/**
 * A gun tower: broad and squat, with a wide battlemented platform where the
 * renderer mounts the gun (it turns to its target). Level 2 hangs the side's
 * banner, level 3 binds the storey with an iron band, level 4 flies pennants
 * from the corners.
 */
function bombardTower(level: number): Part[] {
  const parts: Part[] = [
    { glb: 'castle:tower-square-base', s: BOMBARD_BASE, team: 'roof' },
    { glb: 'castle:tower-square-mid', p: [0, 1.01 * BOMBARD_BASE, 0], s: BOMBARD_MID, team: 'roof' },
    { glb: 'castle:tower-square-top', p: [0, BOMBARD_FLOOR, 0], s: 1.6, team: 'roof' },
  ];
  if (level >= 2) parts.push({ glb: 'castle:flag-banner-short', p: [0, 0.95, BOMBARD_BASE * 0.5 + 0.01], ry: 90, s: 1.1, team: true });
  if (level >= 3) parts.push({ box: [BOMBARD_MID * 0.94 + 0.04, 0.12, BOMBARD_MID * 0.94 + 0.04], color: '#3b3632', p: [0, 1.01 * BOMBARD_BASE + 0.55, 0] });
  if (level >= 4) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) parts.push({ glb: 'castle:flag-pennant', p: [x * 0.6, BOMBARD_FLOOR + 0.35, z * 0.6], s: 0.7, team: true });
  return parts;
}

const TOWER_PATHS: readonly Recipe[] = [1, 2, 3, 4].flatMap((level): Recipe[] => [
  { id: `building:tower:archery@${level}`, parts: archeryTower(level) },
  { id: `building:tower:bombard@${level}`, parts: bombardTower(level), mount: [0, BOMBARD_FLOOR + 0.02, 0] },
]);

/*
 * The city centre, one look per age: a settlement that grows with its
 * nation, drawn round its own centre. `cityCentre` in city-recipes.ts sets it
 * at the back of the 5-tile footprint, with the lots for the city works
 * before and beside it (decision 0073). The tallest building stands at the
 * back, away from the camera. Doors face the camera (+z).
 */

/** Wall lists with the door last, so it faces +z (walls go +x, -z, -x, +z). */
const HALL_STONE = ['wall-window-stone', 'wall', 'wall-window-stone', 'wall-door'];
const HALL_WOOD = ['wall-wood-window-small', 'wall-wood', 'wall-wood-window-shutters', 'wall-wood-door'];
const HALF_TIMBER = ['wall-wood-detail-cross', 'wall-wood', 'wall-wood-detail-diagonal', 'wall-wood-door'];

/** A keep: a square castle tower of two storeys under a high roof. */
function keep(x: number, z: number, s: number): Part[] {
  return [
    { glb: 'castle:tower-square-base', p: [x, 0, z], s, team: 'roof' },
    { glb: 'castle:tower-square-mid-windows', p: [x, 1.01 * s, z], s: s * 0.94, team: 'roof' },
    { glb: 'castle:tower-square-top-roof-high', p: [x, 2.02 * s * 0.97, z], s, team: 'roof' },
  ];
}

const TOWNS: readonly Recipe[] = [
  {
    // Ancient: a village of timber, a longhall with its hearth, huts, a fire and a pen.
    id: 'building:city_center',
    parts: [
      { box: [2.5, 0.06, 2.5], color: '#9b8463' },
      ...room(-0.2, -0.45, 1.0, HALL_WOOD, 'roof-gable', 1, 0.06),
      ...roomChimney(-0.2, -0.45, 1.0, 'roof-gable', 1, 0.06),
      ...room(-0.72, 0.55, 0.6, HALL_WOOD, 'roof-point', 1, 0.06),
      ...room(0.72, -0.55, 0.6, HALL_WOOD, 'roof-gable', 1, 0.06),
      ...brazier(0.2, 0.45),
      { glb: 'town:fence', p: [0.2, 0.06, -0.05], s: 0.7 },
      { glb: 'town:fence', p: [0.55, 0.06, 0.25], s: 0.7, ry: 90 },
      { glb: 'castle:tree-log', p: [-0.1, 0.06, 0.85], s: 0.8, ry: 90 },
      { glb: 'castle:tree-log', p: [-0.1, 0.18, 0.85], s: 0.75, ry: 95 },
    ],
  },
  {
    // Classical: a forum, a pillared stone hall, stone houses and a fountain.
    id: 'building:city_center@1',
    parts: [
      { box: [2.5, 0.08, 2.5], color: '#c7bfb0' },
      ...room(-0.15, -0.55, 1.1, HALL_STONE, 'roof-gable', 1, 0.08),
      ...roomChimney(-0.15, -0.55, 1.1, 'roof-gable', 1, 0.08, 180),
      ...[-0.55, -0.15, 0.25].map((x): Part => ({ glb: 'town:pillar-stone', p: [x, 0.08, 0.1], s: 0.9 })),
      { box: [1.1, 0.1, 0.3], color: '#d8d0c0', p: [-0.15, 0.95, 0.08] },
      ...room(-0.78, 0.6, 0.55, HALL_STONE, 'roof-gable', 1, 0.08),
      ...room(0.8, -0.45, 0.55, HALL_STONE, 'roof-gable', 1, 0.08),
      { glb: 'town:fountain-round', p: [0.35, 0.08, 0.6], s: 0.4 },
    ],
  },
  {
    // Medieval: a keep, a high-roofed hall, half-timbered houses and a well.
    id: 'building:city_center@2',
    parts: [
      { box: [2.5, 0.08, 2.5], color: '#9a9488' },
      ...keep(-0.5, -0.55, 0.85),
      ...room(0.45, -0.5, 0.85, HALL_STONE, 'roof-high-gable', 1, 0.08),
      ...roomChimney(0.45, -0.5, 0.85, 'roof-high-gable', 1, 0.08),
      ...room(-0.75, 0.55, 0.55, HALF_TIMBER, 'roof-high-gable', 1, 0.08),
      ...room(-0.1, 0.65, 0.5, HALF_TIMBER, 'roof-high-point', 1, 0.08),
      { glb: 'town:fountain-round', p: [0.5, 0.08, 0.45], s: 0.38 },
    ],
  },
  {
    // Gunpowder: a two-storey town hall, a clock tower, town houses and a square with a fountain.
    id: 'building:city_center@3',
    parts: [
      { box: [2.5, 0.08, 2.5], color: '#a89a82' },
      ...room(-0.3, -0.5, 0.95, HALL_STONE, 'roof-high-gable', 2, 0.08),
      ...roomChimney(-0.3, -0.5, 0.95, 'roof-high-gable', 2, 0.08, 180),
      { glb: 'castle:tower-square-base', p: [0.62, 0, -0.6], s: 0.55, team: 'roof' },
      { glb: 'castle:tower-square-mid-windows', p: [0.62, 0.555, -0.6], s: 0.52, team: 'roof' },
      { glb: 'castle:tower-square-mid-windows', p: [0.62, 1.08, -0.6], s: 0.52, team: 'roof' },
      { glb: 'castle:tower-square-mid', p: [0.62, 1.6, -0.6], s: 0.52, team: 'roof' },
      // The clock face.
      { box: [0.3, 0.3, 0.02], color: '#f0e6c8', p: [0.62, 1.72, -0.34] },
      { box: [0.03, 0.12, 0.01], color: '#2b2118', p: [0.62, 1.86, -0.325] },
      { glb: 'castle:tower-square-top-roof-high', p: [0.62, 2.12, -0.6], s: 0.58, team: 'roof' },
      ...room(-0.8, 0.55, 0.5, HALL_STONE, 'roof-high-point', 1, 0.08),
      ...room(-0.15, 0.65, 0.5, HALF_TIMBER, 'roof-high-gable', 1, 0.08),
      { glb: 'town:fountain-square-detail', p: [0.5, 0.08, 0.45], s: 0.38 },
      { glb: 'town:lantern', p: [0.15, 0.08, 0.2], s: 0.45 },
    ],
  },
];


/*
 * The sea (decision 0069). The packs have no ships or quays, so the hulls,
 * masts and sails are code-built boxes, crewed by the mini characters.
 * Ships face +z with their waterline at y = 0: the renderer floats them on
 * the water. Sails take the side's colour.
 */

const HULL = '#6b4a2f';
const HULL_DARK = '#4a3322';
const DECK = '#b08a5a';
const MAST = '#5a3e26';
const ROPE = '#d9cba8';

/** A hull `len` long and `beam` wide, `depth` above the water, with a pointed bow and a raised stern. Faces +z. */
function hull(len: number, beam: number, depth: number, stern = 0.18): Part[] {
  const bow = beam * 0.71;
  return [
    // Below the waterline, then the sides, the bow (a square turned 45 degrees) and the stern castle.
    { box: [beam * 0.62, 0.16, len * 0.78], color: HULL_DARK, p: [0, -0.16, -len * 0.04] },
    { box: [beam, depth, len * 0.7], color: HULL, p: [0, -0.04, -len * 0.08] },
    { box: [bow, depth, bow], color: HULL, p: [0, -0.04, len * 0.27], ry: 45 },
    { box: [bow * 0.55, depth * 0.5, bow * 0.55], color: HULL_DARK, p: [0, depth - 0.04, len * 0.33], ry: 45 },
    { box: [beam * 0.9, 0.03, len * 0.62], color: DECK, p: [0, depth - 0.06, -len * 0.08] },
    { box: [beam * 0.96, depth * 0.55 + 0.06, len * stern], color: HULL_DARK, p: [0, depth - 0.05, -len * (0.43 - stern / 2)] },
    { box: [beam * 0.9, 0.025, len * stern * 0.92], color: DECK, p: [0, depth * 1.55 + 0.01, -len * (0.43 - stern / 2)] },
    // Rails along both sides.
    ...[-1, 1].map((x): Part => ({ box: [0.03, 0.07, len * 0.62], color: HULL_DARK, p: [x * beam * 0.47, depth - 0.04, -len * 0.08] })),
  ];
}

/** A mast at z with a square sail across the ship (team colour), its yard and a crow's nest on tall masts. */
function squareRig(z: number, mast: number, sailW: number, sailH: number, base: number, nest = false): Part[] {
  const out: Part[] = [
    { box: [0.06, mast, 0.06], color: MAST, p: [0, base, z] },
    { box: [sailW + 0.08, 0.04, 0.04], color: MAST, p: [0, base + mast - 0.12, z] },
    { box: [sailW, sailH, 0.025], color: '#ffffff', p: [0, base + mast - 0.12 - sailH, z + 0.04], team: true },
    { box: [0.012, mast * 0.9, 0.012], color: ROPE, p: [0, base, z + 0.42] },
  ];
  if (nest) out.push({ box: [0.16, 0.08, 0.16], color: HULL_DARK, p: [0, base + mast - 0.02, z] });
  return out;
}

/** A sailor or soldier standing on deck at (x, y, z), turned ry degrees. */
function crew(model: string, x: number, y: number, z: number, ry: number, held: readonly Part[] = []): Part[] {
  return [{ glb: `mini:${model}`, pose: 'idle', p: [x, y, z], s: 0.5, ry, team: 'cloth' }, ...held];
}

const SHIPS: readonly Recipe[] = [
  {
    // A small open boat with a lugsail, a fisher and the net over the side.
    id: 'unit:fishing_boat',
    parts: [
      ...hull(1.05, 0.44, 0.2, 0.14),
      { box: [0.05, 0.72, 0.05], color: MAST, p: [0, 0.14, 0.1] },
      { box: [0.025, 0.5, 0.42], color: '#ffffff', p: [0.02, 0.32, -0.08], team: true },
      ...crew('character-worker', 0.06, 0.15, -0.26, 200),
      { box: [0.34, 0.02, 0.3], color: '#3f5a4a', p: [-0.3, 0.06, -0.12] },
      { box: [0.1, 0.1, 0.1], color: '#8b6a45', p: [0.13, 0.14, 0.16] },
    ],
  },
  {
    // Broad and deep for an army: two masts with full sails, cargo lashed amidships.
    id: 'unit:transport_ship',
    parts: [
      ...hull(1.95, 0.82, 0.3, 0.2),
      ...squareRig(0.32, 1.25, 0.74, 0.62, 0.24, true),
      ...squareRig(-0.3, 1.05, 0.64, 0.5, 0.24),
      ...[[-0.18, 0.02], [0.18, 0.02], [0, -0.06]].map(([x, z]): Part => ({ box: [0.2, 0.16, 0.2], color: '#8b6a45', p: [x!, 0.26, z!] })),
      { box: [0.06, 0.06, 0.06], color: '#ffd76a', p: [0, 0.72, -0.78] },
    ],
  },
  {
    // A swift war galley: one tall mast, shields along the rails, archers on deck.
    id: 'unit:archer_ship',
    parts: [
      ...hull(1.85, 0.64, 0.28, 0.2),
      ...squareRig(0.1, 1.3, 0.62, 0.6, 0.22, true),
      ...[-1, 1].flatMap((x) => [-0.42, -0.16, 0.1, 0.36].map((z): Part => ({ glb: 'mini:shield-round', p: [x * 0.33, 0.12, z], s: 0.42, ry: x * 90, team: 'roof' }))),
      ...crew('character-female-b', -0.14, 0.24, 0.42, 0, [{ glb: 'mini:weapon-bow', p: [-0.23, 0.33, 0.45], s: 0.55 }]),
      ...crew('character-female-b', 0.14, 0.24, -0.3, 20, [{ glb: 'mini:weapon-bow', p: [0.05, 0.33, -0.27], s: 0.55 }]),
      ...crew('character-female-b', 0, 0.52, -0.72, 180, [{ glb: 'mini:weapon-bow', p: [0.09, 0.61, -0.75], s: 0.55 }]),
      { glb: 'castle:flag-pennant', p: [0, 1.5, 0.1], s: 0.6, team: true },
    ],
  },
  {
    // A heavy gunship: two masts, a high stern and a battery of guns on each side.
    id: 'unit:bombard_ship',
    parts: [
      ...hull(2.15, 0.86, 0.36, 0.24),
      ...squareRig(0.34, 1.4, 0.78, 0.66, 0.3, true),
      ...squareRig(-0.34, 1.15, 0.66, 0.52, 0.3),
      ...[-1, 1].flatMap((x) => [-0.5, -0.18, 0.14, 0.46].flatMap((z): Part[] => [
        { box: [0.12, 0.1, 0.1], color: '#2b2118', p: [x * 0.43, 0.1, z] },
        { box: [0.2, 0.06, 0.06], color: '#3b3632', p: [x * 0.5, 0.12, z] },
      ])),
      { glb: 'castle:flag-banner-short', p: [0, 0.72, -1.02], ry: 90, s: 0.7, team: true },
      { glb: 'castle:flag-pennant', p: [0, 1.7, 0.34], s: 0.65, team: true },
    ],
  },
];

/** A small archers' tower at a Harbor's corner (x, z); stone and roofed at the top level. */
function harborTower(x: number, z: number, level: number, facing: number): Part[] {
  const s = 0.6;
  const parts: Part[] = [
    { glb: 'castle:tower-square-base', p: [x, 0, z], s, team: 'roof' },
    { glb: level >= 3 ? 'castle:tower-square-mid-windows' : 'castle:tower-square-mid', p: [x, 1.01 * s, z], s: s * 0.94, team: 'roof' },
    { glb: 'castle:tower-square-top', p: [x, 2.0 * s, z], s: s * 1.1, team: 'roof' },
    ...towerArcher(x, 2.0 * s + 0.03, z, facing).map((p): Part => ('glb' in p ? { ...p, s: (p.s ?? 1) * 0.75 } : p)),
  ];
  if (level >= 4) parts.push({ glb: 'castle:tower-square-top-roof', p: [x, 2.0 * s + 0.75, z], s: s * 1.15, team: 'roof' });
  return parts;
}

/**
 * The Harbor on its 3 x 3 footprint: a stone quay, a timber warehouse at the
 * back, a crane over the fish market and stacked goods. The pier out over the
 * water is drawn by the renderer toward the sea (packages/render/src/harbor.ts).
 */
function harbor(level: number): Part[] {
  const parts: Part[] = [
    { box: [2.9, 0.1, 2.9], color: '#9d927f' },
    ...room(-0.55, -0.6, 1.3, ['wall-wood-window-shutters', 'wall-wood', 'wall-wood-window-small', 'wall-wood-doorway-square-wide'], 'roof-gable', 1, 0.1),
    ...roomChimney(-0.55, -0.6, 1.3, 'roof-gable', 1, 0.1),
    { glb: 'town:stall-red', p: [0.75, 0.1, 0.7], s: 0.9, ry: 180 },
    // The crane: a post, a jib and a rope with a load.
    { box: [0.1, 1.45, 0.1], color: MAST, p: [0.85, 0.1, -0.55] },
    { box: [0.08, 0.08, 1.0], color: MAST, p: [0.85, 1.5, -0.2] },
    { box: [0.015, 0.6, 0.015], color: ROPE, p: [0.85, 0.95, 0.24] },
    { box: [0.2, 0.16, 0.2], color: '#8b6a45', p: [0.85, 0.8, 0.24] },
    ...[[-0.95, 0.8], [-0.7, 0.95], [-0.82, 0.62]].map(([x, z], i): Part => ({ box: [0.24, 0.22, 0.24], color: i === 1 ? '#7a5634' : '#8b6a45', p: [x!, 0.1 + (i === 2 ? 0.22 : 0), z!] })),
    ...[[-0.15, 0.95], [0.05, 1.05]].map(([x, z]): Part => ({ box: [0.16, 0.24, 0.16], color: '#6b4d35', p: [x!, 0.1, z!] })),
    { glb: 'town:lantern', p: [0.3, 0.1, 1.15], s: 0.5 },
    { glb: 'town:banner-red', p: [-1.25, 0.5, -0.6], s: 1.1, ry: 180, team: true },
  ];
  // Corner towers by level (content HARBOR_WORKS): two at the back, then the front ones.
  const corners: readonly (readonly [number, number, number])[] = [[-1.15, -1.15, 200], [1.15, -1.15, 160], [1.15, 1.15, 20], [-1.15, 1.15, 340]];
  const towers = level === 0 ? 0 : Math.min(4, level + 1);
  for (const [x, z, ry] of corners.slice(0, towers)) parts.push(...harborTower(x, z, level, ry));
  if (level >= 4) parts.push({ glb: 'castle:flag', p: [0, 1.9, -0.6], s: 1.1, team: true });
  return parts;
}

const HARBORS: readonly Recipe[] = [
  { id: 'building:harbor', parts: harbor(0) },
  ...[1, 2, 3, 4].map((level): Recipe => ({ id: `building:harbor:harbor_works@${level}`, parts: harbor(level) })),
];

/*
 * Siege engines and their Workshop (decision 0072). The Castle Kit's engines
 * lie along x; turned to face +z like every unit. A crew in the side's
 * colours works each one (one figure: they are drawn many times), and a coloured base shows the side from above.
 * The kit has no gun: the Siege Cannon is code-built on the kit's wheels.
 */

const TIMBER = '#7a5634';
const BRONZE = '#8a6a3a';
const IRON = '#3b3632';

/** One of an engine's crew, standing at (x, z) and facing ry degrees. */
function engineHand(x: number, z: number, ry: number): Part {
  return { glb: 'mini:character-soldier', pose: 'idle', p: [x, 0, z], s: 0.85, ry, team: 'cloth' };
}

/** A gun on a two-wheeled carriage, its muzzle toward +z. */
function siegeCannon(): Part[] {
  return [
    // The trail rests on the ground behind; the axle carries the wheels.
    { box: [0.24, 0.12, 0.9], color: TIMBER, p: [0, 0.06, -0.3] },
    { box: [0.66, 0.07, 0.08], color: IRON, p: [0, 0.2, 0.05] },
    { glb: 'town:wheel', p: [0.02, 0, 0.05], s: 0.95 },
    { glb: 'town:wheel', p: [-0.02, 0, 0.05], s: 0.95, ry: 180 },
    { box: [0.3, 0.12, 0.5], color: TIMBER, p: [0, 0.24, 0.02] },
    // The bronze barrel with its reinforcing rings, the muzzle swell and the breech.
    { box: [0.17, 0.17, 1.0], color: BRONZE, p: [0, 0.34, 0.12] },
    ...[-0.2, 0.12, 0.42].map((z): Part => ({ box: [0.21, 0.21, 0.05], color: '#6e5530', p: [0, 0.32, z] })),
    { box: [0.22, 0.22, 0.08], color: '#6e5530', p: [0, 0.31, 0.6] },
    { box: [0.1, 0.1, 0.1], color: BRONZE, p: [0, 0.37, -0.42] },
    // Shot and a powder keg by the trail; the side's colour on the carriage.
    ...[[-0.34, -0.5], [-0.42, -0.42], [-0.3, -0.38]].map(([x, z]): Part => ({ box: [0.09, 0.09, 0.09], color: '#1e1f22', p: [x!, 0, z!] })),
    { box: [0.16, 0.2, 0.16], color: '#6b4d35', p: [0.36, 0, -0.5] },
    { box: [0.32, 0.06, 0.52], color: '#ffffff', p: [0, 0.3, 0.02], team: true },
  ];
}

const ENGINES: readonly Recipe[] = [
  {
    // A roofed ram: the crew push from behind, the iron head toward the gate.
    id: 'unit:ram',
    parts: [{ disc: 0.66, color: '#ffffff', team: true }, { glb: 'castle:siege-ram', ry: -90, s: 0.74, team: 'roof' }, engineHand(0.12, -0.96, 0)],
  },
  {
    // The arm lies cocked toward the back; it throws over the crossbar at the front.
    id: 'unit:catapult',
    parts: [{ disc: 0.7, color: '#ffffff', team: true }, { glb: 'castle:siege-catapult', p: [0, 0.1, 0.12], ry: -90, s: 0.76, team: 'roof' }, engineHand(0.62, -0.36, 0)],
  },
  {
    // Tall, with the counterweight toward the front: the sling sweeps over the top toward it.
    id: 'unit:trebuchet',
    parts: [{ disc: 0.78, color: '#ffffff', team: true }, { glb: 'castle:siege-trebuchet', p: [0, 0, -0.16], ry: 90, s: 0.88, team: 'roof' }, engineHand(0.7, -0.05, 340)],
  },
  {
    id: 'unit:siege_cannon',
    parts: [{ disc: 0.66, color: '#ffffff', team: true }, ...siegeCannon(), engineHand(0.5, -0.55, 10)],
  },
];

/**
 * The Siege Workshop on its 3 x 3 footprint, one look per Siege Works level:
 * a timber shed and a yard with an engine on the stocks; then a crane over the
 * yard; then a stone forge with its chimney; then a powder store under the
 * side's flag. The shed's wide doors face the camera (+z).
 */
function siegeWorkshop(level: number): Part[] {
  const parts: Part[] = [
    { box: [2.9, 0.08, 2.9], color: '#8f7a5e' },
    ...room(-0.55, -0.55, 1.4, ['wall-wood', 'wall-wood-window-small', 'wall-wood-side', 'wall-wood-doorway-square-wide'], 'roof-gable', 1, 0.08),
    { glb: 'town:banner-red', p: [-1.27, 0.55, -0.55], s: 1.2, ry: 180, team: true },
    // An engine on the stocks, timber and spare wheels.
    { glb: 'castle:siege-ballista', p: [0.62, 0.08, 0.62], s: 0.55, ry: -60, team: 'roof' },
    { glb: 'castle:tree-log', p: [-0.95, 0.08, 0.95], s: 0.8 },
    { glb: 'castle:tree-log', p: [-0.75, 0.08, 0.95], s: 0.8 },
    { glb: 'castle:tree-log', p: [-0.85, 0.22, 0.95], s: 0.8 },
    { glb: 'town:wheel', p: [0.15, 0.08, -0.05], s: 0.9, ry: 90 },
    { glb: 'town:wheel', p: [0.15, 0.08, 0.12], s: 0.9, ry: 90 },
  ];
  if (level >= 1) {
    // A crane over the yard, with a beam on its rope.
    parts.push(
      { box: [0.1, 1.55, 0.1], color: MAST, p: [1.15, 0.08, -0.05] },
      { box: [0.08, 0.08, 0.95], color: MAST, p: [1.15, 1.6, 0.3] },
      { box: [0.08, 0.5, 0.08], color: MAST, p: [1.15, 1.2, 0.05], ry: 0 },
      { box: [0.015, 0.7, 0.015], color: ROPE, p: [1.15, 0.95, 0.7] },
      { box: [0.6, 0.08, 0.08], color: TIMBER, p: [1.1, 0.88, 0.7] },
    );
  }
  if (level >= 2) {
    // The forge: iron for the gearing and the barrels.
    parts.push(...room(0.75, -0.8, 0.85, ['wall-window-stone', 'wall', 'wall', 'wall-doorway-square'], 'roof-gable', 1, 0.08), ...roomChimney(0.75, -0.8, 0.85, 'roof-gable', 1, 0.08, 90));
    parts.push({ box: [0.2, 0.22, 0.14], color: IRON, p: [0.45, 0.08, -0.2] });
  }
  if (level >= 3) {
    // The powder store, apart from the forge, with kegs by its door; the side's flag over the yard.
    parts.push(
      ...room(-1.0, 0.98, 0.62, ['wall', 'wall', 'wall-window-small', 'wall-door'], 'roof-point', 1, 0.08),
      ...[[-0.55, 1.2], [-0.55, 1.0], [-0.38, 1.12]].map(([x, z]): Part => ({ box: [0.16, 0.2, 0.16], color: '#6b4d35', p: [x!, 0.08, z!] })),
      { glb: 'castle:flag', p: [0.05, 0.08, 1.2], s: 1.1, team: true },
    );
  }
  return parts;
}

const SIEGE_WORKSHOPS: readonly Recipe[] = [
  { id: 'building:siege_workshop', parts: siegeWorkshop(0) },
  ...[1, 2, 3].map((level): Recipe => ({ id: `building:siege_workshop:siege_works@${level}`, parts: siegeWorkshop(level) })),
];

const BUILDINGS: readonly Recipe[] = [
  ...HARBORS,
  ...SIEGE_WORKSHOPS,
  {
    id: 'building:farm',
    // Fills its 2x2 footprint. Farmers walk the furrows at x = -0.44 and +0.44 (units.ts).
    parts: [
      { box: [1.94, 0.06, 1.94], color: '#7b5a3a' },
      ...[-0.7, -0.22, 0.22, 0.7].map((x): Part => ({ box: [0.24, 0.2, 1.7], color: '#d6b84a', p: [x, 0.06, 0] })),
      ...([[0, 0.94, 1.94, 0.06], [0, -0.94, 1.94, 0.06], [0.94, 0, 0.06, 1.94], [-0.94, 0, 0.06, 1.94]] as const).map(([x, z, w, d]): Part => ({ box: [w, 0.24, d], color: '#8b6a45', p: [x, 0, z] })),
    ],
  },
  {
    id: 'building:woodcutter_camp',
    parts: [
      ...room(-0.25, -0.2, 1, WALLS_WOOD, 'roof-gable'),
      ...roomChimney(-0.25, -0.2, 1, 'roof-gable'),
      { glb: 'castle:tree-log', p: [0.6, 0, 0.45], s: 0.9 },
      { glb: 'castle:tree-log', p: [0.45, 0, 0.45], s: 0.9 },
      { glb: 'castle:tree-log', p: [0.52, 0.16, 0.45], s: 0.9 },
    ],
  },
  {
    id: 'building:mine',
    parts: [
      { glb: 'castle:rocks-large', p: [-0.1, 0, -0.1], s: 1.3 },
      { glb: 'town:poles', p: [0.45, 0, 0.45], s: 1 },
      { glb: 'town:cart', p: [0.5, 0, -0.5], s: 0.7 },
    ],
  },
  {
    id: 'building:market',
    parts: [
      { box: [2.7, 0.08, 2.7], color: '#a89a82' },
      { glb: 'town:stall-red', p: [-0.75, 0.08, -0.65], s: 1.15 },
      { glb: 'town:stall-green', p: [0.75, 0.08, -0.65], s: 1.15 },
      { glb: 'town:stall', p: [-0.75, 0.08, 0.75], s: 1.15, ry: 180, team: 'roof' },
      { glb: 'town:cart', p: [0.75, 0.08, 0.75], s: 0.9 },
    ],
  },
  {
    id: 'building:fort',
    parts: [
      ...tower(-1.05, -1.05, 1),
      ...tower(1.05, -1.05, 1),
      ...tower(-1.05, 1.05, 1),
      ...tower(1.05, 1.05, 1),
      { glb: 'castle:wall', p: [0, 0, -1.05], s: 1.1, ry: 0 },
      { glb: 'castle:wall', p: [0, 0, 1.05], s: 1.1, ry: 0 },
      { glb: 'castle:wall', p: [-1.05, 0, 0], s: 1.1, ry: 90 },
      { glb: 'castle:wall', p: [1.05, 0, 0], s: 1.1, ry: 90 },
      { glb: 'castle:flag', p: [0, 0, 0], s: 2, team: true },
    ],
  },
  {
    id: 'building:barracks',
    parts: [
      ...room(-0.45, -0.35, 1.75, WALLS_WOOD, 'roof-gable'),
      ...roomChimney(-0.45, -0.35, 1.75, 'roof-gable'),
      { glb: 'town:fence', p: [0.95, 0, 0.65], s: 1.4, ry: 90 },
      { glb: 'town:fence', p: [0.2, 0, 1.2], s: 1.4 },
      { glb: 'town:banner-red', p: [-1.1, 0.7, -0.35], s: 1.5, ry: 180, team: true },
    ],
  },
  {
    id: 'building:stable',
    parts: [
      ...room(0, -0.5, 1.6, ['wall-wood-doorway-square-wide', 'wall-wood-side', 'wall-wood', 'wall-wood-side'], 'roof-gable'),
      { glb: 'town:fence', p: [-0.9, 0, 0.8], s: 1.1, ry: 90 },
      { glb: 'town:fence', p: [0.9, 0, 0.8], s: 1.1, ry: 90 },
      { glb: 'town:fence', p: [0, 0, 1.3], s: 1.8 },
    ],
  },
  { id: 'building:tower', parts: [...tower(0, 0, 1.45), { glb: 'castle:flag', p: [0, 2.3, 0], s: 0.9, team: true }] },
  ...TOWER_PATHS,
  // The Guardhouse (content id police_station), one look per age. Its door faces +z, the camera side:
  // guards walk in and out through it (packages/render/src/watch.ts, GUARDHOUSE_DOOR).
  ...GUARDHOUSES,
];

const S = 1.25;
const POSE = 'idle';

/** A character with what it holds. Characters face +z. */
function soldier(id: string, model: string, held: readonly Part[]): Recipe {
  return { id: `unit:${id}`, parts: [BASE, { glb: `mini:${model}`, pose: POSE, s: S, team: 'cloth' }, ...held] };
}

/** The camera looks from above, where heads hide shirts: a coloured base shows the side at any zoom. */
const BASE: Part = { disc: 0.46, color: '#ffffff', team: true };

const right: readonly [number, number, number] = [-0.3, 0.3, 0.05];
const left: readonly [number, number, number] = [0.3, 0.3, 0.1];

const GUARD_SPEAR_FALLBACK: readonly Part[] = [
  { box: [0.035, 1.18, 0.035], color: '#7a5634', p: [-0.37, -0.04, 0.07] },
  { box: [0.07, 0.17, 0.025], color: '#d5dbe1', p: [-0.37, 1.14, 0.07] },
];

/** Code-built horse for the cavalry: the packs have no mounts. Faces +z, its back at y = 0.75. */
function horse(dark: boolean): Part[] {
  const coat = dark ? '#4c3a2c' : '#8a6444';
  const leg = dark ? '#3a2c22' : '#6b4d35';
  return [
    { box: [0.42, 0.42, 1.05], color: coat, p: [0, 0.42, 0] },
    { box: [0.46, 0.08, 0.62], color: '#ffffff', p: [0, 0.82, -0.05], team: true },
    { box: [0.24, 0.42, 0.28], color: coat, p: [0, 0.74, 0.5] },
    { box: [0.22, 0.2, 0.42], color: coat, p: [0, 1.02, 0.62] },
    { box: [0.08, 0.3, 0.1], color: '#2b2118', p: [0, 0.86, 0.3] },
    { box: [0.08, 0.34, 0.1], color: '#2b2118', p: [0, 0.48, -0.55] },
    ...([[-0.14, 0.38], [0.14, 0.38], [-0.14, -0.38], [0.14, -0.38]] as const).map(([x, z]): Part => ({ box: [0.13, 0.46, 0.13], color: leg, p: [x, 0, z] })),
  ];
}

function rider(id: string, model: string, dark: boolean, held: readonly Part[]): Recipe {
  return { id: `unit:${id}`, parts: [{ disc: 0.72, color: '#ffffff', team: true }, ...horse(dark), { glb: `mini:${model}`, pose: POSE, s: 0.85, p: [0, 0.72, -0.05], team: 'cloth' }, ...held] };
}

const UNITS: readonly Recipe[] = [
  soldier('citizen', 'character-worker', []),
  soldier('scout', 'character-male-c', []),
  soldier('spearman', 'character-soldier', [{ glb: 'mini:weapon-spear', p: right, s: 1.5 }]),
  soldier('archer', 'character-female-b', [{ glb: 'mini:weapon-bow', p: right, s: 1.3 }]),
  rider('light_cavalry', 'character-male-b', false, [{ glb: 'mini:weapon-spear', p: [-0.26, 1, 0.1], s: 1.2 }]),
  soldier('swordsman', 'character-knight', [{ glb: 'mini:weapon-sword', p: right, s: 1.3 }, { glb: 'mini:shield-round', p: left, s: 1.1, team: 'roof' }]),
  rider('heavy_cavalry', 'character-knight', true, [{ glb: 'mini:weapon-sword', p: [-0.26, 1.05, 0.1], s: 1.2 }, { glb: 'mini:shield-rectangle', p: [0.26, 1.05, 0.1], s: 0.9 }]),
  soldier('musketeer', 'character-soldier', [{ glb: 'mini:weapon-shooter', p: right, s: 1.5 }]),
  soldier('rebel', 'character-raider', [{ glb: 'mini:weapon-sword', p: right, s: 1 }]),
  // Officers are drawn with the guard rig below; this whole model is only its fallback.
  soldier('officer', 'character-soldier', [...GUARD_SPEAR_FALLBACK, { glb: 'mini:shield-round', p: [0.36, 0.22, 0.1], s: 0.95, team: 'roof' }]),
  ...SHIPS,
  ...ENGINES,
];

/** What a city guard wears and holds in one age (decision 0053). */
interface GuardLook {
  readonly model: string;
  /** Held in the right hand, which hangs at about (-0.37, 0.1, 0.05). */
  readonly right: readonly Part[];
  /** Held in or on the left hand, at about (0.37, 0.1, 0.05). */
  readonly left: readonly Part[];
}

/** A long, slim spear standing in the right hand: shaft, steel head and a tassel in the side's colour. */
const GUARD_SPEAR: readonly Part[] = [
  { box: [0.035, 1.18, 0.035], color: '#7a5634', p: [-0.37, -0.04, 0.07] },
  { box: [0.06, 0.05, 0.06], color: '#ffffff', p: [-0.37, 1.1, 0.07], team: true },
  { box: [0.07, 0.17, 0.025], color: '#d5dbe1', p: [-0.37, 1.14, 0.07] },
  { box: [0.03, 0.06, 0.02], color: '#d5dbe1', p: [-0.37, 1.31, 0.07] },
];

const GUARD_LOOKS: readonly GuardLook[] = [
  // Ancient: spear and round shield.
  { model: 'character-soldier', right: GUARD_SPEAR, left: [{ glb: 'mini:shield-round', p: [0.36, 0.22, 0.1], s: 0.95, team: 'roof' }] },
  // Classical: spear and a tall shield.
  { model: 'character-knight', right: GUARD_SPEAR, left: [{ glb: 'mini:shield-rectangle', p: [0.37, 0.0, 0.11], s: 1.05, team: 'roof' }] },
  // Medieval: halberd and a lantern for the night watch.
  {
    model: 'character-male-g',
    right: [...GUARD_SPEAR, { box: [0.03, 0.2, 0.15], color: '#c9ced4', p: [-0.37, 0.98, 0.15] }, { box: [0.03, 0.08, 0.06], color: '#c9ced4', p: [-0.37, 1.02, 0.0] }],
    left: [
      { box: [0.02, 0.1, 0.02], color: '#3a3530', p: [0.37, 0.0, 0.06] },
      { box: [0.13, 0.03, 0.13], color: '#2b2a28', p: [0.37, -0.03, 0.06] },
      { box: [0.1, 0.12, 0.1], color: '#ffd76a', p: [0.37, -0.15, 0.06] },
      { box: [0.13, 0.03, 0.13], color: '#2b2a28', p: [0.37, -0.18, 0.06] },
    ],
  },
  // Gunpowder: a musket with a bayonet, held upright.
  {
    model: 'character-male-c',
    right: [
      { box: [0.07, 0.3, 0.09], color: '#6b4528', p: [-0.37, 0.0, 0.06] },
      { box: [0.04, 0.6, 0.04], color: '#2f3236', p: [-0.37, 0.28, 0.07] },
      { box: [0.02, 0.18, 0.02], color: '#d5dbe1', p: [-0.37, 0.88, 0.07] },
    ],
    left: [],
  },
];

/** Rig parts of a guard. The base disc stays on the ground; the rest turn about their joints. */
export const GUARD_PARTS = ['base', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'] as const;

/** 'guard@<age>:<part>' for every age and part: a character cut at its joints so the renderer can animate it. */
function guardRecipes(): Recipe[] {
  return GUARD_LOOKS.flatMap((look, age) => {
    const glb = `mini:${look.model}`;
    const piece = (joint: Exclude<(typeof GUARD_PARTS)[number], 'base'>, held: readonly Part[] = []): Recipe => ({
      id: `guard@${age}:${joint}`,
      pivot: { glb, pose: POSE, joint, s: S },
      parts: [{ glb, pose: POSE, s: S, team: 'cloth', joints: [joint] }, ...held],
    });
    return [
      { id: `guard@${age}:base`, parts: [BASE] },
      piece('torso'),
      piece('head'),
      piece('arm-left', look.left),
      piece('arm-right', look.right),
      piece('leg-left'),
      piece('leg-right'),
    ];
  });
}

/*
 * The citizen as a rig (like the guards), so work can be acted out with arms
 * and a tool. Tools are their own parts, baked around the right arm's joint:
 * the renderer draws the one the work needs with the right arm's matrix.
 * They are held at the right hand, about (-0.37, 0.1, 0.06), pointing forward
 * (+z) while the arm hangs.
 */
const WORKER_MODEL = 'mini:character-worker';
const HAND: readonly [number, number, number] = [-0.37, 0.1, 0.06];
const HANDLE = '#7a5634';
const STEEL = '#8c9399';
const tool = (...parts: readonly Part[]): readonly Part[] => parts;
/** Each tool as boxes in the whole model's space; boxes stand on their base. */
const TOOLS: Readonly<Record<string, readonly Part[]>> = {
  // A short hammer: handle and an iron head across it.
  hammer: tool(
    { box: [0.04, 0.04, 0.34], color: HANDLE, p: [HAND[0], HAND[1] - 0.02, HAND[2] + 0.14] },
    { box: [0.12, 0.08, 0.08], color: '#3b3632', p: [HAND[0], HAND[1] - 0.04, HAND[2] + 0.31] },
  ),
  // A felling axe: long handle, a blade standing up at its end.
  axe: tool(
    { box: [0.04, 0.04, 0.6], color: HANDLE, p: [HAND[0], HAND[1] - 0.02, HAND[2] + 0.22] },
    { box: [0.03, 0.17, 0.13], color: STEEL, p: [HAND[0], HAND[1] - 0.06, HAND[2] + 0.5] },
  ),
  // A pickaxe: handle and a curved-looking iron head across its end, points up and down.
  pickaxe: tool(
    { box: [0.04, 0.04, 0.52], color: HANDLE, p: [HAND[0], HAND[1] - 0.02, HAND[2] + 0.2] },
    { box: [0.045, 0.34, 0.05], color: '#4a4f55', p: [HAND[0], HAND[1] - 0.17, HAND[2] + 0.45] },
  ),
  // A hoe: a long handle and a flat blade hanging from its end.
  hoe: tool(
    { box: [0.035, 0.035, 0.72], color: HANDLE, p: [HAND[0], HAND[1] - 0.02, HAND[2] + 0.3] },
    { box: [0.13, 0.12, 0.03], color: STEEL, p: [HAND[0], HAND[1] - 0.12, HAND[2] + 0.65] },
  ),
  // A book held open.
  book: tool(
    { box: [0.2, 0.03, 0.15], color: '#8a3a2c', p: [HAND[0] + 0.12, HAND[1] + 0.02, HAND[2] + 0.12] },
    { box: [0.18, 0.012, 0.13], color: '#efe6cf', p: [HAND[0] + 0.12, HAND[1] + 0.05, HAND[2] + 0.12] },
  ),
};

/** The tools a citizen can hold (packages/render/src/work-motion.ts TOOLS). */
export const WORKER_TOOLS = Object.keys(TOOLS);

function workerRecipes(): Recipe[] {
  const piece = (joint: Exclude<(typeof GUARD_PARTS)[number], 'base'>): Recipe => ({
    id: `worker:${joint}`,
    pivot: { glb: WORKER_MODEL, pose: POSE, joint, s: S },
    parts: [{ glb: WORKER_MODEL, pose: POSE, s: S, team: 'cloth', joints: [joint] }],
  });
  return [
    { id: 'worker:base', parts: [BASE] },
    piece('torso'),
    piece('head'),
    piece('arm-left'),
    piece('arm-right'),
    piece('leg-left'),
    piece('leg-right'),
    ...Object.entries(TOOLS).map(([name, parts]): Recipe => ({
      id: `worker:tool-${name}`,
      pivot: { glb: WORKER_MODEL, pose: POSE, joint: 'arm-right', s: S },
      parts,
    })),
  ];
}

/**
 * Scenery the terrain scatters: trees on forest tiles, rocks on mountains,
 * hills and mine sites. The renderer scales and turns each instance; these
 * sizes are the average look, about one tile wide.
 */
const NATURE: readonly Recipe[] = [
  { id: 'nature:tree-round', parts: [{ glb: 'town:tree', s: 0.62 }] },
  { id: 'nature:tree-tall', parts: [{ glb: 'town:tree-high-round', s: 0.6 }] },
  { id: 'nature:tree-crooked', parts: [{ glb: 'town:tree-crooked', s: 0.62 }] },
  { id: 'nature:pine', parts: [{ glb: 'castle:tree-large', s: 0.92 }] },
  { id: 'nature:pine-small', parts: [{ glb: 'castle:tree-small', s: 0.95 }] },
  { id: 'nature:rock-large', parts: [{ glb: 'town:rock-large', s: 0.75 }] },
  { id: 'nature:rock-wide', parts: [{ glb: 'town:rock-wide', s: 0.8 }] },
  { id: 'nature:rocks-small', parts: [{ glb: 'castle:rocks-small', s: 0.9 }] },
];

/** Markers drawn by the renderer: the rally flag of a training building (its cloth takes the side's colour). */
const PROPS: readonly Recipe[] = [
  { id: 'prop:rally-flag', parts: [{ disc: 0.32, color: '#8b6a45' }, { glb: 'castle:flag', s: 1.7, team: 'roof' }] },
];

export const GALLERY_MODELS: readonly Recipe[] = [...BUILDINGS, ...TOWNS.map(cityCentre), ...CITY_LOTS, ...ACADEMIES, ...LIBRARIES, ...CULTURE_CENTERS, ...HERO_HALLS, ...UNITS, ...HEROES, ...guardRecipes(), ...workerRecipes(), ...NATURE, ...PROPS];

/** Sounds shipped with the game: id to [pack folder prefix, file in its Audio folder]. */
export const SOUNDS: Readonly<Record<string, readonly [string, string]>> = {
  click: ['kenney_interface-sounds', 'click_002.ogg'],
  order: ['kenney_interface-sounds', 'select_002.ogg'],
  build: ['kenney_impact-sounds', 'impactWood_medium_001.ogg'],
  // Combat (decision 0048): blade swings, steel on steel and on shields, arrows striking, a body falling.
  // Bows and muskets are made in code (apps/web/src/audio.ts): the packs have no fitting sound.
  swing1: ['kenney_rpg-audio', 'knifeSlice.ogg'],
  swing2: ['kenney_rpg-audio', 'knifeSlice2.ogg'],
  swing3: ['kenney_rpg-audio', 'drawKnife2.ogg'],
  clash1: ['kenney_impact-sounds', 'impactMetal_medium_000.ogg'],
  clash2: ['kenney_impact-sounds', 'impactMetal_medium_002.ogg'],
  clash3: ['kenney_impact-sounds', 'impactPlate_medium_000.ogg'],
  clash4: ['kenney_impact-sounds', 'impactPlank_medium_000.ogg'],
  charge: ['kenney_impact-sounds', 'impactPunch_heavy_000.ogg'],
  arrowHit1: ['kenney_impact-sounds', 'impactWood_light_000.ogg'],
  arrowHit2: ['kenney_impact-sounds', 'impactSoft_medium_000.ogg'],
  fall: ['kenney_impact-sounds', 'impactSoft_heavy_001.ogg'],
  // Siege (decision 0072): a ram's blow or an engine's arm striking home, and a stone crashing into a wall.
  thump1: ['kenney_impact-sounds', 'impactWood_heavy_000.ogg'],
  thump2: ['kenney_impact-sounds', 'impactWood_heavy_002.ogg'],
  crash1: ['kenney_impact-sounds', 'impactMining_000.ogg'],
  crash2: ['kenney_impact-sounds', 'impactMining_003.ogg'],
  notice: ['kenney_interface-sounds', 'confirmation_001.ogg'],
  // A new age and a finished research are made in code (apps/web/src/audio.ts).
  war: ['kenney_impact-sounds', 'impactBell_heavy_000.ogg'],
  alarm: ['kenney_interface-sounds', 'error_004.ogg'],
  victory: ['kenney_interface-sounds', 'confirmation_003.ogg'],
  defeat: ['kenney_interface-sounds', 'error_006.ogg'],
};
