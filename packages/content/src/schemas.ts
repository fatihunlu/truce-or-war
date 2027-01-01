/**
 * Zod schemas for content data. validateContent() checks every data table
 * at startup (Worker) and in tests, so bad data fails loudly instead of
 * producing a subtly different simulation. Engine code reads typed data;
 * adding ages, units or nations is a data change validated here.
 */
import { z } from 'zod';
import { CITY_WORKS, MAX_CITY_WORKS, MAX_WORK_LEVELS, WORKS_AGE } from './city-works.js';
import { BUILDING_KINDS, ECONOMY, RESOURCES, resourceNameKey } from './economy.js';
import { DEFAULT_MAP, FORMATIONS, FORMATION_CLASS_ORDER, MAP_GEN, MAP_SIZE_BY_PLAYERS, MAP_TYPES, MOVEMENT, START_LAYOUTS, START_NEIGHBOURS, TILE, TILE_TYPES, mapGenFor } from './map.js';
import { HERO, heroDescKey, heroNameKey } from './hero.js';
import { CLERGY, MISSIONARY } from './religions.js';
import { AGES, RESEARCH, RESEARCH_FIELDS, TECHS, UNIT_CLASSES, fieldNameKey } from './research.js';
import { BATCH, NATIONS, NATION_POWER_KINDS, RELIGIONS } from './nations.js';
import { UNIT_FORMS } from './unit-forms.js';
import { DEFAULT_FORMAT, MATCH_FORMATS } from './match.js';
import { VICTORY, VICTORY_TYPES } from './victory.js';
import { GREAT_WORKS, GREAT_WORK_CHOICES, GREAT_WORK_KIND } from './great-works.js';
import { CITY_STATE, CITY_STATES } from './city-states.js';
import { COMBAT, FOG_INTERVAL_TICKS, TARGET_CLASSES, TEAM_COUNT, UNIT_KINDS } from './units.js';
import { POLICE, STABILITY } from './stability.js';
import { BUILDING_UPGRADES, UNIT_UPGRADES, buildingAge } from './upgrades.js';
import { DIFFICULTIES, DIPLOMACY } from './diplomacy.js';
import { HARBOR, SEA_TRADE, TRANSPORT } from './naval.js';
import { SIEGE } from './siege.js';
import { EXPEDITIONS, EXPEDITION_GOALS, EXPEDITION_SOLDIER, GUILD_KIND } from './expeditions.js';

/** The territory radius of a city centre: a start's Harbor must fit inside it (decision 0069). */
const CITY_TERRITORY = BUILDING_KINDS.find((k) => k.category === 'city')?.territoryRadius ?? 0;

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
  role: z.enum(['citizen', 'scout', 'military', 'police', 'fisher', 'transport', 'clergy', 'missionary']),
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
  naval: z.boolean().optional(),
  fishPerMin: posInt.max(1000).optional(),
  carry: posInt.max(40).optional(),
  splashTenths: posInt.max(80).optional(),
  splashMilli: posInt.max(1000).optional(),
  buildingsOnly: z.boolean().optional(),
  minRangeMilli: posInt.max(32000).optional(),
  flightTicks: posInt.max(200).optional(),
  deployTicks: posInt.max(1000).optional(),
  packTicks: posInt.max(1000).optional(),
  closeBonusMilli: posInt.max(3000).optional(),
  hero: z.boolean().optional(),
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
  tradePaceMilli: posInt.min(500).max(2000),
  powers: z.array(z.object({ kind: z.enum(NATION_POWER_KINDS), milli: posInt.max(1000) })).length(2).optional(),
  special: z.object({ id, nameKey: translationKey, replaces: id, age: id, last: id, stats: UnitKindSchema.pick({ hp: true, attack: true, attackTicks: true, rangeMilli: true, speedMilli: true, sightTiles: true, bonus: true, closeBonusMilli: true }).partial() }).optional(),
  religion: z.enum(RELIGIONS),
  /** The first layer must cover the whole flag. */
  flag: z.array(FlagLayerSchema).min(1).refine((f) => f[0]!.kind !== 'rect' && f[0]!.kind !== 'disc' && f[0]!.kind !== 'star', 'a flag starts with a field or stripes'),
});

