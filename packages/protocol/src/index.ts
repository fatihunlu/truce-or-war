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
}

/** Moves toward a point, fighting enemies met on the way. */
export interface AttackMoveCommand {
  readonly kind: 'attackMove';
  readonly units: readonly number[];
  readonly x: number;
  readonly y: number;
  readonly queue?: boolean;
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

export interface StopCommand {
  readonly kind: 'stop';
  readonly units: readonly number[];
}

/** Places a building foundation (footprint origin in tiles) and sends builders. */
export interface BuildCommand {
  readonly kind: 'build';
  /** Building kind index in content BUILDING_KINDS. */
  readonly building: number;
  readonly tileX: number;
  readonly tileY: number;
  readonly units: readonly number[];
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

/** Cancels the side's current research and refunds it. */
export interface CancelResearchCommand {
  readonly kind: 'cancelResearch';
  readonly units: readonly number[];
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
  | DemolishCommand
  | ExploreCommand
  | UpgradePoliceCommand
  | ProposeCommand
  | RespondProposalCommand
  | BreakAllianceCommand
  | CancelTradeCommand;

/** A command bound to its execution slot. Processing order: tick, player, seq. */
export interface ScheduledCommand {
  readonly tick: number;
  readonly player: number;
  readonly seq: number;
  readonly command: Command;
}

/* ---------------------------------------------------------------------------
 * Render snapshot layout: ENT_STRIDE int32 per entity slot.
 *   [handle, x, y, meta, extra]   handle 0 = empty slot or hidden by fog
 *   meta = owner | kind << 8 | flags << 16
 *   extra = hit points per mille | owner's age << 10 | attacking << 13 | police tier << 14 | police on duty << 16
 * Slots keep their index between snapshots, so the renderer interpolates
 * slot i when its handle is unchanged.
 * ------------------------------------------------------------------------- */

export const ENT_STRIDE = 5;
export const ENT_HANDLE = 0;
export const ENT_X = 1;
export const ENT_Y = 2;
export const ENT_META = 3;
export const ENT_EXTRA = 4;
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

export type WorkerToMain = InitMessage | SnapshotMessage | FogMessage | ReplayMessage | TerritoryMessage | DigestMessage | PlacementMessage | SaveDataMessage | LoadFailedMessage;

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
  readonly scenario?: 'unrest' | 'tutorial';
  /** The opponents' difficulty; omitted = Normal. */
  readonly difficulty?: 'easy' | 'normal' | 'hard';
  /** Save automatically every two minutes (off while benchmarking). */
  readonly autosave: boolean;
  /** Sides on the map including the human (2-4); omitted = 4. */
  readonly players?: number;
  /** Team id per side (see MatchSetup). */
  readonly teams?: readonly number[];
  /** Nation per side by side index (see MatchSetup.nations); omitted = the opponents' nations come from the seed. */
  readonly nations?: readonly number[];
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
}

export interface RequestSaveMessage {
  readonly type: 'requestSave';
}

export type MainToWorker =
  | StartMessage
  | LoadMessage
  | RequestSaveMessage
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
  readonly scenario?: 'unrest' | 'tutorial';
  /** Difficulty per side, by side index; missing sides are Normal. */
  readonly difficulties?: readonly ('easy' | 'normal' | 'hard')[];
  /** Team id per side: teammates start allied and stay so. Missing = every side for itself. */
  readonly teams?: readonly number[];
  /**
   * Nation index per side, chosen on the menu. A missing or negative entry
   * means side 0 uses `playerNation` and any other side a seed-derived nation.
   */
  readonly nations?: readonly number[];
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

export interface TrainOption {
  /** Unit kind index. */
  readonly unit: number;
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

/** Workers and work places for one resource over the side's finished buildings. */
export interface JobCount {
  readonly workers: number;
  readonly slots: number;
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
  /** The building's own city, when it belongs to the digest's side. */
  readonly city: CityStatus | null;
  /** Police Station only. */
  readonly police: PoliceInfo | null;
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
export interface ResearchInfo {
  /** Tech in progress (content TECHS index) or -1. */
  readonly current: number;
  readonly progressMilli: number;
  /** A finished own Library to research at (0 = none). */
  readonly library: number;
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
}

export interface MatchInfo {
  readonly timeLimitTicks: number;
  /** Winning side or -1. */
  readonly winner: number;
  /** Victory reason id (content VICTORY_REASONS), 'none' while playing. */
  readonly reason: string;
  /** Land tiles (territory victory) and the share needed, per mille. */
  readonly landTiles: number;
  readonly territoryShareMilli: number;
  /** Seconds the digest's side has held the territory share, and needs. */
  readonly territoryHeldSeconds: number;
  readonly territoryNeedSeconds: number;
  /** Longest hold of an enemy-founded capital by the digest's side, and by anyone against it, in seconds. */
  readonly capitalHeldSeconds: number;
  readonly capitalLostSeconds: number;
  readonly capitalNeedSeconds: number;
}

export interface BuildOption {
  readonly building: number;
  /** Current terraced price, whole units per resource. */
  readonly price: readonly number[];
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
  readonly smartCitizens: boolean;
  readonly cities: number;
  readonly cityLimit: number;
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
