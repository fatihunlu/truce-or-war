/**
 * Zod schemas for content data. validateContent() checks every data table
 * at startup (Worker) and in tests, so bad data fails loudly instead of
 * producing a subtly different simulation. Engine code reads typed data;
 * adding ages, units or nations is a data change validated here.
 */
import { z } from 'zod';
import { BUILDING_KINDS, ECONOMY, RESOURCES, resourceNameKey } from './economy.js';
import { FORMATIONS, FORMATION_CLASS_ORDER, MAP_GEN, MOVEMENT, TILE, TILE_TYPES } from './map.js';
import { AGES, RESEARCH, RESEARCH_FIELDS, TECHS, UNIT_CLASSES, fieldNameKey } from './research.js';
import { BATCH, NATIONS } from './nations.js';
import { DEFAULT_FORMAT, MATCH_FORMATS } from './match.js';
import { VICTORY } from './victory.js';
import { COMBAT, FOG_INTERVAL_TICKS, TARGET_CLASSES, TEAM_COUNT, UNIT_KINDS } from './units.js';
import { POLICE, STABILITY } from './stability.js';
import { BUILDING_UPGRADES, UNIT_UPGRADES } from './upgrades.js';
import { DIFFICULTIES, DIPLOMACY } from './diplomacy.js';

const id = z.string().regex(/^[a-z][a-z0-9_]*$/, 'ids are lower_snake_case');
const translationKey = z.string().regex(/^[a-z][a-zA-Z0-9_]*(\.[a-z][a-zA-Z0-9_]*)+$/, 'keys are dotted lowerCamel/snake segments');
const posInt = z.number().int().positive();
const nonNegInt = z.number().int().nonnegative();
const resource = z.enum(RESOURCES);

/** Whole-unit prices; resource stocks are kept in milli units, so keep prices modest. */
export const CostSchema = z.partialRecord(resource, nonNegInt.max(100000));
const perResource = z.record(resource, nonNegInt.max(1000000));

export const UnitKindSchema = z.object({
  id,
  nameKey: translationKey,
  role: z.enum(['citizen', 'scout', 'military', 'police']),
  speedMilli: posInt.max(20000),
  sightTiles: posInt.max(32),
  cost: CostSchema,
  trainTicks: posInt,
  pop: nonNegInt.max(10),
  terraceMilli: nonNegInt.max(1000),
  unitClass: z.enum(UNIT_CLASSES).optional(),
  hp: posInt.max(100000),
  attack: nonNegInt.max(10000),
  attackTicks: posInt.max(65535),
  rangeMilli: posInt.max(32000),
  bonus: z.partialRecord(z.enum(TARGET_CLASSES), nonNegInt.max(10000)),
  age: id,
  matchInfantryMilli: posInt.max(1000).optional(),
});

const color = z.string().regex(/^#[0-9a-f]{6}$/, 'flag colours are #rrggbb');
const FlagLayerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('field'), color }),
  z.object({ kind: z.literal('hstripes'), colors: z.array(color).min(2).max(13) }),
  z.object({ kind: z.literal('vstripes'), colors: z.array(color).min(2).max(13) }),
  z.object({ kind: z.literal('rect'), color, x: z.number().min(0), y: z.number().min(0), w: z.number().positive(), h: z.number().positive() }),
  z.object({ kind: z.literal('disc'), color, cx: z.number(), cy: z.number(), r: z.number().positive() }),
  z.object({ kind: z.literal('star'), color, cx: z.number(), cy: z.number(), r: z.number().positive(), turn: z.number() }),
]);

export const NationSchema = z.object({
  id,
  nameKey: translationKey,
  batch: z.record(id, z.array(z.number().int().min(1).max(3)).length(AGES.length)),
  /** The first layer must cover the whole flag. */
  flag: z.array(FlagLayerSchema).min(1).refine((f) => f[0]!.kind !== 'rect' && f[0]!.kind !== 'disc' && f[0]!.kind !== 'star', 'a flag starts with a field or stripes'),
});

export const CombatSchema = z.object({
  acquireEveryTicks: posInt.max(100),
  gridCellTiles: posInt.max(64),
  maxWaypoints: posInt.max(8),
  leashTiles: nonNegInt.max(32),
  attritionPerSecMilli: nonNegInt.max(1000),
  captureRadiusTiles: posInt.max(32),
  captureSuperiorityMilli: posInt.max(10000),
  assimilateTicks: nonNegInt.max(65535),
  capturedHpMilli: posInt.max(1000),
});