export const CombatSchema = z.object({
  acquireEveryTicks: posInt.max(100),
  gridCellTiles: posInt.max(64),
  maxWaypoints: posInt.max(8),
  leashTiles: nonNegInt.max(32),
  attritionPerSecMilli: nonNegInt.max(1000),
  closeMilli: posInt.max(5000),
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
      z.object({ kind: z.literal('coast') }),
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
  age: id.optional(),
  capitalOnly: z.boolean().optional(),
  onePerSide: z.boolean().optional(),
  victory: z.literal('culture').optional(),
});

export const EconomySchema = z
  .object({
    startingStock: perResource,
    commerceLimitPerMin: perResource,
    startingPopCap: posInt,
    maxPopCap: posInt.max(255),
    startingCityLimit: posInt.max(32),
    province: z.object({ incomePerMin: perResource, perAgeMilli: nonNegInt.max(1000), commercePerMin: perResource }),
    farmsPerCity: posInt.max(255),
    minCityDistance: posInt,
    foundingReach: nonNegInt.max(32),
    cityClearing: nonNegInt.max(16),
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
    sea: z.object({ radiusMilli: posInt.max(400), depth: posInt.max(65535) }).optional(),
    ridged: z.boolean().optional(),
    naval: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('islands'), radius: posInt.max(64), shift: nonNegInt.max(32), wobble: nonNegInt.max(16), isletAbove: threshold }),
        z.object({ kind: z.literal('channels'), halfWidth: posInt.max(32), wobble: nonNegInt.max(16), bayInner: posInt.max(32), bayHalfWidth: posInt.max(8), basinRadius: posInt.max(12) }),
      ])
      .optional(),
    homeLandRadius: posInt.optional(),
    fishEvery: posInt,
    fishSpacing: posInt.max(16),
    fishPerStart: nonNegInt.max(32),
    fishReach: posInt.max(64),
    coastMaxTiles: nonNegInt.max(64),
  })
  .refine((m) => m.noiseCells.length === m.noiseWeights.length, 'noiseCells and noiseWeights differ in length')
  .refine((m) => m.lakeBelow < m.hillsAbove && m.hillsAbove < m.mountainAbove, 'elevation thresholds out of order')
  .refine((m) => m.forestMin <= m.forestMax, 'forestMin above forestMax')
  // A start may land anywhere in the forest range, so the range itself must be fair.
  .refine((m) => m.forestMax * 1000 <= m.forestMin * m.fairnessMaxRatioMilli, 'forest range wider than the fairness ratio')
  .refine((m) => m.startClearRadius < m.mineRingMin && m.mineRingMin <= m.mineRingMax && m.mineRingMax < m.resourceRadius, 'start radii out of order')
  // Mines stand on the home's own land.
  .refine((m) => m.homeLandRadius === undefined || (m.homeLandRadius > m.mineRingMax && m.homeLandRadius <= m.resourceRadius), 'home land radius out of order')
  .refine((m) => !m.naval || m.coastMaxTiles > 0, 'a naval land must bring the sea near every start')
  .refine((m) => m.coastMaxTiles <= CITY_TERRITORY - 2, 'a Harbor near the start must fit inside the city territory');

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
  const level = z.object({ hp: nonNegInt, attack: nonNegInt, armor: nonNegInt.max(50), cost: CostSchema, ticks: posInt.max(65535), catchMilli: nonNegInt.max(1000).optional(), rangeTenths: nonNegInt.max(20).optional() });
  for (const [id, levels] of Object.entries(UNIT_UPGRADES)) {
    const k = UNIT_KINDS.find((u) => u.id === id);
    if (!k || (k.role !== 'military' && k.naval !== true)) throw new Error(`content: upgrades for unknown or non-military unit "${id}"`);
    z.array(level).min(1).max(AGES.length).parse(levels);
  }
  const buildingLevel = z.object({
    cost: CostSchema, ticks: posInt.max(65535), damage: z.number().int().min(-1000).max(1000), rangeTiles: z.number().int().min(-8).max(8),
    attackTicks: z.number().int().min(-1000).max(1000), hp: nonNegInt, splashTenths: nonNegInt.max(80), splashMilli: nonNegInt.max(1000),
    bonus: z.partialRecord(z.enum(TARGET_CLASSES), nonNegInt).optional(),
    towers: nonNegInt.max(4).optional(),
    boats: nonNegInt.max(8).optional(),
    trade: nonNegInt.max(500).optional(),
    trainMilli: nonNegInt.max(500).optional(),
    priceMilli: nonNegInt.max(500).optional(),
    repairMilli: nonNegInt.max(100).optional(),
    siegeDamageMilli: nonNegInt.max(1000).optional(),
    faithMilli: nonNegInt.max(1000).optional(),
  });
  for (const [id, paths] of Object.entries(BUILDING_UPGRADES)) {
    const kind = BUILDING_KINDS.findIndex((x) => x.id === id);
    const b = BUILDING_KINDS[kind];
    if (!b) throw new Error(`content: upgrade paths for unknown building "${id}"`);
    if (paths.length < 1 || paths.length > 7) throw new Error(`content: building "${id}" needs 1-7 upgrade paths`);
    uniqueIds(paths, `upgrade path of ${id}`);
    for (const p of paths) {
      // One level per age, from the age the building opens in (decision 0072).
      z.array(buildingLevel).min(1).max(AGES.length - buildingAge(kind)).parse(p.levels);
      // A building that does not shoot cannot gain a weapon from its levels.
      if (!b.attack) {
        if (p.levels.some((l) => l.damage !== 0 || l.rangeTiles !== 0 || l.attackTicks !== 0 || l.splashTenths !== 0 || l.splashMilli !== 0 || l.bonus || l.towers)) {
          throw new Error(`content: path "${p.id}" of "${id}" arms a building that does not shoot`);
        }
        continue;
      }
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
    if (START_LAYOUTS[f.players]?.length !== f.players) throw new Error(`content: no start layout for ${f.players} sides`);
    const size = MAP_SIZE_BY_PLAYERS[f.players];
    // Fixed point math holds on maps up to 256 tiles.
    if (size === undefined || size > 256) throw new Error(`content: no map size for ${f.players} sides`);
    if (f.teams && (f.teams.length !== f.players || new Set(f.teams).size < 2)) throw new Error(`content: format "${f.id}" has bad teams`);
  }
  if (!MATCH_FORMATS.some((f) => f.id === DEFAULT_FORMAT)) throw new Error('content: default match format missing');
  uniqueIds(MAP_TYPES, 'map type');
  if (!MAP_TYPES.some((m) => m.id === DEFAULT_MAP)) throw new Error('content: default map type missing');
  for (const m of MAP_TYPES) {
    translationKey.parse(m.nameKey);
    translationKey.parse(m.descKey);
    for (const f of MATCH_FORMATS) MapGenSchema.parse(mapGenFor(m.id, f.players));
  }
  for (const [n, layout] of Object.entries(START_LAYOUTS)) {
    if (layout.length !== Number(n) || layout.some(([x, y]) => x <= 0 || y <= 0 || x >= 1000 || y >= 1000)) throw new Error(`content: bad start layout for ${n} sides`);
    if (START_NEIGHBOURS[Number(n)]?.length !== layout.length) throw new Error(`content: ${n} starts need a pair of neighbours each`);
  }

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
  validateCityStates();
  validateNaval();
  validateSiege();
  validateCityWorks();
  validateHero();
  validateGreatWorks();
  validateClergy();
}

