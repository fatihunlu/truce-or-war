/**
 * Zod schemas for content data. validateContent() checks every data table
 * at startup (Worker) and in tests, so bad data fails loudly instead of
 * producing a subtly different simulation. Engine code reads typed data;
 * adding ages, units or nations is a data change validated here.
 */
import { z } from 'zod';
import { MAP_GEN, MOVEMENT, TILE, TILE_TYPES } from './map.js';
import { FOG_INTERVAL_TICKS, TEAM_COUNT, UNIT_KINDS } from './units.js';

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, 'ids are lower_snake_case');
const translationKey = z.string().regex(/^[a-z][a-zA-Z0-9_]*(\.[a-z][a-zA-Z0-9_]*)+$/, 'keys are dotted lowerCamel/snake segments');
const posInt = z.number().int().positive();
const nonNegInt = z.number().int().nonnegative();

export const UnitKindSchema = z.object({
  id,
  nameKey: translationKey,
  speedMilli: posInt.max(20000),
  sightTiles: posInt.max(32),
});

export const TileTypeSchema = z.object({
  id,
  nameKey: translationKey,
  passable: z.boolean(),
  moveCostMilli: nonNegInt.max(65535),
});

const threshold = nonNegInt.max(65535);

export const MapGenSchema = z
  .object({
    width: posInt.multipleOf(32).max(1024),
    height: posInt.multipleOf(32).max(1024),
    starts: posInt.max(8),
    noiseCells: z.array(posInt).min(1),
    noiseWeights: z.array(posInt).min(1),
    lakeBelow: threshold,
    hillsAbove: threshold,
    mountainAbove: threshold,
    forestMoistureAbove: threshold,
    naturalMineEvery: posInt,
    mineSpacing: posInt,
    startJitter: nonNegInt,
    startClearRadius: posInt,
    resourceRadius: posInt,
    forestMin: nonNegInt,
    forestMax: nonNegInt,
    minesPerStart: nonNegInt,
    mineRingMin: posInt,
    mineRingMax: posInt,
    openMin: nonNegInt,
    fairnessMaxRatioMilli: z.number().int().min(1000),
    minStartDistance: posInt,
    maxAttempts: posInt,
  })
  .refine((m) => m.noiseCells.length === m.noiseWeights.length, 'noiseCells and noiseWeights differ in length')
  .refine((m) => m.lakeBelow < m.hillsAbove && m.hillsAbove < m.mountainAbove, 'elevation thresholds out of order')
  .refine((m) => m.forestMin <= m.forestMax, 'forestMin above forestMax')
  .refine((m) => m.startClearRadius < m.mineRingMin && m.mineRingMin <= m.mineRingMax && m.mineRingMax < m.resourceRadius, 'start radii out of order');

export const MovementSchema = z.object({
  flowGroupThreshold: posInt,
  maxAstarExpansions: posInt,
  separationMilli: posInt.max(2000),
  separationStrengthMilli: posInt.max(1000),
  flowArriveTiles: posInt,
});

function uniqueIds(list: readonly { id: string }[], what: string): void {
  const seen = new Set<string>();
  for (const item of list) {
    if (seen.has(item.id)) throw new Error(`content: duplicate ${what} id "${item.id}"`);
    seen.add(item.id);
  }
}

/** Validates every content table; throws a descriptive error on the first problem. */
export function validateContent(): void {
  z.array(UnitKindSchema).min(1).max(255).parse(UNIT_KINDS);
  uniqueIds(UNIT_KINDS, 'unit kind');
  z.array(TileTypeSchema).length(Object.keys(TILE).length).parse(TILE_TYPES);
  TILE_TYPES.forEach((t, i) => {
    if (TILE[t.id] !== i) throw new Error(`content: tile type "${t.id}" is not at index ${TILE[t.id]}`);
    if (t.passable !== t.moveCostMilli > 0) throw new Error(`content: tile "${t.id}" passable and cost disagree`);
  });
  MapGenSchema.parse(MAP_GEN);
  if (MAP_GEN.starts < TEAM_COUNT) throw new Error('content: fewer map starts than sides');
  MovementSchema.parse(MOVEMENT);
  posInt.parse(FOG_INTERVAL_TICKS);
}

/** Every translation key referenced by content, for catalog completeness checks. */
export function contentTranslationKeys(): string[] {
  return [...UNIT_KINDS.map((k) => k.nameKey), ...TILE_TYPES.map((t) => t.nameKey)];
}