export const BuildingKindSchema = z.object({
  id,
  nameKey: translationKey,
  category: z.enum(['city', 'economy', 'civic', 'military']),
  size: posInt.max(6),
  cost: CostSchema,
  buildTicks: posInt,
  hp: posInt,
  sightTiles: posInt.max(32),
  terraceMilli: nonNegInt.max(1000),
  needsEconomicRadius: z.boolean(),
  perCity: nonNegInt,
  placement: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('forestNearby'), radius: posInt.max(10), forestTiles: posInt }),
      z.object({ kind: z.literal('mineSite') }),
    ])
    .optional(),
  workers: z.object({ max: posInt.max(20), resource, ratePerMin: posInt }).optional(),
  workersInside: z.boolean().optional(),
  passiveIncome: z.object({ resource, perMin: posInt }).optional(),
  territoryRadius: posInt.max(32).optional(),
  trains: z.array(id).optional(),
  attack: z
    .object({
      damage: posInt.max(10000),
      attackTicks: posInt.max(65535),
      rangeTiles: posInt.max(32),
      bonus: z.partialRecord(z.enum(TARGET_CLASSES), nonNegInt.max(10000)),
    })
    .optional(),
});

export const EconomySchema = z
  .object({
    startingStock: perResource,
    commerceLimitPerMin: perResource,
    startingPopCap: posInt,
    maxPopCap: posInt.max(255),
    startingCityLimit: posInt.max(32),
    farmsPerCity: posInt.max(255),
    minCityDistance: posInt,
    queueLength: posInt.max(5),
    smartIdleTicks: posInt,
    smartSearchTiles: posInt.max(64),
    maxBuilders: posInt,
    repairPerTick: posInt,
    startingUnits: z.record(id, nonNegInt.max(50)),
  })
  .refine((e) => e.startingPopCap <= e.maxPopCap, 'startingPopCap above maxPopCap');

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
  flowLeaveTiles: posInt.max(32),
  flowLeaveEveryTicks: posInt.max(20),
});

export const FormationSchema = z.object({
  id: z.string().min(1),
  nameKey: z.string().min(1),
  hintKey: z.string().min(1),
  shape: z.enum(['block', 'line', 'column']),
  maxWidth: posInt.max(32),
  spacingMilli: z.number().int().min(700).max(2000),
  rankMilli: z.number().int().min(700).max(2000),
});

const milliMod = z.number().int().min(-900).max(5000);

export const TechEffectSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('popCap'), add: posInt.max(125) }),
  z.object({ kind: z.literal('cityLimit'), add: posInt.max(8) }),
  z.object({ kind: z.literal('borderRange'), add: posInt.max(8) }),
  z.object({ kind: z.literal('farmsPerCity'), add: posInt.max(16) }),
  z.object({ kind: z.literal('commerce'), resource, add: posInt.max(10000) }),
  z.object({ kind: z.literal('commerceAll'), add: posInt.max(10000) }),
  z.object({ kind: z.literal('gatherRate'), resource, addMilli: milliMod }),
  z.object({ kind: z.literal('unitStat'), unitClass: z.enum([...UNIT_CLASSES, 'all']), stat: z.enum(['hp', 'attack', 'speed']), addMilli: milliMod }),
  z.object({ kind: z.literal('buildingHp'), addMilli: milliMod }),
  z.object({ kind: z.literal('stability'), add: z.number().int().min(-100).max(100) }),
]);

export const AgeKindSchema = z.object({
  id,
  nameKey: translationKey,
  advance: z.object({
    cost: CostSchema,
    ticks: posInt.max(65535),
    minTechs: nonNegInt,
    minFields: nonNegInt.max(RESEARCH_FIELDS.length),
    minFromPreviousAge: nonNegInt,
  }),
  effects: z.array(TechEffectSchema),
});

export const TechKindSchema = z.object({
  id,
  nameKey: translationKey,
  descKey: translationKey,
  field: z.enum(RESEARCH_FIELDS),
  age: id,
  requires: z.array(id),
  cost: CostSchema,
  ticks: posInt.max(65535),
  effects: z.array(TechEffectSchema).min(1),
});

