/**
 * Messages shared by the simulation Worker and the main thread.
 *
 * Positions are Q16.16 fixed-point integers in tile units. Large arrays
 * travel as transferable typed arrays and are returned for reuse.
 */

/** Simulation rate. Fixed by the brief. */
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

/** Q16.16 scale. */
export const FX_SHIFT = 16;
export const FX_ONE = 1 << FX_SHIFT;

export interface MapInfo {
  readonly width: number;
  readonly height: number;
}

/* ---------------------------------------------------------------------------
 * Player commands. Humans and the AI issue exactly these; sim validates them.
 * Coordinates are Q16.16 tile units; units are entity handles.
 * ------------------------------------------------------------------------- */

/** Ticks between issuing a command and executing it (100 ms at 20 Hz). */
export const INPUT_DELAY_TICKS = 2;

export interface MoveCommand {
  readonly kind: 'move';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
  /** Append as a waypoint after the current orders instead of replacing them. */
  readonly queue?: boolean;
  /** Index into FORMATIONS for a group (decision 0063); missing = 0, the standard formation. */
  readonly formation?: number;
}

/** Moves toward a point, fighting enemies met on the way. */
export interface AttackMoveCommand {
  readonly kind: 'attackMove';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
  readonly queue?: boolean;
  readonly formation?: number;
}

/**
 * Lines the soldiers among `units` up in another formation (decision 0063):
 * a group on the march re-forms toward where it is going, a standing one
 * where it stands, keeping its facing. Citizens and scouts are left alone.
 */
export interface FormationCommand {
  readonly kind: 'formation';
  readonly units: readonly number[];
  /** Index into FORMATIONS. */
  readonly formation: number;
}

/** Attacks one unit or building of a side at war with the issuer. */
export interface AttackCommand {
  readonly kind: 'attack';
  readonly units: readonly number[];
  readonly target: number;
}

/** Removes an own building. An unfinished one refunds its base price; a finished one refunds nothing. */
export interface DemolishCommand {
  readonly kind: 'demolish';
  readonly units: readonly number[];
  readonly target: number;
}

/** Scouts: explore unexplored land on their own until given another order. */
/** Sends missionaries away to gather intelligence on another side (decision 0084). */
export interface GatherIntelCommand {
  readonly kind: 'gatherIntel';
  readonly units: readonly number[];
  /** The side to learn about. */
  readonly target: number;
}

/** Sends missionaries to win an enemy soldier over (decision 0084). */
export interface WinOverCommand {
  readonly kind: 'winOver';
  readonly units: readonly number[];
  /** The soldier's handle. */
  readonly target: number;
}

export interface ExploreCommand {
  readonly kind: 'explore';
  readonly units: readonly number[];
}

/** Declares war on another side. Matches start Neutral; attacks need war. */
export interface DeclareWarCommand {
  readonly kind: 'declareWar';
  readonly units: readonly number[];
  readonly target: number;
}

/** Sends a city-state a gift of Wealth, which raises the side's standing with it (decision 0093). */
export interface SendGiftCommand {
  readonly kind: 'sendGift';
  readonly units: readonly number[];
  /** The city-state's side. */
  readonly target: number;
}

export interface StopCommand {
  readonly kind: 'stop';
  readonly units: readonly number[];
}

/** Soldiers stand their ground (decision 0091): they strike what comes within reach and never go after it. Anyone unarmed just stops. */
export interface HoldCommand {
  readonly kind: 'hold';
  readonly units: readonly number[];
}

/** Soldiers march back and forth between where they stand and a point, fighting what they meet (decision 0091). Anyone unarmed stays. */
export interface PatrolCommand {
  readonly kind: 'patrol';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
  readonly formation?: number;
}

/** Places a building foundation (footprint origin in tiles) and sends builders. */
export interface BuildCommand {
  readonly kind: 'build';
  /** Building kind index in content BUILDING_KINDS. */
  readonly building: number;
  readonly tileX: number;
  readonly tileY: number;
  readonly units: readonly number[];
  /** A Great Work: which of the nation's it is (its place in content GREAT_WORKS; decision 0092). Missing = the first. */
  readonly choice?: number;
}

/** Sends citizens to a building: they construct, repair or work there as it needs. */
export interface WorkCommand {
  readonly kind: 'work';
  readonly units: readonly number[];
  readonly target: number;
}

/** Queues units at a building. */
export interface TrainCommand {
  readonly kind: 'train';
  readonly units: readonly number[];
  readonly building: number;
  /** Unit kind index in content UNIT_KINDS. */
  readonly unit: number;
  readonly count: number;
}

/** Removes a queue entry (0 = the one in progress) and refunds its base cost. */
export interface CancelTrainCommand {
  readonly kind: 'cancelTrain';
  readonly units: readonly number[];
  readonly building: number;
  readonly index: number;
}

/** Turns smart citizens (idle citizens find work on their own) on or off for the issuing side. */
export interface SetSmartCitizensCommand {
  readonly kind: 'setSmartCitizens';
  readonly units: readonly number[];
  readonly enabled: boolean;
}

/** Starts researching a tech (content TECHS index) at an own Library. */
export interface ResearchCommand {
  readonly kind: 'research';
  readonly units: readonly number[];
  readonly building: number;
  readonly tech: number;
}

/** Cancels the research at an own Library and refunds it (building 0: all of the side's research). */
export interface CancelResearchCommand {
  readonly kind: 'cancelResearch';
  readonly units: readonly number[];
  readonly building: number;
}

/** Starts advancing the side to the next age. */
export interface AdvanceAgeCommand {
  readonly kind: 'advanceAge';
  readonly units: readonly number[];
}

/** Cancels the age advance in progress and refunds it. */
export interface CancelAdvanceCommand {
  readonly kind: 'cancelAdvance';
  readonly units: readonly number[];
}

/** Starts upgrading an own Police Station to its next tier. */
export interface UpgradePoliceCommand {
  readonly kind: 'upgradePolice';
  readonly units: readonly number[];
  readonly building: number;
}

/** Starts the side's next level of a unit kind at an own building that trains it (decision 0050). */
export interface UpgradeUnitCommand {
  readonly kind: 'upgradeUnit';
  readonly units: readonly number[];
  readonly building: number;
  /** Unit kind (content UNIT_KINDS index). */
  readonly unit: number;
}

/** Cancels the level of a unit kind in progress and refunds it. */
export interface CancelUnitUpgradeCommand {
  readonly kind: 'cancelUnitUpgrade';
  readonly units: readonly number[];
  readonly unit: number;
}

/** Starts the next level of an upgrade path on an own building (decision 0051); the first level picks the path for good. */
export interface UpgradeBuildingCommand {
  readonly kind: 'upgradeBuilding';
  readonly units: readonly number[];
  readonly building: number;
  /** Path index among the building kind's paths (content BUILDING_UPGRADES). */
  readonly path: number;
}

/** Cancels the building's level in progress and refunds it. */
export interface CancelBuildingUpgradeCommand {
  readonly kind: 'cancelBuildingUpgrade';
  readonly units: readonly number[];
  readonly building: number;
}

/** Sends own land units to board an own transport ship (decision 0069). */
export interface BoardCommand {
  readonly kind: 'board';
  readonly units: readonly number[];
  readonly target: number;
}

