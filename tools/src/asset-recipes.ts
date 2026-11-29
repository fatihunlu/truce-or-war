/**
 * How each building and unit is assembled from the CC0 kit pieces, in tile
 * units. Every model is centred on its footprint, with its base at y = 0.
 *
 * `team` marks what takes the side's colour: true for the whole part, 'roof'
 * for the kits' blue and violet surfaces, 'cloth' for a character's shirt.
 */
export type Team = true | 'roof' | 'cloth';

export type Part =
  | {
    readonly glb: string; readonly pose?: string; readonly p?: readonly [number, number, number]; readonly ry?: number; readonly s?: number; readonly team?: Team;
    /** Keep only the triangles these joints move (a rigged character's limb, decision 0053). */
    readonly joints?: readonly string[];
  }
  | { readonly disc: number; readonly color: string; readonly p?: readonly [number, number, number]; readonly s?: number; readonly ry?: number; readonly team?: Team }
  | { readonly box: readonly [number, number, number]; readonly color: string; readonly p?: readonly [number, number, number]; readonly ry?: number; readonly s?: number; readonly team?: Team };

export interface Recipe {
  /** 'building:<id>' or 'unit:<id>' from the content tables; '<id>@<age>' is the look from that age on. */
  readonly id: string;
  readonly parts: readonly Part[];
  /**
   * A rigged part turns about this joint of a posed character, placed like a
   * part (scale `s`, offset `p`): the joint becomes the model's origin and the
   * manifest keeps where it was (`pivot`), so the renderer can turn the part.
   */
  readonly pivot?: { readonly glb: string; readonly pose?: string; readonly joint: string; readonly s?: number; readonly p?: readonly [number, number, number] };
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

const WALLS_STONE = ['wall-door', 'wall-window-stone', 'wall', 'wall-window-stone'];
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
      { glb: 'castle:flag', p: [0.3, 2.2, -0.35], s: 0.9, team: true },
      { glb: 'town:lantern', p: [-0.7, 0.08, 0.6], s: 0.5 },
      { glb: 'town:lantern', p: [0.7, 0.08, 0.6], s: 0.5 },
      { glb: 'town:banner-red', p: [0.0, 1.2, 0.2], s: 0.75, ry: 270, team: true },
    ],
  },
];

const BUILDINGS: readonly Recipe[] = [
  {
    id: 'building:city_center',
    parts: [
      { box: [2.7, 0.12, 2.7], color: '#9a9488' },
      ...tower(0, 0, 1.7),
      { glb: 'castle:flag', p: [0.9, 0.1, 0.9], s: 1.3, team: true },
    ],
  },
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
  { id: 'building:university', parts: [...room(0, 0, 2, WALLS_STONE, 'roof-high-gable', 1)] },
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
  { id: 'building:library', parts: [...room(0, 0, 1.25, ['wall-doorway-round', 'wall-window-round', 'wall-detail-cross', 'wall-window-round'], 'roof-high-point', 2)] },
  {
    id: 'building:barracks',
    parts: [
      ...room(-0.45, -0.35, 1.75, WALLS_WOOD, 'roof-gable'),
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
  {
    id: 'building:culture_center',
    parts: [
      { box: [2.7, 0.08, 2.7], color: '#c7bfb0' },
      { glb: 'town:fountain-round-detail', p: [0.5, 0.08, 0.5], s: 0.8 },
      ...room(-0.65, -0.65, 1.3, ['wall-doorway-round', 'wall-arch', 'wall-window-glass', 'wall-arch'], 'roof-high-point', 1, 0.08),
    ],
  },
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

export const GALLERY_MODELS: readonly Recipe[] = [...BUILDINGS, ...UNITS, ...guardRecipes(), ...NATURE, ...PROPS];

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
  notice: ['kenney_interface-sounds', 'confirmation_001.ogg'],
  age: ['kenney_interface-sounds', 'confirmation_002.ogg'],
  war: ['kenney_impact-sounds', 'impactBell_heavy_000.ogg'],
  alarm: ['kenney_interface-sounds', 'error_004.ogg'],
  research: ['kenney_interface-sounds', 'pluck_001.ogg'],
  victory: ['kenney_interface-sounds', 'confirmation_003.ogg'],
  defeat: ['kenney_interface-sounds', 'error_006.ogg'],
};