/** Siege (decision 0072): engines are of the siege class, trained only where buildings open in a later age allow; sane reach and timings. */
function validateSiege(): void {
  for (const b of BUILDING_KINDS) {
    if (b.age !== undefined && !AGES.some((a) => a.id === b.age)) throw new Error(`content: building "${b.id}" has unknown age "${b.age}"`);
    if (b.category === 'city' && b.age !== undefined) throw new Error('content: city centres open in the first age');
    for (const u of b.trains ?? []) {
      const k = UNIT_KINDS.find((x) => x.id === u)!;
      if (AGES.findIndex((a) => a.id === k.age) < buildingAge(BUILDING_KINDS.indexOf(b))) throw new Error(`content: "${b.id}" trains "${u}" before the building opens`);
    }
  }
  for (const k of UNIT_KINDS) {
    const engine = k.unitClass === 'siege';
    const siegeOnly = k.buildingsOnly || k.minRangeMilli !== undefined || k.flightTicks !== undefined || k.deployTicks !== undefined || k.packTicks !== undefined;
    if (siegeOnly && !engine) throw new Error(`content: unit "${k.id}" has siege settings but is no engine`);
    if (!engine) continue;
    if (k.naval) throw new Error(`content: engine "${k.id}" cannot be a ship`);
    if (k.minRangeMilli !== undefined && k.minRangeMilli >= k.rangeMilli) throw new Error(`content: engine "${k.id}" has a minimum reach beyond its reach`);
    if ((k.deployTicks === undefined) !== (k.packTicks === undefined)) throw new Error(`content: engine "${k.id}" needs both set-up and pack-up times`);
    if (!BUILDING_KINDS.some((b) => b.trains?.includes(k.id))) throw new Error(`content: engine "${k.id}" is not trained anywhere`);
    if (BUILDING_KINDS.some((b) => b.trains?.includes(k.id) && b.category !== 'military')) throw new Error(`content: engine "${k.id}" is trained at a building that is not military`);
  }
  z.object({ hitTenths: posInt.max(30), repairEveryTicks: posInt.max(1200) }).parse(SIEGE);
  validateExpeditions();
}