/** Sails own transports to a shore point and lands their cargo there (Q16.16). */
export interface UnloadCommand {
  readonly kind: 'unload';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
}

/** Starts the side's next Sea Trade level at an own Harbor; one level serves every Harbor. */
export interface UpgradeSeaTradeCommand {
  readonly kind: 'upgradeSeaTrade';
  readonly units: readonly number[];
  readonly building: number;
}

export interface CancelSeaTradeCommand {
  readonly kind: 'cancelSeaTrade';
  readonly units: readonly number[];
}

/** Sends a party out from an own Explorers' Guild (decision 0086): content EXPEDITION_GOALS and EXPEDITIONS.trips indices. */
export interface SendExpeditionCommand {
  readonly kind: 'sendExpedition';
  readonly units: readonly number[];
  readonly building: number;
  readonly goal: number;
  readonly trip: number;
}

/** Starts the next level of a city work (content CITY_WORKS index), or queues it behind the one being built, at an own City Center (decision 0073). */
export interface UpgradeCityWorkCommand {
  readonly kind: 'upgradeCityWork';
  readonly units: readonly number[];
  readonly building: number;
  readonly work: number;
}

/** Stops a city work in progress at an own City Center, or takes it off the queue, and refunds it. */
export interface CancelCityWorkCommand {
  readonly kind: 'cancelCityWork';
  readonly units: readonly number[];
  readonly building: number;
  readonly work: number;
}

/** Offers peace, an alliance or a trade pact to another side. */
export interface ProposeCommand {
  readonly kind: 'propose';
  readonly units: readonly number[];
  readonly target: number;
  readonly proposal: 'peace' | 'alliance' | 'trade';
}

/** Answers the offer `target` made to the issuer. */
export interface RespondProposalCommand {
  readonly kind: 'respondProposal';
  readonly units: readonly number[];
  readonly target: number;
  readonly accept: boolean;
  /** Why (content ANSWER_REASONS); the AI uses this to explain itself. */
  readonly reason?: 'accepted' | 'refused' | 'noAnswer' | 'lowTrust' | 'tooStrong' | 'tooWeak' | 'noBenefit';
}

/** Ends an alliance. Costs trust with every side. */
export interface BreakAllianceCommand {
  readonly kind: 'breakAlliance';
  readonly units: readonly number[];
  readonly target: number;
}

export interface CancelTradeCommand {
  readonly kind: 'cancelTrade';
  readonly units: readonly number[];
  readonly target: number;
}

/**
 * Sets where units trained at an own building go when they come out: a ground
 * point, or an own building (`target`), where citizens start working. x = y = 0
 * clears it, and the units stay by the building.
 */
export interface SetRallyCommand {
  readonly kind: 'setRally';
  readonly units: readonly number[];
  readonly building: number;
  readonly x: number;
  readonly y: number;
  /** An own building at the rally point (0 = ground). */
  readonly target: number;
}

export type Command =
  | SetRallyCommand
  | MoveCommand
  | StopCommand
  | HoldCommand
  | PatrolCommand
  | BuildCommand
  | WorkCommand
  | TrainCommand
  | CancelTrainCommand
  | SetSmartCitizensCommand
  | ResearchCommand
  | CancelResearchCommand
  | AdvanceAgeCommand
  | CancelAdvanceCommand
  | AttackMoveCommand
  | AttackCommand
  | DeclareWarCommand
  | SendGiftCommand
  | DemolishCommand
  | ExploreCommand
  | GatherIntelCommand
  | WinOverCommand
  | UpgradePoliceCommand
  | ProposeCommand
  | RespondProposalCommand
  | BreakAllianceCommand
  | CancelTradeCommand
  | UpgradeUnitCommand
  | CancelUnitUpgradeCommand
  | UpgradeBuildingCommand
  | CancelBuildingUpgradeCommand
  | FormationCommand
  | BoardCommand
  | UnloadCommand
  | UpgradeSeaTradeCommand
  | CancelSeaTradeCommand
  | UpgradeCityWorkCommand
  | CancelCityWorkCommand
  | SendExpeditionCommand;

/** A command bound to its execution slot. Processing order: tick, player, seq. */
export interface ScheduledCommand {
  readonly tick: number;
  readonly player: number;
  readonly seq: number;
  readonly command: Command;
}

/* ---------------------------------------------------------------------------
 * Render snapshot layout: ENT_STRIDE int32 per entity slot.
 *   [handle, x, y, meta, extra, works]   handle 0 = empty slot or hidden by fog
 *   meta = owner | kind << 8 | flags << 16
 *   extra = hit points per mille | owner's age << 10 | attacking << 13 | police tier << 14 | police on duty << 16
 *           | engaged << 17 | target distance in quarter tiles << 18 (6 bits) | remembered << 24
 *           | upgrade path + 1 << 25 (3 bits) | upgrade level << 28 (3 bits)   (buildings with paths)
 *   works = a city centre's city works (decision 0073, see packWorks); 0 for everything else
 *   For units the age field holds the unit kind's upgrade level instead, and the upgrade level's bits their
 *   side's age: a soldier's gear follows the one, its dress the other (decision 0086).
 * Slots keep their index between snapshots, so the renderer interpolates
 * slot i when its handle is unchanged.
 * ------------------------------------------------------------------------- */

export const ENT_STRIDE = 6;
export const ENT_HANDLE = 0;
export const ENT_X = 1;
export const ENT_Y = 2;
export const ENT_META = 3;
export const ENT_EXTRA = 4;
export const ENT_WORKS = 5;
/** The same word for a unit of the viewer's own side (of any side with all revealed): a standing order it keeps to (decision 0091); 0 = none. */
export const UNIT_HOLDS = 1;
export const UNIT_PATROLS = 2;

/*
 * City works as the renderer draws them (decision 0073): two bits per work
 * (its look: 0 = not built, 1-3 = levels 1, 2 and 3 or more), for the first
 * 12, and above them the work in progress + 1 (four bits).
 */
const WORKS_NOW_SHIFT = 24;

/** `level` gives a work's levels, `now` is the work in progress (-1 = none). */
export function packWorks(count: number, level: (work: number) => number, now: number): number {
  let out = ((now + 1) & 15) << WORKS_NOW_SHIFT;
  for (let k = 0; k < Math.min(12, count); k++) out |= Math.min(3, level(k)) << (k * 2);
  return out;
}

/** The look of a city's work: 0 when it is not built. */
export function worksLook(works: number, work: number): number {
  return work < 12 ? (works >>> (work * 2)) & 3 : 0;
}

/** The work in progress at a city, or -1. */
export function worksNow(works: number): number {
  return ((works >>> WORKS_NOW_SHIFT) & 15) - 1;
}

/* The last four bits of a City Center's word: which city-state it was founded as + 1 (decision 0093), whoever holds it now. */
const CITY_STATE_SHIFT = 28;

export function withCityState(works: number, kind: number): number {
  return works | (((kind + 1) & 15) << CITY_STATE_SHIFT);
}

/** Which city-state a city was founded as (content CITY_STATES index), or -1. */
export function cityStateOf(works: number): number {
  return ((works >>> CITY_STATE_SHIFT) & 15) - 1;
}

