/**
 * Tile rules and map generation settings. All values are our own initial
 * values, tuned through generated-map checks.
 */

/** Tile type codes stored in the low 3 bits of a tile byte. Append only. */
export const TILE = {
  open: 0,
  forest: 1,
  hills: 2,
  mountain: 3,
  lake: 4,
} as const;
export type TileTypeId = keyof typeof TILE;

/** Bit flag on a tile byte: a mine can be built here. Only on hills. */
export const TILE_MINE_SITE = 1 << 3;
/** Bit flag on a tile byte: a shoal of fish, for fishing boats (decision 0069). Only on lakes. */
export const TILE_FISH = 1 << 4;
export const TILE_TYPE_MASK = 0b111;

export interface TileType {
  readonly id: TileTypeId;
  readonly nameKey: string;
  readonly passable: boolean;
  /** Movement cost in per mille of open ground (used by pathfinding). */
  readonly moveCostMilli: number;
}

/** Indexed by tile code. */
export const TILE_TYPES: readonly TileType[] = [
  { id: 'open', nameKey: 'tile.open.name', passable: true, moveCostMilli: 1000 },
  { id: 'forest', nameKey: 'tile.forest.name', passable: true, moveCostMilli: 1600 },
  { id: 'hills', nameKey: 'tile.hills.name', passable: true, moveCostMilli: 1400 },
  { id: 'mountain', nameKey: 'tile.mountain.name', passable: false, moveCostMilli: 0 },
  { id: 'lake', nameKey: 'tile.lake.name', passable: false, moveCostMilli: 0 },
];

export interface MapGenConfig {
  readonly width: number;
  readonly height: number;
  readonly starts: number;
  /** Value-noise lattice cell sizes (tiles) and integer weights per octave. */
  readonly noiseCells: readonly number[];
  readonly noiseWeights: readonly number[];
  /** Elevation and moisture thresholds on a 0..65535 scale. */
  readonly lakeBelow: number;
  readonly hillsAbove: number;
  readonly mountainAbove: number;
  readonly forestMoistureAbove: number;
  /** One natural mine site per this many hill tiles, at least `mineSpacing` apart. */
  readonly naturalMineEvery: number;
  readonly mineSpacing: number;
  /** Start areas: the START_LAYOUTS points for this many starts, moved by up to `startJitter` tiles. */
  readonly startJitter: number;
  readonly startClearRadius: number;
  /** Radius around a start in which resources are normalised and checked. */
  readonly resourceRadius: number;
  readonly forestMin: number;
  readonly forestMax: number;
  readonly minesPerStart: number;
  readonly mineRingMin: number;
  readonly mineRingMax: number;
  readonly openMin: number;
  /** Largest allowed max/min ratio (per mille) of open ground and of forest between starts on one map. */
  readonly fairnessMaxRatioMilli: number;
  readonly minStartDistance: number;
  readonly maxAttempts: number;
  /**
   * A sea in the middle of the map (decision 0068): elevation sinks by up to
   * `depth` toward the centre, within `radiusMilli` per mille of the map width.
   */
  readonly sea?: { readonly radiusMilli: number; readonly depth: number };
  /**
   * Folds the elevation into ridges (decision 0068): high along the middle
   * contour of the noise, low away from it, so mountains run in long chains
   * with passes where the chain dips.
   */
  readonly ridged?: boolean;
  /**
   * Seas the land is split by (decision 0069): every home on its own island,
   * or the land cut in two or four by channels, one part per side, each home
   * with a bay. Sides then reach each other only by ship.
   */
  readonly naval?: NavalLand;
  /** Lakes within this many tiles of a start become land (missing: the whole resource radius). */
  readonly homeLandRadius?: number;
  /** Fish shoals: one per this many open-water tiles, at least `fishSpacing` apart. */
  readonly fishEvery: number;
  readonly fishSpacing: number;
  /** Shoals each start gets within `fishReach` tiles (0 = only the natural ones). */
  readonly fishPerStart: number;
  readonly fishReach: number;
  /**
   * A Harbor must fit at every start from the first minute: on its own land,
   * its centre within this many tiles, beside the shared sea (0 = not checked).
   * At most the city's territory radius less 2, so the footprint stays inside it.
   */
  readonly coastMaxTiles: number;
}