/** Heroes (decision 0076): one kind of land soldier, trained singly in a building of the capital alone, with sane settings. */
function validateHero(): void {
  z.object({
    limit: posInt.max(4),
    auraTiles: posInt.max(16),
    auraAttackMilli: nonNegInt.max(500),
    auraArmor: nonNegInt.max(10),
    perAge: z.object({ hp: nonNegInt.max(1000), attack: nonNegInt.max(100), armor: nonNegInt.max(10) }),
  }).parse(HERO);
  const heroes = UNIT_KINDS.filter((k) => k.hero);
  if (heroes.length !== 1) throw new Error('content: exactly one hero kind');
  const k = heroes[0]!;
  if (k.role !== 'military' || k.naval || k.unitClass === 'siege' || k.unitClass === 'naval') throw new Error('content: a hero is a soldier on land');
  const halls = BUILDING_KINDS.filter((b) => b.trains?.includes(k.id));
  if (halls.length !== 1 || !halls[0]!.capitalOnly) throw new Error('content: the hero is trained in one building, of the capital only');
  for (const b of BUILDING_KINDS) if (b.capitalOnly && (b.category === 'city' || !b.needsEconomicRadius || b.perCity !== 1)) throw new Error(`content: capital building "${b.id}" belongs to a city, one each`);
  for (const n of NATIONS) if (n.batch[k.id]) throw new Error(`content: nation "${n.id}" trains heroes in batches`);
}

/** Great Works (decision 0092): one building kind that wins by Culture, and for every nation as many works as it can choose from, all different. */
function validateGreatWorks(): void {
  const kinds = BUILDING_KINDS.filter((b) => b.victory);
  if (kinds.length !== 1 || kinds[0] !== BUILDING_KINDS[GREAT_WORK_KIND]) throw new Error('content: exactly one Great Work kind');
  const k = kinds[0]!;
  if (!k.onePerSide || !k.needsEconomicRadius || k.perCity !== 1 || k.category === 'city') throw new Error('content: a Great Work belongs to a city, one per side');
  if (!(k.cost.culture && k.cost.faith)) throw new Error('content: a Great Work is paid in Culture and Faith');
  const seen = new Set<string>();
  for (const n of NATIONS) {
    const works = GREAT_WORKS[n.id];
    if (works?.length !== GREAT_WORK_CHOICES) throw new Error(`content: nation "${n.id}" needs ${GREAT_WORK_CHOICES} Great Works`);
    for (const g of works) {
      if (seen.has(g.id)) throw new Error(`content: Great Work "${g.id}" listed twice`);
      seen.add(g.id);
    }
  }
}