/*
 * A Great Work as the renderer draws it, in the same word (decision 0092):
 * which of its nation's three it is + 1 (two bits), how far it is built and
 * how long it has stood of what it needs (both 0-1000, ten bits each).
 */
const GREAT_BUILT_SHIFT = 2;
const GREAT_STOOD_SHIFT = 12;

export function packGreatWork(choice: number, builtMilli: number, stoodMilli: number): number {
  return ((choice + 1) & 3) | ((Math.min(1000, Math.max(0, builtMilli)) & 0x3ff) << GREAT_BUILT_SHIFT) | ((Math.min(1000, Math.max(0, stoodMilli)) & 0x3ff) << GREAT_STOOD_SHIFT);
}

/** Which of its nation's Great Works it is, or -1 for a building that is none. */
export function greatWorkChoice(word: number): number {
  return (word & 3) - 1;
}

export function greatWorkBuilt(word: number): number {
  return (word >>> GREAT_BUILT_SHIFT) & 0x3ff;
}

export function greatWorkStood(word: number): number {
  return (word >>> GREAT_STOOD_SHIFT) & 0x3ff;
}

const EXTRA_AGE_SHIFT = 10;
const EXTRA_ATTACK_BIT = 1 << 13;

const EXTRA_POLICE_SHIFT = 14;
const EXTRA_POLICE_ACTIVE_BIT = 1 << 16;

export function packExtra(hpMilli: number, age: number, attacking: boolean, policeTier = 0, policeActive = false): number {
  return (Math.min(1000, Math.max(0, hpMilli)) & 0x3ff) | ((age & 7) << EXTRA_AGE_SHIFT) | (attacking ? EXTRA_ATTACK_BIT : 0) | ((policeTier & 3) << EXTRA_POLICE_SHIFT) | (policeActive ? EXTRA_POLICE_ACTIVE_BIT : 0);
}

/** Police Station or city centre: the station's tier, 1-3 (0 = no station). */
export function extraPoliceTier(extra: number): number {
  return (extra >>> EXTRA_POLICE_SHIFT) & 3;
}

/** Police Station: officers are on duty as real units, so no cosmetic patrol is drawn. */
export function extraPoliceActive(extra: number): boolean {
  return (extra & EXTRA_POLICE_ACTIVE_BIT) !== 0;
}

/** Unit: its nation's special unit (decision 0083). Shares the bit only a Police Station uses. */
export function withSpecial(extra: number): number {
  return extra | EXTRA_POLICE_ACTIVE_BIT;
}

export function extraSpecial(extra: number): boolean {
  return (extra & EXTRA_POLICE_ACTIVE_BIT) !== 0;
}

/** Hit points as a share of full, per mille. */
export function extraHpMilli(extra: number): number {
  return extra & 0x3ff;
}

/** The owner's age index (unit looks change with age). */
export function extraAge(extra: number): number {
  return (extra >>> EXTRA_AGE_SHIFT) & 7;
}

/** True during the moment a unit or building strikes (attack animation; facing points at the target). */
export function extraAttacking(extra: number): boolean {
  return (extra & EXTRA_ATTACK_BIT) !== 0;
}

const EXTRA_ENGAGED_BIT = 1 << 17;
const EXTRA_DIST_SHIFT = 18;
const EXTRA_DIST_MASK = 0x3f;
const EXTRA_REMEMBERED_BIT = 1 << 24;

/**
 * Adds combat view data to an extra word: `engaged` while the unit or
 * building holds a target in reach (facing points at it), and the distance to
 * it in whole quarter tiles (up to 63, 15.75 tiles). Cosmetic only.
 */
export function withCombat(extra: number, engaged: boolean, quarterTiles: number): number {
  if (!engaged) return extra;
  const q = Math.min(EXTRA_DIST_MASK, Math.max(0, quarterTiles | 0));
  return extra | EXTRA_ENGAGED_BIT | (q << EXTRA_DIST_SHIFT);
}

/** Holding a target in reach, between strikes too. */
export function extraEngaged(extra: number): boolean {
  return (extra & EXTRA_ENGAGED_BIT) !== 0;
}

/** Distance to the target in tiles while engaged (0 otherwise). */
export function extraTargetDistance(extra: number): number {
  return ((extra >>> EXTRA_DIST_SHIFT) & EXTRA_DIST_MASK) / 4;
}

/**
 * A building out of sight, drawn as the player last saw it (fog memory,
 * decision 0047): no strike or combat state, and it cannot be picked.
 */
export function rememberedExtra(extra: number): number {
  return (extra & ~(EXTRA_ATTACK_BIT | EXTRA_ENGAGED_BIT | (EXTRA_DIST_MASK << EXTRA_DIST_SHIFT))) | EXTRA_REMEMBERED_BIT;
}

export function extraRemembered(extra: number): boolean {
  return (extra & EXTRA_REMEMBERED_BIT) !== 0;
}

/**
 * A transport's cargo (units aboard, up to 63) in the distance bits, which
 * an unarmed ship never uses (decision 0069).
 */
export function withCargo(extra: number, cargo: number): number {
  return extra | (Math.min(EXTRA_DIST_MASK, Math.max(0, cargo | 0)) << EXTRA_DIST_SHIFT);
}

export function extraCargo(extra: number): number {
  return (extra >>> EXTRA_DIST_SHIFT) & EXTRA_DIST_MASK;
}

const EXTRA_PATH_SHIFT = 25;
const EXTRA_LEVEL_SHIFT = 28;

/** Adds a building's upgrade path (index, -1 for none) and level (decision 0051), for its look. */
export function withUpgrade(extra: number, path: number, level: number): number {
  return extra | (((path + 1) & 7) << EXTRA_PATH_SHIFT) | ((level & 7) << EXTRA_LEVEL_SHIFT);
}

/** A building's upgrade path index, -1 before its first level. */
export function extraPath(extra: number): number {
  return ((extra >>> EXTRA_PATH_SHIFT) & 7) - 1;
}

export function extraLevel(extra: number): number {
  return (extra >>> EXTRA_LEVEL_SHIFT) & 7;
}

/** Adds the age of a unit's side, which its dress follows (decision 0086), in the bits buildings keep their level in. */
export function withDress(extra: number, age: number): number {
  return extra | ((age & 7) << EXTRA_LEVEL_SHIFT);
}

/** The age of a unit's side. */
export function extraDress(extra: number): number {
  return extraLevel(extra);
}

/** Siege engine set-up (decision 0072), for units only: they use the bits buildings keep their path in. */
export const DEPLOY_PACKED = 0;
export const DEPLOY_SETTING_UP = 1;
export const DEPLOY_SET_UP = 2;
export const DEPLOY_PACKING = 3;

export function withDeploy(extra: number, state: number): number {
  return extra | ((state & 3) << EXTRA_PATH_SHIFT);
}