export type NavalLand =
  /** An island around each start, centred `shift` tiles away from the map centre, of `radius` tiles give or take `wobble`; islets rise from the sea where its noise exceeds `isletAbove`. */
  | { readonly kind: 'islands'; readonly radius: number; readonly shift: number; readonly wobble: number; readonly isletAbove: number }
  /** Channels `halfWidth` (give or take `wobble`) wide between the sides' lands, and a bay from each start's coast in to `bayInner` tiles of it, ending in a basin of `basinRadius`. */
  | { readonly kind: 'channels'; readonly halfWidth: number; readonly wobble: number; readonly bayInner: number; readonly bayHalfWidth: number; readonly basinRadius: number };

export const MAP_GEN: MapGenConfig = {
  width: 256,
  height: 256,
  starts: 4,
  noiseCells: [64, 32, 16, 8],
  noiseWeights: [8, 4, 2, 1],
  lakeBelow: 20000,
  hillsAbove: 41000,
  mountainAbove: 45500,
  forestMoistureAbove: 39000,
  naturalMineEvery: 40,
  mineSpacing: 6,
  startJitter: 12,
  startClearRadius: 6,
  resourceRadius: 16,
  forestMin: 90,
  forestMax: 115,
  minesPerStart: 3,
  mineRingMin: 9,
  mineRingMax: 11,
  openMin: 520,
  fairnessMaxRatioMilli: 1300,
  minStartDistance: 96,
  maxAttempts: 8,
  fishEvery: 26,
  fishSpacing: 4,
  fishPerStart: 0,
  fishReach: 26,
  coastMaxTiles: 0,
};

/**
 * Map size, tiles per edge, by the number of sides: about the same land for
 * each side, from 192 for two sides to 256 for four (decision 0068). Fixed
 * point math holds on maps up to 256 tiles.
 */
export const MAP_SIZE_BY_PLAYERS: Readonly<Record<number, number>> = { 2: 192, 3: 224, 4: 256 };

/**
 * Start areas by side count, as [x, y] in per mille of the map's edge, in
 * side order with the human first. Two sides face each other across the
 * diagonal; three stand in a triangle; four take the quadrants, so 2 v 2
 * teammates (sides 0 and 1, 2 and 3) are neighbours.
 */
export const START_LAYOUTS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  2: [[250, 250], [750, 750]],
  3: [[250, 250], [780, 380], [380, 800]],
  4: [[250, 250], [750, 250], [250, 750], [750, 750]],
};

/** The pairs of neighbours among the starts of START_LAYOUTS, around the map; two sides are neighbours on both flanks (decision 0093). */
export const START_NEIGHBOURS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  2: [[0, 1], [0, 1]],
  3: [[0, 1], [1, 2], [2, 0]],
  4: [[0, 1], [1, 3], [3, 2], [2, 0]],
};

/** What a map type may change of MAP_GEN; size and starts follow the side count. */
export type MapTuning = Partial<
  Pick<
    MapGenConfig,
    | 'noiseCells' | 'noiseWeights' | 'lakeBelow' | 'hillsAbove' | 'mountainAbove' | 'forestMoistureAbove' | 'naturalMineEvery' | 'mineSpacing' | 'forestMin' | 'forestMax' | 'minesPerStart' | 'openMin' | 'sea' | 'ridged'
    | 'naval' | 'homeLandRadius' | 'fishPerStart' | 'coastMaxTiles'
  >
>;

export interface MapType {
  readonly id: string;
  readonly nameKey: string;
  readonly descKey: string;
  readonly tuning: MapTuning;
  /** The most city-states per player this land has room for, and where a player's second stands: between two neighbours, or on its own side where mountains or the sea lie between them (decision 0093). */
  readonly cityStates: { readonly max: 0 | 1 | 2; readonly second: 'between' | 'own' };
}