/** City-states (decision 0093): enough of them for the fullest match, each its own colour and power, with a value for every age. */
function validateCityStates(): void {
  uniqueIds(CITY_STATES, 'city-state');
  const most = Math.max(...MATCH_FORMATS.map((f) => f.players)) * Math.max(...CITY_STATE.perPlayer);
  if (CITY_STATES.length < most) throw new Error(`content: a match can hold ${most} city-states, there are ${CITY_STATES.length}`);
  // The renderer reads which one a city is from four bits.
  if (CITY_STATES.length > 15) throw new Error('content: at most 15 city-states');
  if (new Set(CITY_STATES.map((c) => c.color)).size !== CITY_STATES.length) throw new Error('content: two city-states share a colour');
  const powers = CITY_STATES.map((c) => (c.power.kind === 'income' ? c.power.resource : c.power.kind));
  if (new Set(powers).size !== powers.length) throw new Error('content: two city-states have the same power');
  for (const c of CITY_STATES) {
    posInt.parse(c.power.amount);
    NationSchema.shape.flag.parse(c.flag);
    if (c.power.kind === 'arsenal' && c.power.amount >= 1000) throw new Error('content: an arsenal gives ships away');
  }
  const r = CITY_STATE;
  if (!r.perPlayer.includes(r.defaultPerPlayer) || r.perPlayer[0] !== 0) throw new Error('content: bad city-state choices');
  for (const [name, list] of Object.entries({ ageTicks: r.ageTicks, guards: r.guards, towers: r.towers })) {
    if (list.length !== AGES.length) throw new Error(`content: city-state ${name} needs a value for each age`);
    list.forEach((v, i) => {
      if (i > 0 && v < list[i - 1]!) throw new Error(`content: city-state ${name} falls with age ${i}`);
    });
  }
  if (r.ageTicks[0] !== 0 || r.friendAt > 100 || r.friendShareMilli > 1000 || r.giftStanding < 1 || r.warStanding < -100) throw new Error('content: bad city-state settings');
}

/** Clergy (decision 0084): one unarmed kind, trained at the temple alone, with a value for every temple level that never falls. */
function validateClergy(): void {
  const byLevel = z.array(nonNegInt.max(200)).length(5);
  z.object({
    perTemple: posInt.max(4),
    perGrandTemple: z.object({ level: posInt.max(4), count: posInt.max(4) }),
    reachTiles: posInt.max(16),
    pulseTicks: posInt.max(1200),
    battleTiles: posInt.max(24),
    heal: byLevel,
    healInBattle: byLevel,
    auraArmor: byLevel,
  }).parse(CLERGY);
  const kinds = UNIT_KINDS.filter((k) => k.role === 'clergy');
  if (kinds.length !== 1 || kinds[0]!.attack !== 0) throw new Error('content: exactly one clergy kind, unarmed');
  const at = BUILDING_KINDS.filter((b) => b.trains?.includes(kinds[0]!.id));
  if (at.length !== 1 || at[0]!.id !== 'temple') throw new Error('content: clergy are trained at the temple alone');
  z.object({
    perTemple: posInt.max(4),
    intelLevel: posInt.max(4),
    winOverLevel: posInt.max(4),
    intelTicks: z.array(nonNegInt.max(12000)).length(5),
    back: z.object({ base: posInt.max(1000), perLevel: nonNegInt.max(500), perAgeLead: nonNegInt.max(500), freeSoldiers: nonNegInt.max(200), perSoldier: nonNegInt.max(100), soldiersMax: nonNegInt.max(1000), min: nonNegInt.max(1000), max: posInt.max(1000) }),
    relationDrop: posInt.max(100),
    winOverMilli: posInt.max(16000),
    winOverTicks: z.array(nonNegInt.max(1200)).length(5),
    guardedMilli: posInt.max(1000),
    waitTicks: posInt.max(6000),
  }).parse(MISSIONARY);
  const missionaries = UNIT_KINDS.filter((k) => k.role === 'missionary');
  if (missionaries.length !== 1 || missionaries[0]!.attack !== 0) throw new Error('content: exactly one missionary kind, unarmed');
  if (!BUILDING_KINDS.some((b) => b.id === 'temple' && b.trains?.includes(missionaries[0]!.id))) throw new Error('content: missionaries are trained at the temple');
  if (MISSIONARY.winOverLevel < MISSIONARY.intelLevel || MISSIONARY.back.min > MISSIONARY.back.max) throw new Error('content: missionary settings out of order');
  MISSIONARY.intelTicks.forEach((v, i) => {
    if (i >= MISSIONARY.intelLevel && v === 0) throw new Error('content: a missionary mission without a length');
    if (i > MISSIONARY.intelLevel && v > MISSIONARY.intelTicks[i - 1]!) throw new Error('content: missions grow longer with a better temple');
  });
  for (const list of [CLERGY.heal, CLERGY.healInBattle, CLERGY.auraArmor]) list.forEach((v, i) => {
    if (i > 0 && v < list[i - 1]!) throw new Error('content: clergy grow weaker with a better temple');
  });
  CLERGY.heal.forEach((v, i) => {
    if (v < CLERGY.healInBattle[i]!) throw new Error('content: clergy heal more in battle than out of it');
  });
  if (CLERGY.perGrandTemple.count < CLERGY.perTemple) throw new Error('content: a grand temple keeps fewer clergy');
}