/** A unit's set-up state (DEPLOY_*). */
export function extraDeploy(extra: number): number {
  return (extra >>> EXTRA_PATH_SHIFT) & 3;
}
export const META_OWNER_MASK = 0xff;
export const META_KIND_SHIFT = 8;
export const META_KIND_MASK = 0xff;
export const META_FLAG_SHIFT = 16;
export const META_FLAG_MOVING = 1;
/** The entity is a building; its kind indexes BUILDING_KINDS. */
export const META_FLAG_BUILDING = 2;
/** A building still under construction. */
export const META_FLAG_CONSTRUCTING = 4;
export const META_FLAG_CAPITAL = 8;
/** A citizen at work at its spot (cosmetic animation only). */
export const META_FLAG_WORKING = 16;
/** Work type in flag bits 5-7 and facing toward the work in bits 8-15 (1/256 turns, 0 = +x). */
export const META_WORK_SHIFT = 5;
export const META_FACING_SHIFT = 8;
export const WORK_BUILD = 1;
export const WORK_FARM = 2;
export const WORK_CHOP = 3;
export const WORK_MINE = 4;
export const WORK_STUDY = 5;
/** Working inside a building: the unit is not drawn and cannot be clicked. */
export const WORK_INSIDE = 6;
/**
 * Without the working flag: standing in formation (decision 0063), facing
 * the formation's way in the facing bits.
 */
export const WORK_FORMATION = 7;
/** A fishing boat at its shoal (decision 0069): ships use the farm work type for their nets. */
export const WORK_FISH = WORK_FARM;

export function metaFlags(meta: number): number {
  return meta >>> META_FLAG_SHIFT;
}

export function metaWork(meta: number): number {
  return (metaFlags(meta) >>> META_WORK_SHIFT) & 7;
}

/** Facing toward the work, in radians (0 = +x, increasing toward +y). */
export function metaFacing(meta: number): number {
  return (((metaFlags(meta) >>> META_FACING_SHIFT) & 0xff) / 256) * 2 * Math.PI;
}

/** Standing still in formation; metaFacing() is the formation's facing. */
export function metaInFormation(meta: number): boolean {
  const flags = metaFlags(meta);
  return (flags & (META_FLAG_WORKING | META_FLAG_MOVING)) === 0 && ((flags >>> META_WORK_SHIFT) & 7) === WORK_FORMATION;
}

export function metaInside(meta: number): boolean {
  return (metaFlags(meta) & META_FLAG_WORKING) !== 0 && metaWork(meta) === WORK_INSIDE;
}

export function packMeta(owner: number, kind: number, flags: number): number {
  return (owner & META_OWNER_MASK) | ((kind & META_KIND_MASK) << META_KIND_SHIFT) | ((flags & 0xffff) << META_FLAG_SHIFT);
}

export function metaOwner(meta: number): number {
  return meta & META_OWNER_MASK;
}

export function metaKind(meta: number): number {
  return (meta >>> META_KIND_SHIFT) & META_KIND_MASK;
}

/** Fog bytes per tile, from the viewing side's perspective. */
export const FOG_UNEXPLORED = 0;
export const FOG_EXPLORED = 1;
export const FOG_VISIBLE = 2;

/* ------------------------------- Worker -> main ------------------------------ */

export interface TilePosition {
  readonly x: number;
  readonly y: number;
}

/** Sent once after start. */
export interface InitMessage {
  readonly type: 'init';
  readonly map: MapInfo;
  /** Tile bytes (type code | flags), row-major. Transferred. */
  readonly tiles: Uint8Array;
  readonly starts: readonly TilePosition[];
  readonly playerCount: number;
  /** The side the local human controls. */
  readonly humanPlayer: number;
  /** The match seed (cosmetic terrain detail follows it, also for a loaded save). */
  readonly seed: number;
  /** Entity slot capacity; snapshot buffers hold capacity * ENT_STRIDE ints. */
  readonly capacity: number;
  /** The match's map type id (MatchSetup.map); missing = the default land. */
  readonly mapType?: string;
  /** The match's city-states in side order, after the players and the rebels: indexes into content CITY_STATES (decision 0093). */
  readonly cityStates: readonly number[];
}

/** Per-tick render snapshot. `ents` is transferred. */
export interface SnapshotMessage {
  readonly type: 'snapshot';
  readonly tick: number;
  /** Wall time the Worker spent in the last simulation step, in milliseconds. */
  readonly tickMs: number;
  /** Number of slots in use (high-water mark). */
  readonly count: number;
  readonly ents: Int32Array;
}

/** Fog for the human side, sent whenever it is recomputed. `fog` is transferred. */
export interface FogMessage {
  readonly type: 'fog';
  readonly tick: number;
  readonly fog: Uint8Array;
}

/** A finished save, for the main thread to store. `save.snapshot` is transferred. */
export interface SaveDataMessage {
  readonly type: 'saveData';
  readonly auto: boolean;
  readonly save: SaveGame;
}

/** A save could not be loaded; `code` is a save.* code. */
export interface LoadFailedMessage {
  readonly type: 'loadFailed';
  readonly code: string;
}

/** The Worker stored a resume save of this match (see StartMessage.resumeId). */
export interface ResumeSavedMessage {
  readonly type: 'resumeSaved';
  readonly tick: number;
}

export type WorkerToMain =
  | InitMessage
  | SnapshotMessage
  | FogMessage
  | ReplayMessage
  | TerritoryMessage
  | TilesMessage
  | DigestMessage
  | PlacementMessage
  | SaveDataMessage
  | LoadFailedMessage
  | ResumeSavedMessage;

/* ------------------------------- main -> Worker ------------------------------ */

export interface StartMessage {
  readonly type: 'start';
  readonly seed: number;
  /** Starting units per side. */
  readonly unitsPerSide: number;
  /** Debug and benchmark: show every unit and the whole map to the human side. */
  readonly revealMap: boolean;
  /** Run the scripted opponents for the other sides. */
  readonly opponents: boolean;
  /** The human's nation (content NATIONS index). */
  readonly nation: number;
  /** Minute at which the opponents declare war (testing); omitted = their default. */
  readonly warMinute?: number;
  /** A prepared situation to try (see MatchSetup). */
  readonly scenario?: 'unrest' | 'tutorial' | 'watch' | 'harbor' | 'siege' | 'works' | 'heroes' | 'nations' | 'religion' | 'army' | 'march' | 'discovery' | 'greatwork' | 'citystates' | 'victory' | 'defeat';
  /** The opponents' difficulty; omitted = Normal. */
  readonly difficulty?: 'easy' | 'normal' | 'hard' | 'expert';
  /** Save automatically every two minutes (off while benchmarking). */
  readonly autosave: boolean;
  /** Sides on the map including the human (2-4); omitted = 4. */
  readonly players?: number;
  /** Team id per side (see MatchSetup). */
  readonly teams?: readonly number[];
  /** Nation per side by side index (see MatchSetup.nations); omitted = the opponents' nations come from the seed. */
  readonly nations?: readonly number[];
  /** The ways to win in play (see MatchSetup.victories); omitted = all of them. */
  readonly victories?: readonly string[];
  /** City-states per player (see MatchSetup.cityStates); omitted = none. */
  readonly cityStates?: number;
  /** Keep a resume save of this match under this id, so a page reload continues it (omitted for tests and benchmarks). */
  readonly resumeId?: string;
  /** Map type id (see MatchSetup.map). */
  readonly map?: string;
}

export interface CommandMessage {
  readonly type: 'command';
  readonly command: Command;
}

/** Returns consumed buffers to the Worker for reuse. */
export interface ReturnBufferMessage {
  readonly type: 'returnBuffer';
  readonly ents?: Int32Array;
  readonly fog?: Uint8Array;
}