/**
 * The lands a match can be played on (decision 0068). Every start of a map
 * gets the same mine sites and forest and open ground within the fairness
 * ratio; the lands differ in how much there is and what lies between.
 */
export const MAP_TYPES: readonly MapType[] = [
  // The standard land: rolling fields, scattered woods and a few lakes.
  { id: 'heartland', nameKey: 'map.heartland.name', descKey: 'map.heartland.desc', cityStates: { max: 2, second: 'between' }, tuning: {} },
  // Deep forest everywhere: timber is plenty, metal scarce, and armies slow.
  {
    id: 'wildwood',
    nameKey: 'map.wildwood.name',
    descKey: 'map.wildwood.desc',
    cityStates: { max: 1, second: 'own' },
    tuning: { forestMoistureAbove: 31000, lakeBelow: 17000, naturalMineEvery: 70, forestMin: 150, forestMax: 185, minesPerStart: 2, openMin: 460 },
  },
  // A sea in the middle and lakes around it: the shore is the way around.
  {
    id: 'silver_sea',
    nameKey: 'map.silver_sea.name',
    descKey: 'map.silver_sea.desc',
    cityStates: { max: 2, second: 'between' },
    tuning: { sea: { radiusMilli: 290, depth: 36000 }, lakeBelow: 22000, forestMoistureAbove: 40000, forestMin: 80, forestMax: 104, openMin: 500 },
  },
  // Mountain chains with passes between the valleys: rich in metal, poor in timber, almost dry.
  {
    id: 'iron_ridges',
    nameKey: 'map.iron_ridges.name',
    descKey: 'map.iron_ridges.desc',
    cityStates: { max: 2, second: 'own' },
    tuning: { ridged: true, hillsAbove: 55500, mountainAbove: 61800, lakeBelow: 5000, forestMoistureAbove: 43500, naturalMineEvery: 48, forestMin: 56, forestMax: 72, minesPerStart: 4, openMin: 500 },
  },
  // Every home on its own island, with islets between: wars are fought at sea (decision 0069).
  {
    id: 'sapphire_isles',
    nameKey: 'map.sapphire_isles.name',
    descKey: 'map.sapphire_isles.desc',
    // Every home is an island of its own: city-states need islets made for them, which come later.
    cityStates: { max: 0, second: 'own' },
    tuning: {
      naval: { kind: 'islands', radius: 30, shift: 16, wobble: 3, isletAbove: 43500 },
      lakeBelow: 14000, forestMoistureAbove: 38000, forestMin: 80, forestMax: 104, openMin: 460, homeLandRadius: 13, fishPerStart: 6, coastMaxTiles: 14,
    },
  },
  // Wide lands cut apart by the sea, in two or in four by the number of sides; every home has a bay (decision 0069).
  {
    id: 'sundered_realms',
    nameKey: 'map.sundered_realms.name',
    descKey: 'map.sundered_realms.desc',
    cityStates: { max: 2, second: 'own' },
    tuning: {
      naval: { kind: 'channels', halfWidth: 7, wobble: 3, bayInner: 12, bayHalfWidth: 3, basinRadius: 6 },
      lakeBelow: 17000, openMin: 430, homeLandRadius: 12, fishPerStart: 5, coastMaxTiles: 14,
    },
  },
];

export const DEFAULT_MAP = 'heartland';

/** The map type with this id; a missing or unknown id gives the default. */
export function mapType(id: string | null | undefined): MapType {
  return MAP_TYPES.find((m) => m.id === id) ?? MAP_TYPES.find((m) => m.id === DEFAULT_MAP)!;
}