/** City works (decision 0073): known resources, levels within what a city can hold and no more than one per age. */
function validateCityWorks(): void {
  const level = z.object({ outputMilli: posInt.max(1000), commerce: nonNegInt.max(1000), cost: CostSchema, ticks: posInt.max(65535) });
  if (!AGES.some((a) => a.id === WORKS_AGE)) throw new Error(`content: city works open in unknown age "${WORKS_AGE}"`);
  if (CITY_WORKS.length > MAX_CITY_WORKS) throw new Error(`content: at most ${MAX_CITY_WORKS} city works`);
  uniqueIds(CITY_WORKS, 'city work');
  const ages = AGES.length - AGES.findIndex((a) => a.id === WORKS_AGE);
  for (const k of CITY_WORKS) {
    resource.parse(k.resource);
    z.array(level).min(1).max(Math.min(MAX_WORK_LEVELS, ages)).parse(k.levels);
  }
}

/** The sea (decision 0069): ships are trained at the Harbor only, which needs the shore; sane settings. */
function validateNaval(): void {
  const harbors = BUILDING_KINDS.filter((b) => b.placement?.kind === 'coast');
  for (const k of UNIT_KINDS) {
    if (k.naval !== true) {
      if (k.fishPerMin || k.carry || k.role === 'fisher' || k.role === 'transport') throw new Error(`content: unit "${k.id}" fishes or carries but is no ship`);
      continue;
    }
    for (const b of BUILDING_KINDS) if (b.trains?.includes(k.id) && b.placement?.kind !== 'coast') throw new Error(`content: ship "${k.id}" trained away from the shore at "${b.id}"`);
    if (!harbors.some((b) => b.trains?.includes(k.id))) throw new Error(`content: ship "${k.id}" is not trained anywhere`);
    if ((k.role === 'fisher') !== (k.fishPerMin !== undefined)) throw new Error(`content: fishing boat "${k.id}" needs a catch`);
    if ((k.role === 'transport') !== (k.carry !== undefined)) throw new Error(`content: transport "${k.id}" needs a hold`);
    if (k.role === 'military' && k.unitClass !== 'naval') throw new Error(`content: warship "${k.id}" must be of the naval class`);
  }
  for (const b of harbors) {
    if (!b.trains?.length) throw new Error(`content: harbor "${b.id}" trains nothing`);
    const path = BUILDING_UPGRADES[b.id];
    if (!path || path.length !== 1) throw new Error(`content: harbor "${b.id}" needs exactly one upgrade path`);
  }
  if (HARBOR.boats < 1 || HARBOR.boatsPerShoal < 1 || HARBOR.minSeaTiles < 1 || HARBOR.fishRadiusTiles < 4 || HARBOR.stayTicks < 1) throw new Error('content: bad harbor settings');
  if (TRANSPORT.boardTiles < 1 || TRANSPORT.unloadTiles < 1) throw new Error('content: bad transport settings');
  const trade = z.object({ cost: CostSchema, ticks: posInt.max(65535), tradeMilli: nonNegInt.max(5000), commerce: nonNegInt.max(1000) });
  z.array(trade).min(1).max(AGES.length).parse(SEA_TRADE);
}