export interface PauseMessage {
  readonly type: 'pause';
  readonly paused: boolean;
}

/** Continues a saved match instead of starting a new one. */
export interface LoadMessage {
  readonly type: 'load';
  readonly save: SaveGame;
  readonly revealMap: boolean;
  /** As StartMessage.resumeId. */
  readonly resumeId?: string;
  /** The view stored with the resume save, kept until the main thread sends a newer one. */
  readonly view?: ResumeView;
}

/**
 * Presentation state stored beside a resume save: not simulation state, only
 * what puts the player back where they were looking.
 */
export interface ResumeView {
  /** Camera focus in tile units and distance in world units. */
  readonly camera: { readonly x: number; readonly z: number; readonly dist: number };
  /** Step of the guided match, or -1 when its panel is not shown. */
  readonly tutorialStep: number;
}

/** The latest view for the resume save; with `flush` the Worker stores a resume save now (the page is being hidden or closed). */
export interface ResumeViewMessage {
  readonly type: 'resumeView';
  readonly view: ResumeView;
  readonly flush: boolean;
}

export interface RequestSaveMessage {
  readonly type: 'requestSave';
}

export type MainToWorker =
  | StartMessage
  | LoadMessage
  | RequestSaveMessage
  | ResumeViewMessage
  | CommandMessage
  | ReturnBufferMessage
  | PauseMessage
  | RequestReplayMessage
  | InspectMessage
  | QueryPlacementMessage;

/* ---------------------------------------------------------------------------
 * Replay log: everything needed to reproduce a match bit for bit.
 * ------------------------------------------------------------------------- */

export const REPLAY_VERSION = 1;

export interface MatchSetup {
  readonly seed: number;
  readonly playerCount: number;
  readonly unitsPerSide: number;
  /** Nation index of side 0 (the human). Other sides' nations come from the seed. Default 0. */
  readonly playerNation?: number;
  /** A prepared situation to try, applied after the standard start. */
  readonly scenario?: 'unrest' | 'tutorial' | 'watch' | 'harbor' | 'siege' | 'works' | 'heroes' | 'nations' | 'religion' | 'army' | 'march' | 'discovery' | 'greatwork' | 'citystates' | 'victory' | 'defeat';
  /** Difficulty per side, by side index; missing sides are Normal. */
  readonly difficulties?: readonly ('easy' | 'normal' | 'hard' | 'expert')[];
  /** Team id per side: teammates start allied and stay so. Missing = every side for itself. */
  readonly teams?: readonly number[];
  /**
   * Nation index per side, chosen on the menu. A missing or negative entry
   * means side 0 uses `playerNation` and any other side a seed-derived nation.
   */
  readonly nations?: readonly number[];
  /** Map type id (content MAP_TYPES); missing or unknown = the default land. */
  readonly map?: string;
  /** The ways to win in play (content VICTORY_TYPES ids; decision 0092); missing = all of them. */
  readonly victories?: readonly string[];
  /** City-states per player (decision 0093), up to what the land holds; missing = none. */
  readonly cityStates?: number;
}

/** A scheduled command plus the tick it was issued on. */
export interface ReplayCommand extends ScheduledCommand {
  readonly issued: number;
}

export interface ReplayCheckpoint {
  readonly tick: number;
  readonly hash: string;
}

export interface Replay {
  readonly version: number;
  /** Fingerprint of the content data the match ran with. */
  readonly content: string;
  readonly setup: MatchSetup;
  /** Ticks simulated. */
  readonly ticks: number;
  readonly commands: readonly ReplayCommand[];
  /** State hash after the given tick count, ascending. */
  readonly checkpoints: readonly ReplayCheckpoint[];
  readonly finalHash: string;
}

/* ---------------------------------------------------------------------------
 * Saved games. Bump SAVE_VERSION when this layout changes.
 * ------------------------------------------------------------------------- */

export const SAVE_VERSION = 1;

/** One AI side's settings and memory, which are not simulation state. */
export interface AiSave {
  readonly player: number;
  readonly options: {
    readonly enemies: readonly number[];
    readonly warAtTick: number;
    readonly waveEveryTicks: number;
    readonly waveMin: number;
    readonly thinkEveryTicks: number;
    readonly scouts: number;
    readonly armyPeaceMilli: number;
    readonly armyWarMilli: number;
    readonly siegeFromAge: number;
    readonly siegeWorkshops: number;
    readonly siegeShareMilli: number;
    readonly tradeFromTicks: number;
    readonly tradeGapTicks: number;
    readonly stateFromTicks: number;
    readonly stateFriends: number;
  };
  readonly memory: readonly number[];
}

export interface SaveGame {
  readonly version: number;
  /** Fingerprint of the content data the match ran with. */
  readonly content: string;
  readonly setup: MatchSetup;
  readonly tick: number;
  /** Binary world snapshot. */
  readonly snapshot: Uint8Array;
  readonly ai: readonly AiSave[];
  /** The replay log so far. */
  readonly replay: { readonly commands: readonly ReplayCommand[]; readonly checkpoints: readonly ReplayCheckpoint[] };
  /** What the human player last saw under fog (decision 0047); not simulation state. */
  readonly sight?: SightMemory;
}

/** The player's fog memory: last owner seen per tile, remembered buildings, and the fog it was taken under. */
export interface SightMemory {
  /** Per tile: 254 never seen, 255 nobody, else the side last seen owning it. */
  readonly owners: Uint8Array;
  /** Remembered buildings, 1 + ENT_STRIDE ints each: snapshot slot, then the render record. */
  readonly buildings: Int32Array;
  readonly fog: Uint8Array;
}

export interface RequestReplayMessage {
  readonly type: 'requestReplay';
}

export interface ReplayMessage {
  readonly type: 'replay';
  readonly replay: Replay;
}

/* ---------------------------------------------------------------------------
 * Economy UI: territory, digest, building inspection and placement preview.
 * ------------------------------------------------------------------------- */

/** Owner per tile (255 = none), sent when territory changes. `owners` is transferred. */
export interface TerritoryMessage {
  readonly type: 'territory';
  readonly owners: Uint8Array;
}

/**
 * Tile bytes as the player knows them, sent when they change: a new city
 * clears the forest around it, seen once it is in sight (decision 0070).
 * Transferred.
 */
export interface TilesMessage {
  readonly type: 'tiles';
  readonly tiles: Uint8Array;
}

/** A unit kind's upgrade levels for the side (decision 0050). */
export interface UnitUpgradeInfo {
  readonly level: number;
  readonly levels: number;
  /** Totals now, with levels and research. */
  readonly hp: number;
  readonly attack: number;
  readonly armor: number;
  /** The next level: what it adds, its price, time and the age it needs, and 'ok' or an upgrade.* code; null at the top. */
  readonly next: {
    readonly level: number;
    readonly hp: number;
    readonly attack: number;
    readonly armor: number;
    readonly price: readonly number[];
    readonly ticks: number;
    readonly age: number;
    readonly code: string;
    /** Fishing boats: the catch raise the level adds, per mille. */
    readonly catchMilli: number;
  } | null;
  /** A level is being worked out (here or at another building), 0..1000. */
  readonly upgrading: boolean;
  readonly here: boolean;
  readonly progressMilli: number;
}

