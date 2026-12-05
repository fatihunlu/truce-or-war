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
  /** Start areas: quadrant centres moved by up to `startJitter` tiles. */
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
}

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
};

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