/** Generation settings for a map type and side count: MAP_GEN, the type's tuning, the size and the starts. */
export function mapGenFor(id: string | null | undefined, players: number): MapGenConfig {
  const size = MAP_SIZE_BY_PLAYERS[players] ?? MAP_GEN.width;
  return { ...MAP_GEN, ...mapType(id).tuning, width: size, height: size, starts: players };
}

/** City-states per player on this land: as many as asked for, up to its most (decision 0093). */
export function cityStatesPerPlayer(id: string | null | undefined, wanted: number | undefined): number {
  return Math.max(0, Math.min(mapType(id).cityStates.max, Math.trunc(wanted ?? 0) || 0));
}

/** How a land compares with the standard one: 1 less, 2 the same, 3 more. */
export type TraitLevel = 1 | 2 | 3;

export interface MapTraits {
  readonly forest: TraitLevel;
  readonly water: TraitLevel;
  readonly metal: TraitLevel;
  /** Mine sites in every home area. */
  readonly minesPerStart: number;
  /** The sides' lands are apart: armies cross by ship (decision 0069). */
  readonly naval: boolean;
}

function compare(value: number, standard: number): TraitLevel {
  return value < standard ? 1 : value > standard ? 3 : 2;
}

/** Forest, water and metal of a map type against Heartland, read from its tuning (shown on the menu). */
export function mapTraits(type: MapType): MapTraits {
  const g = { ...MAP_GEN, ...type.tuning };
  return {
    forest: compare(g.forestMin, MAP_GEN.forestMin),
    // A sea is always more water; otherwise the lake threshold decides.
    water: g.sea || g.naval ? 3 : compare(g.lakeBelow, MAP_GEN.lakeBelow),
    metal: compare(g.minesPerStart, MAP_GEN.minesPerStart),
    minesPerStart: g.minesPerStart,
    naval: g.naval !== undefined,
  };
}

/**
 * The rock face behind every mine site (decision 0046). The simulation turns
 * its core into mountain tiles, so nothing is built on it and no unit walks
 * over it; the renderer raises the mound over the same spot. Lengths are in
 * tenths of a tile: the mound's centre sits `offset` behind the site, away
 * from the nearest start, with half-extents `along` the face, `front` toward
 * the site and `back` away from it. Tiles inside `blockPercent` of that oval
 * are blocked; the tiles next to the site always stay open for the Mine.
 */
export const CRAG = {
  offsetTenths: 34,
  alongTenths: 50,
  frontTenths: 26,
  backTenths: 38,
  blockPercent: 75,
  /** Search radius around the site, in tiles. */
  reachTiles: 7,
} as const;