/** One level of a building's upgrade path, as offered. */
export interface BuildingLevelInfo {
  readonly level: number;
  readonly age: number;
  readonly damage: number;
  readonly rangeTiles: number;
  readonly attackTicks: number;
  readonly hp: number;
  readonly splashTenths: number;
  readonly splashMilli: number;
  readonly price: readonly number[];
  readonly ticks: number;
  /** Harbor levels (decision 0069): corner towers, fishing boats and trade (wealth per minute) the level adds. */
  readonly towers: number;
  readonly boats: number;
  readonly trade: number;
  /** Siege Workshop levels (decision 0072), per mille: training time and price taken off here, field repair a second and heavy shot for the side. */
  readonly trainMilli: number;
  readonly priceMilli: number;
  readonly repairMilli: number;
  readonly siegeDamageMilli: number;
}

/** A Siege Workshop's own gains and its side's (decision 0072), per mille. */
/** An Explorers' Guild (decision 0086). */
export interface GuildInfo {
  /** The party away: its goal and trip (content indices), -1 while everyone is home. */
  readonly goal: number;
  readonly trip: number;
  readonly secondsLeft: number;
  readonly progressMilli: number;
  /** Parties the side has away from its other Guilds: they make this one's dearer. */
  readonly away: number;
  /** Every goal and trip: its price in Wealth with this Guild's own party home, and 'ok' or why it cannot go. */
  readonly options: readonly { readonly goal: number; readonly trip: number; readonly wealth: number; readonly code: string }[];
}

/** The last party of the side that came home or was lost; `seq` changes with each one (0 = none yet). */
export interface ExpeditionNews {
  readonly seq: number;
  readonly goal: number;
  readonly trip: number;
  readonly lost: boolean;
  /** Middle of its Guild, tiles. */
  readonly tileX: number;
  readonly tileY: number;
}

export interface SiegeWorkshopInfo {
  readonly level: number;
  readonly levels: number;
  /** Taken off training time and price here. */
  readonly trainMilli: number;
  readonly priceMilli: number;
  /** The side's best Workshop: field repair a second, and heavy shot against buildings. */
  readonly repairMilli: number;
  readonly siegeDamageMilli: number;
}

/** One city work at a City Center, as its panel shows it (decision 0073). */
export interface CityWorkInfo {
  /** Content CITY_WORKS index. */
  readonly work: number;
  readonly level: number;
  readonly levels: number;
  /** What its levels give now: output of this city, per mille, and commerce limit, units per minute. */
  readonly outputMilli: number;
  readonly commerce: number;
  /** The next level, or null at the top. */
  readonly next: { readonly level: number; readonly age: number; readonly outputMilli: number; readonly commerce: number; readonly price: readonly number[]; readonly ticks: number; readonly code: string } | null;
}

export interface CityWorksInfo {
  readonly works: readonly CityWorkInfo[];
  /** The work in progress, or -1, and its progress, 0..1000. */
  readonly now: number;
  readonly progressMilli: number;
  /** The works waiting after it, paid for, in order. */
  readonly queue: readonly number[];
}

/** A Harbor's own state and the side's Sea Trade (decision 0069). */
export interface HarborInfo {
  readonly level: number;
  /** Towers on its corners (0 = it does not shoot). */
  readonly towers: number;
  /** Fishing boats working for it, and how many it keeps. */
  readonly boats: number;
  readonly boatSlots: number;
  /** Wealth per minute its trade brings, with Sea Trade, before the city's output. */
  readonly tradePerMin: number;
  /** Catch raise of its levels, per mille. */
  readonly catchMilli: number;
  readonly seaTrade: SeaTradeInfo;
}

export interface SeaTradeInfo {
  readonly level: number;
  readonly levels: number;
  /** Raise of every Harbor's trade, per mille. */
  readonly tradeMilli: number;
  /** The next level, its raise, the commerce limit it adds, price, time and age, and 'ok' or an upgrade.* code; null at the top. */
  readonly next: {
    readonly level: number;
    readonly tradeMilli: number;
    readonly commerce: number;
    readonly price: readonly number[];
    readonly ticks: number;
    readonly age: number;
    readonly code: string;
  } | null;
  /** A level is being worked out, at this Harbor (`here`) or another. */
  readonly upgrading: boolean;
  readonly here: boolean;
  readonly progressMilli: number;
}

/** A building's upgrade paths (decision 0051). */
export interface BuildingUpgradeInfo {
  /** Path taken (index), or -1 before the first level. */
  readonly path: number;
  readonly level: number;
  /** Each path the building can still take (all before the first level, then only its own), with its next level and 'ok' or a code. */
  readonly options: readonly { readonly path: number; readonly levels: number; readonly next: BuildingLevelInfo | null; readonly code: string }[];
  readonly upgrading: boolean;
  readonly progressMilli: number;
  /** The attack now. */
  readonly damage: number;
  readonly attackTicks: number;
  readonly rangeTiles: number;
  readonly splashTenths: number;
}

export interface TrainOption {
  /** Unit kind index. */
  readonly unit: number;
  /** The kind's upgrade levels (military kinds), or null. */
  readonly upgrade: UnitUpgradeInfo | null;
  /** Current terraced price, whole units per resource (content RESOURCES order). */
  readonly price: readonly number[];
  /** 'ok' or a train.* code. */
  readonly code: string;
  /** Soldiers this production yields (nation and age). */
  readonly batch: number;
}

/** What moves a city's stability, whole points. Positive terms raise it, negative terms lower it. */
export interface StabilityBreakdown {
  readonly base: number;
  readonly culture: number;
  /** From the worshippers in the city's temple (decision 0084). */
  readonly faith: number;
  readonly research: number;
  readonly police: number;
  readonly conquest: number;
  readonly starvation: number;
  readonly enemies: number;
  readonly war: number;
  readonly revolt: number;
}

export interface CityStatus {
  readonly handle: number;
  readonly capital: boolean;
  /** Centre of the City Center, in whole tiles (for jumping the camera to the city). */
  readonly tileX: number;
  readonly tileY: number;
  /** Stability, 0-100, and where it is heading. */
  readonly stability: number;
  readonly target: number;
  readonly state: 'calm' | 'unrest' | 'revolt';
  /** Seconds until an unresolved revolt costs the city (0 = not in revolt). */
  readonly loseSeconds: number;
  readonly rebels: number;
  /** Police Station tier, 1-3 (0 = none), and whether officers are on duty. */
  readonly policeTier: number;
  readonly policeOnDuty: boolean;
  readonly parts: StabilityBreakdown;
}

export interface PoliceInfo {
  readonly tier: number;
  readonly maxTier: number;
  readonly officers: number;
  /** Officers dead and not yet back. */
  readonly lost: number;
  readonly onDuty: boolean;
  /** 'ok' or a police.* code for the next upgrade. */
  readonly upgradeCode: string;
  /** Price of the next tier, or null at the top tier. */
  readonly upgradePrice: readonly number[] | null;
  /** Progress of the upgrade in progress, 0..1000 (0 when none). */
  readonly upgradeMilli: number;
}

/** One building kind in a city: how many, and its workers and work places (finished buildings only). */
export interface CityBuildingRow {
  readonly kind: number;
  readonly count: number;
  readonly workers: number;
  readonly slots: number;
}