export const VictorySchema = z
  .object({
    capitalHoldTicks: posInt.max(65535),
    greatWorkHoldTicks: posInt.max(65535),
    timeLimitTicks: posInt,
    score: z.object({
      gatheredPerPoint: posInt,
      culturePerPoint: posInt,
      tilesPerPoint: posInt,
      killValuePerPoint: posInt,
      agePoints: nonNegInt,
    }),
  })
  .refine((v) => Math.max(v.capitalHoldTicks, v.greatWorkHoldTicks) < v.timeLimitTicks, 'hold timer longer than the match');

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
    if (n.powers && n.powers[0]!.kind === n.powers[1]!.kind) throw new Error(`content: nation "${n.id}" has the same power twice`);
    const sp = n.special;
    if (!sp) continue;
    const base = UNIT_KINDS.find((x) => x.id === sp.replaces);
    const from = AGES.findIndex((a) => a.id === sp.age);
    if (!base || base.role !== 'military' || base.naval || base.hero) throw new Error(`content: special unit "${sp.id}" replaces no soldier`);
    if (from < AGES.findIndex((a) => a.id === base.age)) throw new Error(`content: special unit "${sp.id}" comes before the "${base.id}" it replaces`);
    if (UNIT_KINDS.some((x) => x.id === sp.id) || NATIONS.some((x) => x !== n && x.special?.id === sp.id)) throw new Error(`content: special unit "${sp.id}" is not the only one of its name`);
  }
  validateForms();
  if (BATCH.costMilli.length !== 3 || BATCH.timeMilli.length !== 3) throw new Error('content: batch tables need sizes 1-3');
  for (const k of UNIT_KINDS) {
    if (!AGES.some((a) => a.id === k.age)) throw new Error(`content: unit "${k.id}" has unknown age "${k.age}"`);
    const fights = k.role === 'military' || k.role === 'police';
    if (fights !== (k.unitClass !== undefined)) throw new Error(`content: unit "${k.id}": soldiers and officers, and only they, need a class`);
  }
  if (STABILITY.revoltBelow >= STABILITY.calmAt) throw new Error('content: stability thresholds out of order');
  if (DIPLOMACY.proposalTicks <= 0 || DIPLOMACY.proposalCooldownTicks < DIPLOMACY.proposalTicks) throw new Error('content: a proposal must lapse before its cooldown ends');
  for (const d of Object.values(DIFFICULTIES)) if (d.siegeFromAge < 1 || d.siegeFromAge >= AGES.length || d.siegeWorkshops < 1 || d.siegeShareMilli < 0 || d.siegeShareMilli > 500) throw new Error('content: bad difficulty siege settings');
  for (const d of Object.values(DIFFICULTIES)) if (d.tradeFromTicks <= 0 || d.tradeGapTicks <= 0) throw new Error('content: bad difficulty trade settings');
  for (const d of Object.values(DIFFICULTIES)) if (d.stateFromTicks <= 0 || d.stateFriends < 0) throw new Error('content: bad difficulty city-state settings');
  for (const d of Object.values(DIFFICULTIES)) if (d.thinkEveryTicks <= 0 || d.incomeMilli <= 0 || d.scouts < 0 || d.armyPeaceMilli < 0 || d.armyWarMilli < d.armyPeaceMilli || d.armyWarMilli > 1000) throw new Error('content: bad difficulty');
  if (POLICE.tiers.length !== 3) throw new Error('content: police need three tiers');
  POLICE.tiers.forEach((tier, i) => {
    const prev = POLICE.tiers[i - 1];
    if (prev && (tier.officers <= prev.officers || tier.stability <= prev.stability)) throw new Error(`content: police tier ${i} does not improve on the last`);
  });
}