function validateResearch(): void {
  z.array(AgeKindSchema).min(1).max(32).parse(AGES);
  uniqueIds(AGES, 'age');
  z.array(TechKindSchema).min(1).max(255).parse(TECHS);
  uniqueIds(TECHS, 'tech');
  const ageOf = new Map(AGES.map((a, i) => [a.id, i]));
  TECHS.forEach((t, i) => {
    const age = ageOf.get(t.age);
    if (age === undefined) throw new Error(`content: tech "${t.id}" has unknown age "${t.age}"`);
    for (const r of t.requires) {
      const j = TECHS.findIndex((x) => x.id === r);
      if (j < 0) throw new Error(`content: tech "${t.id}" requires unknown tech "${r}"`);
      // Prerequisites come earlier, so the graph cannot have cycles.
      if (j >= i) throw new Error(`content: tech "${t.id}" requires "${r}", which is not listed before it`);
      if (ageOf.get(TECHS[j]!.age)! > age) throw new Error(`content: tech "${t.id}" requires a tech from a later age`);
    }
  });
  AGES.forEach((a, i) => {
    if (i === 0) return;
    const available = TECHS.filter((t) => ageOf.get(t.age)! < i);
    const fields = new Set(available.map((t) => t.field));
    const previous = available.filter((t) => ageOf.get(t.age) === i - 1).length;
    if (a.advance.minTechs > available.length || a.advance.minFields > fields.size || a.advance.minFromPreviousAge > previous) {
      throw new Error(`content: age "${a.id}" cannot be reached with the techs of earlier ages`);
    }
  });
  if (!Number.isInteger(RESEARCH.slots) || RESEARCH.slots < 1 || RESEARCH.slots > 255) throw new Error('content: research slots must be 1-255');
  if (!BUILDING_KINDS.some((b) => b.id === RESEARCH.building)) throw new Error(`content: research building "${RESEARCH.building}" is missing`);
}

function uniqueIds(list: readonly { id: string }[], what: string): void {
  const seen = new Set<string>();
  for (const item of list) {
    if (seen.has(item.id)) throw new Error(`content: duplicate ${what} id "${item.id}"`);
    seen.add(item.id);
  }
}

/** Validates every content table; throws a descriptive error on the first problem. */
/** Upgrade data: known kinds, one level per age at most, sane values. */
function validateUpgrades(): void {
  const level = z.object({ hp: nonNegInt, attack: nonNegInt, armor: nonNegInt.max(50), cost: CostSchema, ticks: posInt.max(65535) });
  for (const [id, levels] of Object.entries(UNIT_UPGRADES)) {
    const k = UNIT_KINDS.find((u) => u.id === id);
    if (!k || k.role !== 'military') throw new Error(`content: upgrades for unknown or non-military unit "${id}"`);
    z.array(level).min(1).max(AGES.length).parse(levels);
  }
  const buildingLevel = z.object({
    cost: CostSchema, ticks: posInt.max(65535), damage: z.number().int().min(-1000).max(1000), rangeTiles: z.number().int().min(-8).max(8),
    attackTicks: z.number().int().min(-1000).max(1000), hp: nonNegInt, splashTenths: nonNegInt.max(80), splashMilli: nonNegInt.max(1000),
    bonus: z.partialRecord(z.enum(TARGET_CLASSES), nonNegInt).optional(),
  });
  for (const [id, paths] of Object.entries(BUILDING_UPGRADES)) {
    const b = BUILDING_KINDS.find((x) => x.id === id);
    if (!b?.attack) throw new Error(`content: upgrade paths for "${id}", which is not a building that attacks`);
    if (paths.length < 1 || paths.length > 7) throw new Error(`content: building "${id}" needs 1-7 upgrade paths`);
    uniqueIds(paths, `upgrade path of ${id}`);
    for (const p of paths) {
      z.array(buildingLevel).min(1).max(AGES.length).parse(p.levels);
      let ticks = b.attack.attackTicks;
      let range = b.attack.rangeTiles;
      for (const l of p.levels) {
        ticks += l.attackTicks;
        range += l.rangeTiles;
        if (ticks < 1 || range < 1) throw new Error(`content: path "${p.id}" of "${id}" leaves no attack`);
      }
    }
  }
}

export function validateContent(): void {
  validateUpgrades();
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
  for (const f of FORMATIONS) FormationSchema.parse(f);
  uniqueIds(FORMATIONS, 'formation');
  if (FORMATIONS.length === 0 || FORMATIONS.length > 8) throw new Error('content: 1 to 8 formations');
  for (const c of FORMATION_CLASS_ORDER) if (!UNIT_CLASSES.includes(c)) throw new Error(`content: formation class "${c}" is not a unit class`);
  posInt.parse(FOG_INTERVAL_TICKS);
  uniqueIds(MATCH_FORMATS, 'match format');
  for (const f of MATCH_FORMATS) {
    if (f.players < 2 || f.players > MAP_GEN.starts) throw new Error(`content: format "${f.id}" needs ${f.players} starts`);
    if (f.teams && (f.teams.length !== f.players || new Set(f.teams).size < 2)) throw new Error(`content: format "${f.id}" has bad teams`);
  }
  if (!MATCH_FORMATS.some((f) => f.id === DEFAULT_FORMAT)) throw new Error('content: default match format missing');

  z.array(BuildingKindSchema).min(1).max(255).parse(BUILDING_KINDS);
  uniqueIds(BUILDING_KINDS, 'building kind');
  for (const b of BUILDING_KINDS) {
    for (const u of b.trains ?? []) {
      if (!UNIT_KINDS.some((k) => k.id === u)) throw new Error(`content: building "${b.id}" trains unknown unit "${u}"`);
    }
    if (b.placement?.kind === 'mineSite' && b.workers?.resource !== 'metal') throw new Error(`content: mine-site building "${b.id}" must produce metal`);
  }
  if (!BUILDING_KINDS.some((b) => b.category === 'city' && b.territoryRadius)) throw new Error('content: no city building with territory');
  EconomySchema.parse(ECONOMY);
  for (const u of Object.keys(ECONOMY.startingUnits)) {
    if (!UNIT_KINDS.some((k) => k.id === u)) throw new Error(`content: unknown starting unit "${u}"`);
  }
  validateResearch();
  validateMilitary();
}