/** Workers for one resource, and the work places the side's finished cities allow (see `perCity`). */
export interface JobCount {
  readonly workers: number;
  readonly slots: number;
  /** The places come from per-city limits (Farms, Academy), built or not; otherwise they are the places built (camps, mines). */
  readonly perCity: boolean;
}

/** Workers at one of the side's finished buildings that employs them (for the hover highlight). */
export interface WorkPlace {
  readonly handle: number;
  readonly workers: number;
  readonly slots: number;
}

export interface BuildingInfo {
  readonly handle: number;
  /** Building kind index. */
  readonly kind: number;
  readonly owner: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly complete: boolean;
  readonly capital: boolean;
  /** Construction progress, 0..1000. */
  readonly progressMilli: number;
  readonly workers: number;
  readonly maxWorkers: number;
  /** Handles of the citizens assigned here (own buildings only), ascending by slot. */
  readonly workerHandles: readonly number[];
  /** Queued unit kinds; the first is in progress. */
  readonly queue: readonly number[];
  /** Progress of the first queue entry, 0..1000. */
  readonly queueMilli: number;
  readonly trains: readonly TrainOption[];
  /** City centre only: buildings that belong to it, by building kind index. */
  readonly cityBuildings: readonly CityBuildingRow[];
  /** Seconds of assimilation left after a capture (0 = none). */
  readonly assimilateSeconds: number;
  /** Own finished city beyond the capital only (decision 0081): what it brings by itself now, per minute and resource. */
  readonly brings: readonly number[] | null;
  /** The building's own city, when it belongs to the digest's side. */
  readonly city: CityStatus | null;
  /** Police Station only. */
  readonly police: PoliceInfo | null;
  /** Own finished buildings with upgrade paths (towers). */
  readonly upgrades: BuildingUpgradeInfo | null;
  /** Own finished Harbor only. */
  readonly harbor: HarborInfo | null;
  /** Own finished Siege Workshop only (decision 0072). */
  readonly siege: SiegeWorkshopInfo | null;
  /** Own finished Explorers' Guild only (decision 0086). */
  readonly guild: GuildInfo | null;
  /** A Great Work only, anyone's (decision 0092): which of its nation's it is, and how long it has stood of what it needs. */
  readonly greatWork: { readonly choice: number; readonly seconds: number; readonly needSeconds: number } | null;
  /** Own finished City Center only (decision 0073). */
  readonly works: CityWorksInfo | null;
  /** Whether this (own, training) building takes a rally point. */
  readonly rallyable: boolean;
  /** Its rally point and the building's centre, Q16.16 tiles; null when none is set. */
  readonly rally: RallyInfo | null;
}

export interface RallyInfo {
  readonly x: number;
  readonly y: number;
  /** An own building at the rally point (0 = ground). */
  readonly target: number;
  readonly fromX: number;
  readonly fromY: number;
}

/** Research and age status for the tech tree. */
/** One tech in progress at one Library. */
export interface ActiveResearchInfo {
  /** Content TECHS index. */
  readonly tech: number;
  readonly progressMilli: number;
  /** The Library researching it. */
  readonly library: number;
}

export interface ResearchInfo {
  /** Techs in progress, one per busy Library (decision 0044). */
  readonly active: readonly ActiveResearchInfo[];
  /** A finished own Library with nothing to research, for the next tech (0 = none). */
  readonly library: number;
  /** The side's finished Libraries: how many techs it can research at once. */
  readonly libraries: number;
  /** Per tech: 'ok' or a research.* code. */
  readonly status: readonly string[];
}

export interface AgeInfo {
  /** Current age index (content AGES). */
  readonly age: number;
  /** 'ok' or an age.* code for advancing to the next age. */
  readonly code: string;
  /** Progress of the advance in progress, 0..1000 (0 when not advancing). */
  readonly progressMilli: number;
  readonly advancing: boolean;
  /** Requirements of the next age and what the side has (all 0 at the final age). */
  readonly needTechs: number;
  readonly haveTechs: number;
  readonly needFields: number;
  readonly haveFields: number;
  readonly needPrevious: number;
  readonly havePrevious: number;
}

export interface ScoreInfo {
  readonly economy: number;
  readonly culture: number;
  readonly territory: number;
  readonly military: number;
  readonly age: number;
  readonly total: number;
}

/** Public facts about a side, for diplomacy and the score view. */
export interface SideInfo {
  readonly player: number;
  /** Nation index (content NATIONS). */
  readonly nation: number;
  /** Relation to the digest's side. */
  readonly relation: 'self' | 'neutral' | 'war' | 'alliance';
  /** On the same team as the digest's side: a fixed alliance. */
  readonly teammate: boolean;
  /** Team id, or -1 for a side that plays alone. */
  readonly team: number;
  /** Relation score toward the digest's side, -100..100 (0 for itself). */
  readonly relationScore: number;
  readonly trading: boolean;
  /** Offer this side has waiting for the digest's side, and the reverse. */
  readonly incoming: 'peace' | 'alliance' | 'trade' | null;
  readonly outgoing: 'peace' | 'alliance' | 'trade' | null;
  /** The last answer to the digest's side's offer; `seq` changes with each answer. */
  readonly answer: { readonly seq: number; readonly reason: string; readonly proposal: string } | null;
  /** 'ok' or a diplomacy.* code per action toward this side. */
  readonly actions: {
    readonly declareWar: string;
    readonly peace: string;
    readonly alliance: string;
    readonly trade: string;
    readonly breakAlliance: string;
    readonly cancelTrade: string;
  };
  readonly age: number;
  readonly tiles: number;
  readonly score: ScoreInfo;
  /** 'ok' or a faith.* code: whether the digest's side can send a missionary to gather intelligence on this side (decision 0084). */
  readonly intelCode: string;
  /** The chance, per mille, that a missionary sent there now comes back (decision 0084). */
  readonly intelOdds: number;
  /** The digest's side's last report on this side, or null. */
  readonly intel: IntelInfo | null;
}

/** What a missionary brought back about a side (decision 0084). */
export interface IntelInfo {
  readonly soldiers: number;
  /** The sum of the soldiers' prices. */
  readonly strength: number;
  /** The side's age when the report was taken. */
  readonly age: number;
  /** How long ago, in whole seconds. */
  readonly secondsAgo: number;
}

/** The side's missionaries away and its news about missionaries (decision 0084); each `*Seq` changes with every event. */
export interface FaithInfo {
  readonly missions: readonly { readonly target: number; readonly seconds: number }[];
  /** The side whose missionary this side last caught (-1 = none yet), and the side that last caught its own. */
  readonly caughtFrom: number;
  readonly caughtSeq: number;
  readonly lostTo: number;
  readonly lostSeq: number;
  /** Enemy soldiers this side's missionaries won over, and own soldiers enemy missionaries took. */
  readonly wonOver: number;
  readonly wonAway: number;
}

/** A capital in the hands of a side that did not found it (decision 0088). Every side is told of each one. */
export interface CapturedCapital {
  /** The side holding it, and the side that founded it. */
  readonly holder: number;
  readonly founder: number;
  /** Seconds it has been held; the holder wins at `capitalNeedSeconds`. */
  readonly seconds: number;
  /** Where it stands, or -1 while the digest's side has not explored that place. */
  readonly tileX: number;
  readonly tileY: number;
}