/** Expeditions (decision 0086): every trip pays off in every way, a longer one more, and only the price is Wealth. */
function validateExpeditions(): void {
  if (GUILD_KIND < 0 || UNIT_KINDS[EXPEDITION_SOLDIER]?.role !== 'military') throw new Error('content: expeditions need the Guild and a soldier');
  const trip = z.object({
    id, nameKey: translationKey, ticks: posInt.max(0xffff), wealth: posInt, lostMilli: nonNegInt.max(500), knowledge: posInt, soldiers: posInt.max(10),
    materials: CostSchema.refine((c) => Object.keys(c).length > 0 && c.wealth === undefined && c.knowledge === undefined, 'materials are Food, Timber and Metal'),
  });
  z.array(trip).min(1).max(8).parse(EXPEDITIONS.trips);
  nonNegInt.max(2000).parse(EXPEDITIONS.awayMilli);
  EXPEDITIONS.trips.forEach((t, i) => {
    const prev = EXPEDITIONS.trips[i - 1];
    if (prev && (t.ticks <= prev.ticks || t.wealth <= prev.wealth || t.knowledge <= prev.knowledge || t.soldiers <= prev.soldiers)) throw new Error(`content: expedition "${t.id}" does not go further than the last`);
  });
}

/** Forms by age (decision 0086): in order, never weaker than the last, each with a name of its own. */
function validateForms(): void {
  const names = [...Object.values(UNIT_FORMS).flatMap((fs) => fs.map((f) => f.id)), ...NATIONS.flatMap((n) => (n.special ? [n.special.last] : []))];
  if (new Set(names).size !== names.length || names.some((id) => UNIT_KINDS.some((k) => k.id === id))) throw new Error('content: two unit forms share a name');
  for (const [id, forms] of Object.entries(UNIT_FORMS)) {
    const k = UNIT_KINDS.find((x) => x.id === id);
    if (!k || k.role !== 'military' || k.hero) throw new Error(`content: forms for "${id}", which is no soldier`);
    let age = AGES.findIndex((a) => a.id === k.age);
    let last = { hp: 0, attack: 0 };
    for (const f of forms) {
      const at = AGES.findIndex((a) => a.id === f.age);
      if (at <= age || f.hp < last.hp || f.attack < last.attack) throw new Error(`content: form "${f.id}" of "${id}" is out of order`);
      age = at;
      last = f;
    }
  }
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
    ...NATION_POWER_KINDS.flatMap((k) => [`power.${k}.name`, `power.${k}.desc`]),
    ...RELIGIONS.flatMap((r) => [`religion.${r}.name`, `religion.${r}.temple`, `religion.${r}.clergy`, `religion.${r}.missionary`, ...[1, 2, 3, 4].map((n) => `religion.${r}.level${n}`)]),
    ...NATIONS.flatMap((n) => (n.special ? [n.special.nameKey, `unit.${n.special.id}.desc`, `form.${n.special.last}.name`, `form.${n.special.last}.desc`] : [])),
    ...Object.values(UNIT_FORMS).flatMap((fs) => fs.flatMap((f) => [`form.${f.id}.name`, `form.${f.id}.desc`])),
    ...Object.values(DIFFICULTIES).map((d) => d.nameKey),
    ...MATCH_FORMATS.flatMap((f) => [f.nameKey, f.descKey]),
    ...FORMATIONS.flatMap((f) => [f.nameKey, f.hintKey]),
    ...CITY_WORKS.flatMap((k) => [k.nameKey, k.descKey]),
    ...EXPEDITIONS.trips.map((x) => x.nameKey),
    ...VICTORY_TYPES.flatMap((v) => [v.nameKey, v.descKey]),
    ...Object.values(GREAT_WORKS).flatMap((works) => works.flatMap((g) => [g.nameKey, g.descKey])),
    ...CITY_STATES.flatMap((c) => [c.nameKey, c.descKey, c.powerKey]),
    ...EXPEDITION_GOALS.flatMap((g) => [`expedition.goal.${g}`]),
    ...NATIONS.flatMap((_, i) => [heroNameKey(i), heroDescKey(i)]),
    ...Object.values(BUILDING_UPGRADES).flatMap((paths) => paths.flatMap((p) => [p.nameKey, p.descKey])),
  ];
}