const CRAG_DIRECTIONS: readonly (readonly [number, number])[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/**
 * Which way a mine site's crag faces: one of eight directions (x and y in
 * -1..1), away from the nearest start; ties go to the earlier start. Without
 * starts the site index picks one. Integer only, shared by sim and render.
 */
export function cragDirection(siteX: number, siteY: number, siteIndex: number, starts: readonly { readonly x: number; readonly y: number }[]): readonly [number, number] {
  let best = -1;
  let dx = 0;
  let dy = 0;
  for (const s of starts) {
    const ex = siteX - s.x;
    const ey = siteY - s.y;
    const d = ex * ex + ey * ey;
    if (d > 0 && (best < 0 || d < best)) {
      best = d;
      dx = ex;
      dy = ey;
    }
  }
  if (best < 0) return CRAG_DIRECTIONS[siteIndex % CRAG_DIRECTIONS.length]!;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  // Within about 26.6 degrees of an axis: that axis; otherwise the diagonal.
  if (ax > 2 * ay) return [Math.sign(dx), 0];
  if (ay > 2 * ax) return [0, Math.sign(dy)];
  return [Math.sign(dx), Math.sign(dy)];
}

/**
 * Whether the tile at (px, py) from a mine site (in tiles) is part of its
 * crag's blocked core, for crag direction (ax, ay). Integer only.
 */
export function inCragCore(px: number, py: number, ax: number, ay: number): boolean {
  if (Math.max(Math.abs(px), Math.abs(py)) <= 1) return false;
  // Along the direction (v) and across it (u), in tenths of a tile; a diagonal is shortened by 1/sqrt(2).
  const scale = ax !== 0 && ay !== 0 ? 707 : 1000;
  const v = Math.trunc(((px * ax + py * ay) * scale) / 100);
  const u = Math.trunc(((py * ax - px * ay) * scale) / 100);
  const dv = v - CRAG.offsetTenths;
  const f = dv < 0 ? CRAG.frontTenths : CRAG.backTenths;
  const a = CRAG.alongTenths;
  // (u / a)^2 + (dv / f)^2 <= (blockPercent / 100)^2, without division.
  return u * u * f * f * 10000 + dv * dv * a * a * 10000 <= CRAG.blockPercent * CRAG.blockPercent * a * a * f * f;
}

/** Movement and pathfinding tuning. */
export interface MovementConfig {
  /** Groups of at least this many units share a flow field instead of running A* each. */
  readonly flowGroupThreshold: number;
  /** A* gives up after this many expansions and returns the best partial path. */
  readonly maxAstarExpansions: number;
  /** Units closer than this (per mille of a tile) push each other apart. */
  readonly separationMilli: number;
  /** Share of the overlap resolved per tick, per mille. */
  readonly separationStrengthMilli: number;
  /** Flow-field units steer straight to their own spot within this many tiles of it. */
  readonly flowArriveTiles: number;
  /**
   * Flow-field units leave the shared field for a straight walk to their own
   * spot once it is within this many tiles and in clear line of sight
   * (formation spots spread wider than flowArriveTiles; decision 0063).
   */
  readonly flowLeaveTiles: number;
  /** ...checking that line of sight once every this many ticks. */
  readonly flowLeaveEveryTicks: number;
}

export const MOVEMENT: MovementConfig = {
  flowGroupThreshold: 6,
  maxAstarExpansions: 30000,
  separationMilli: 650,
  separationStrengthMilli: 500,
  flowArriveTiles: 3,
  flowLeaveTiles: 12,
  flowLeaveEveryTicks: 4,
};

/**
 * Group formations (decision 0063): how a group ordered somewhere lines up
 * there, facing the way it marched. Index 0 is the standard one, used when
 * a command names none (the AI and old replays).
 *
 * - `block`: about twice as wide as deep, at most `maxWidth` wide.
 * - `line`: one rank up to `maxWidth` wide, more ranks beyond that.
 * - `column`: a sixth of the group per file, at most `maxWidth` files, so it
 *   is always clearly long and narrow.
 *
 * Ranks are filled front to back: infantry, ranged, cavalry, then everyone
 * else; ranks are as even as the count allows and centred.
 */
export type FormationShape = 'block' | 'line' | 'column';

export interface FormationKind {
  readonly id: string;
  readonly nameKey: string;
  readonly hintKey: string;
  readonly shape: FormationShape;
  /** Widest rank (block, line) or most files (column). */
  readonly maxWidth: number;
  /** Gap between neighbours in a rank, per mille of a tile. */
  readonly spacingMilli: number;
  /** Gap between ranks, per mille of a tile. */
  readonly rankMilli: number;
}

export const FORMATIONS: readonly FormationKind[] = [
  { id: 'standard', nameKey: 'formation.standard.name', hintKey: 'formation.standard.hint', shape: 'block', maxWidth: 16, spacingMilli: 900, rankMilli: 900 },
  { id: 'line', nameKey: 'formation.line.name', hintKey: 'formation.line.hint', shape: 'line', maxWidth: 20, spacingMilli: 900, rankMilli: 1000 },
  { id: 'column', nameKey: 'formation.column.name', hintKey: 'formation.column.hint', shape: 'column', maxWidth: 3, spacingMilli: 850, rankMilli: 900 },
];

/** Front-to-back order of unit classes in a formation; units without a class come last. */
export const FORMATION_CLASS_ORDER = ['infantry', 'ranged', 'cavalry'] as const;