/** A city-state of the match (decision 0093). Every side is told who holds each and whether it is besieged; the rest only once it has found the city. */
export interface CityStateInfo {
  /** Its side index, and which one it is (content CITY_STATES index). */
  readonly side: number;
  readonly kind: number;
  /** The side that holds it: itself while it is free. */
  readonly holder: number;
  /** An enemy army stands before the free city. */
  readonly besieged: boolean;
  /** The digest's side has seen where it stands. */
  readonly found: boolean;
  /** Its City Center (0 while not found) and the tile of its middle (-1 while not found). */
  readonly handle: number;
  readonly tileX: number;
  readonly tileY: number;
  readonly age: number;
  /** Its guards now, or -1 while its city is out of sight; and how many guards and towers it keeps in its age. */
  readonly guards: number;
  readonly guardsFull: number;
  readonly towersFull: number;
  /** How the digest's side stands with it: -100 to 100, a friend from CITY_STATE.friendAt on. */
  readonly standing: number;
  readonly war: boolean;
  /** Seconds without a fight until the war is over by itself; 0 at peace. */
  readonly peaceSeconds: number;
  readonly tie: 'none' | 'friend' | 'holder';
  /** The other sides that are its friends. */
  readonly friends: readonly number[];
  /** What the digest's side gets of its power now. */
  readonly amount: number;
  /** A gift: its price per resource, why it cannot be sent ('ok' when it can), and the seconds to wait. */
  readonly giftPrice: readonly number[];
  readonly giftCode: string;
  readonly giftWait: number;
  /** Why war cannot be declared, or 'ok'. */
  readonly warCode: string;
}

/** A Great Work, begun or finished (decision 0092). Every side is told of each one. */
export interface GreatWorkInfo {
  readonly handle: number;
  readonly owner: number;
  /** Which of its nation's it is (its place in content GREAT_WORKS). */
  readonly choice: number;
  /** How far the building has come, 0-1000; 1000 = finished. */
  readonly builtMilli: number;
  /** Seconds it has stood finished; its side wins at `greatWorkNeedSeconds`. */
  readonly seconds: number;
  /** Where it stands. Everyone knows a finished one's place; of one being built, -1 while the digest's side has not explored it. */
  readonly tileX: number;
  readonly tileY: number;
}

export interface MatchInfo {
  readonly timeLimitTicks: number;
  /** The ways to win in play (content VICTORY_TYPES ids; decision 0092). */
  readonly victories: readonly string[];
  /** The side that won, or -1 while playing. Its teammates win with it: see `winners`. */
  readonly winner: number;
  /** Every winning side: the winner and its team. */
  readonly winners: readonly number[];
  /** Victory reason id (content VICTORY_REASONS), 'none' while playing. */
  readonly reason: string;
  /** Land tiles of the map, to work out each side's share. */
  readonly landTiles: number;
  /** Every captured capital, the longest held first, and how long one must be held to win. */
  readonly capitals: readonly CapturedCapital[];
  readonly capitalNeedSeconds: number;
  /** Every Great Work, the closest to winning first, and how long a finished one must stand to win. */
  readonly greatWorks: readonly GreatWorkInfo[];
  readonly greatWorkNeedSeconds: number;
}

export interface BuildOption {
  readonly building: number;
  /** Current terraced price, whole units per resource. */
  readonly price: readonly number[];
  /** 'ok', or 'place.age' while the building is locked until a later age (decision 0072). */
  readonly code: string;
  /** Age index the building opens in. */
  readonly age: number;
}

/** One queued production anywhere on the side, in building order then queue order. */
export interface ProductionEntry {
  /** Unit kind index. */
  readonly unit: number;
  /** Soldiers this entry yields. */
  readonly batch: number;
  /** Progress 0..1000; only a building's front entry is in progress. */
  readonly progressMilli: number;
  /** The producing building's handle. */
  readonly building: number;
}

/** Throttled summary of the local side's economy for the HUD. */
/** The side's clergy (decision 0084): how many it has (in training included), how many it may have, and its best temple level, which sets their strength. */
export interface ClergyInfo {
  readonly count: number;
  readonly limit: number;
  readonly level: number;
}

/** The side's hero while it lives (decision 0076). */
export interface HeroInfo {
  readonly handle: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly attack: number;
  readonly armor: number;
  /** Own soldiers in its aura now. */
  readonly steadied: number;
  /** Aboard a transport: out of reach, and no help to anyone. */
  readonly aboard: boolean;
  /** Where it stands, in tiles. */
  readonly tileX: number;
  readonly tileY: number;
}

export interface DigestMessage {
  readonly type: 'digest';
  readonly tick: number;
  /** The side this digest describes. */
  readonly player: number;
  /** Whole units per resource, content RESOURCES order. */
  readonly stock: readonly number[];
  /** Current income per minute after the commerce limit. */
  readonly rates: readonly number[];
  readonly commerce: readonly number[];
  /** Per resource: citizens assigned to gather it and the work places for it. */
  readonly jobs: readonly JobCount[];
  readonly pop: number;
  readonly popCap: number;
  /** Idle citizen handles, ascending. */
  readonly idle: readonly number[];
  /** Soldiers, engines and warships with nothing to do (handles). */
  readonly idleSoldiers: readonly number[];
  readonly smartCitizens: boolean;
  readonly cities: number;
  readonly cityLimit: number;
  /** Starving (short of Food and Food income): seconds before the cities lose calm, 0 once they do; -1 when fed. */
  readonly hungerSeconds: number;
  /** Own buildings per kind (content BUILDING_KINDS order): placed includes unfinished ones. */
  readonly placed: readonly number[];
  readonly built: readonly number[];
  /** Own citizen handles, ascending. */
  readonly citizens: readonly number[];
  /** The side's finished cities, ascending by slot. */
  readonly cityStatus: readonly CityStatus[];
  readonly build: readonly BuildOption[];
  /** Everything in production on the side, for the production strip. */
  readonly production: readonly ProductionEntry[];
  /** Every finished own building with work places, ascending by handle. */
  readonly workPlaces: readonly WorkPlace[];
  readonly inspected: BuildingInfo | null;
  readonly ageInfo: AgeInfo;
  readonly research: ResearchInfo;
  readonly sides: readonly SideInfo[];
  readonly match: MatchInfo;
  /** The side's hero, or null while it has none. */
  readonly hero: HeroInfo | null;
  readonly clergy: ClergyInfo;
  readonly faith: FaithInfo;
  readonly expedition: ExpeditionNews;
  /** Whole resources carried off from razed enemy buildings so far (decision 0083). */
  readonly loot: number;
  /** The match's city-states, in side order (decision 0093). */
  readonly cityStates: readonly CityStateInfo[];
}

/** Answer to a placement query; `code` is 'ok' or a place.* code. */
export interface PlacementMessage {
  readonly type: 'placement';
  readonly id: number;
  readonly code: string;
}

export interface InspectMessage {
  readonly type: 'inspect';
  /** Building handle to describe in the digest, or 0 for none. */
  readonly handle: number;
}

export interface QueryPlacementMessage {
  readonly type: 'queryPlacement';
  readonly id: number;
  readonly building: number;
  readonly tileX: number;
  readonly tileY: number;
}