export const VictorySchema = z
  .object({
    capitalHoldTicks: posInt.max(65535),
    territoryShareMilli: posInt.max(1000),
    territoryHoldTicks: posInt.max(65535),
    timeLimitTicks: posInt,
    score: z.object({
      gatheredPerPoint: posInt,
      culturePerPoint: posInt,
      tilesPerPoint: posInt,
      killValuePerPoint: posInt,
      agePoints: nonNegInt,
    }),
  })
  .refine((v) => v.capitalHoldTicks < v.timeLimitTicks && v.territoryHoldTicks < v.timeLimitTicks, 'hold timers longer than the match');

function validateMilitary(): void {
  VictorySchema.parse(VICTORY);
  CombatSchema.parse(COMBAT);
  z.array(NationSchema).min(1).max(255).parse(NATIONS);
  uniqueIds(NATIONS, 'nation');
  for (const n of NATIONS) {
    for (const u of Object.keys(n.batch)) {
      const k = UNIT_KINDS.find((x) => x.id === u);
      if (!k || k.role !== 'military') throw new Error(`content: nation "${n.id}" batches non-military unit "${u}"`);
    }
  }
  if (BATCH.costMilli.length !== 3 || BATCH.timeMilli.length !== 3) throw new Error('content: batch tables need sizes 1-3');
  for (const k of UNIT_KINDS) {
    if (!AGES.some((a) => a.id === k.age)) throw new Error(`content: unit "${k.id}" has unknown age "${k.age}"`);
    const fights = k.role === 'military' || k.role === 'police';
    if (fights !== (k.unitClass !== undefined)) throw new Error(`content: unit "${k.id}": soldiers and officers, and only they, need a class`);
  }
  if (STABILITY.revoltBelow >= STABILITY.calmAt) throw new Error('content: stability thresholds out of order');
  if (DIPLOMACY.proposalTicks <= 0 || DIPLOMACY.proposalCooldownTicks < DIPLOMACY.proposalTicks) throw new Error('content: a proposal must lapse before its cooldown ends');
  for (const d of Object.values(DIFFICULTIES)) if (d.thinkEveryTicks <= 0 || d.incomeMilli <= 0 || d.scouts < 0) throw new Error('content: bad difficulty');
  if (POLICE.tiers.length !== 3) throw new Error('content: police need three tiers');
  POLICE.tiers.forEach((tier, i) => {
    const prev = POLICE.tiers[i - 1];
    if (prev && (tier.officers <= prev.officers || tier.stability <= prev.stability)) throw new Error(`content: police tier ${i} does not improve on the last`);
  });
}

/** Every translation key referenced by content, for catalog completeness checks. */
export function contentTranslationKeys(): string[] {
  return [
    ...UNIT_KINDS.map((k) => k.nameKey),
    ...TILE_TYPES.map((t) => t.nameKey),
    ...BUILDING_KINDS.map((b) => b.nameKey),
    ...RESOURCES.map(resourceNameKey),
    ...AGES.map((a) => a.nameKey),
    ...TECHS.flatMap((t) => [t.nameKey, t.descKey]),
    ...RESEARCH_FIELDS.map(fieldNameKey),
    ...NATIONS.map((n) => n.nameKey),
    ...Object.values(DIFFICULTIES).map((d) => d.nameKey),
    ...MATCH_FORMATS.flatMap((f) => [f.nameKey, f.descKey]),
    ...FORMATIONS.flatMap((f) => [f.nameKey, f.hintKey]),
    ...Object.values(BUILDING_UPGRADES).flatMap((paths) => paths.flatMap((p) => [p.nameKey, p.descKey])),
  ];
}
