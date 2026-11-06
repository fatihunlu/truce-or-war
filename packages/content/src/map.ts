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
  startClearRadius: 8,
  resourceRadius: 22,
  forestMin: 150,
  forestMax: 180,
  minesPerStart: 3,
  mineRingMin: 12,
  mineRingMax: 19,
  openMin: 1050,
  fairnessMaxRatioMilli: 1300,
  minStartDistance: 96,
  maxAttempts: 8,
};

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
}

export const MOVEMENT: MovementConfig = {
  flowGroupThreshold: 6,
  maxAstarExpansions: 30000,
  separationMilli: 650,
  separationStrengthMilli: 500,
  flowArriveTiles: 3,
};
