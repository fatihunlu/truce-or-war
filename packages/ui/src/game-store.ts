import { DEFAULT_LAYOUT, type KeyChanges, type KeyLayout } from './keys.js';
import { createStore } from 'zustand/vanilla';
import type { BuildingCategory } from '@truce-or-war/content';
import { useStore } from 'zustand';
import { DEFAULT_LANGUAGE, type LanguageId } from './i18n/languages.js';
import type { DigestMessage } from '@truce-or-war/protocol';

export interface DragRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface SaveSummary {
  readonly id: string;
  readonly auto: boolean;
  /** When it was saved, in milliseconds since the epoch. */
  readonly savedAt: number;
  /** Game time of the save, in ticks. */
  readonly tick: number;
}

/** The match a page reload or the menu's Continue picks up (the newest resume save). */
export interface ResumeSummary {
  readonly id: string;
  /** When it was saved, in milliseconds since the epoch. */
  readonly savedAt: number;
  /** Game time of the save, in ticks. */
  readonly tick: number;
  /** The player's nation (content NATIONS index). */
  readonly nation: number;
  /** The guided first match. */
  readonly tutorial: boolean;
}

/** Graphics quality setting (decision 0055): a fixed level, or 'auto' by device. */
export type GraphicsChoice = 'auto' | 'low' | 'medium' | 'high';
export type GraphicsLevel = Exclude<GraphicsChoice, 'auto'>;
export const GRAPHICS_CHOICES: readonly GraphicsChoice[] = ['auto', 'low', 'medium', 'high'];

/** Player settings; see settings.ts. */
export interface GameSettings {
  /** The language the player chose (decision 0082). */
  readonly language: LanguageId;
  readonly smartCitizens: boolean;
  readonly edgePan: boolean;
  /** The key layout, and the player's own keys in each (decision 0090). */
  readonly keyLayout: KeyLayout;
  readonly keyChanges: KeyChanges;
  readonly showStats: boolean;
  /** Sound effects on or off, and how loud, 0-100. */
  readonly sound: boolean;
  readonly volume: number;
  /** The din of battle, 0-100, under the sound volume. */
  readonly battleVolume: number;
  /** Background music, and how loud it is, 0-100. It does not follow the sound volume. */
  readonly music: boolean;
  readonly musicVolume: number;
  /** The player's song list (decision 0079): ids in the order chosen, and the ones turned off. See song-list.ts. */
  readonly musicOrder: readonly string[];
  readonly musicOff: readonly string[];
  readonly graphics: GraphicsChoice;
  /** The match panel lists every city under the average calm. */
  readonly citiesOpen: boolean;
}

/** A song the settings can list; its words are `song.<id>`. `battle`: it has tunes for fighting too. */
export interface SongInfo {
  readonly id: string;
  /** It has battle tunes. */
  readonly battle: boolean;
  /** It has calm tunes. */
  readonly calm: boolean;
}

export type SoundId = 'click' | 'order' | 'build' | 'notice' | 'age' | 'war' | 'alarm' | 'research' | 'victory' | 'defeat';

/** Throttled UI digest written by the app; React reads it. */
export interface GameUiState {
  /** The graphics level in use during a match (what "auto" chose); null in the menu. */
  readonly graphicsLevel: GraphicsLevel | null;
  /** Every song in the game, in the game's order, and the one sounding now. */
  readonly songs: readonly SongInfo[];
  readonly nowPlaying: string | null;
  /** Selected unit count and per-kind counts as [kindIndex, count]. */
  /**
   * `aboard` and `hold`: units riding in the selected transports and their room (decision 0069).
   * `standing`: the order every selected soldier keeps to until told otherwise (decision 0091).
   */
  readonly selection: { readonly count: number; readonly byKind: readonly (readonly [number, number])[]; readonly aboard?: number; readonly hold?: number; readonly standing?: 'hold' | 'patrol' | null };
  /** What the player's keyboard prints on each physical key, where the browser tells (keys.ts). */
  readonly keyNames: Readonly<Record<string, string>>;
  /** Box-selection rectangle in client pixels while dragging. */
  readonly drag: DragRect | null;
  /** Latest economy digest from the Worker. */
  readonly economy: DigestMessage | null;
  /** Building placement mode: kind being placed and the latest placement code. */
  readonly placing: { readonly building: number; readonly code: string; readonly choice?: number } | null;
  /** Open modal panel, if any. */
  readonly modal: 'tech' | 'score' | 'diplomacy' | 'saves' | 'side' | 'greatWork' | null;
  /** The other side's unit clicked last, for the side window (decision 0071). */
  readonly sideView: { readonly player: number; readonly kind: number } | null;
  /** The match's map type id (content MAP_TYPES); null = the default land. */
  readonly mapType: string | null;
  /** Saved games, newest first. */
  readonly saves: readonly SaveSummary[];
  /** The match the menu offers to continue, if any. */
  readonly resume: ResumeSummary | null;
  /** Result of the last save action: a save.* code. */
  readonly saveNotice: string | null;
  readonly settings: GameSettings;
  /** The stats overlay is forced on (tests and benchmarks started by URL). */
  readonly forceStats: boolean;
  /** The player has paused the match. */
  readonly paused: boolean;
  /** The match is still loading. */
  readonly loading: boolean;
  /** Something stopped the game: what to show the player. */
  readonly fatal: string | null;
  /** The guided first match is showing its steps. */
  readonly tutorial: boolean;
  /** The guided match's current step (index into TUTORIAL_STEPS). */
  readonly tutorialStep: number;
  /** The next left click on the ground gives this order; null when it only selects (decision 0091). */
  readonly orderMode: 'attackMove' | 'patrol' | null;
  /** The formation group moves use, as an index into FORMATIONS (decision 0063). */
  readonly formation: number;
  /** Open tab of the build bar. */
  readonly buildTab: BuildingCategory;
  /** The own building under the cursor that the selected citizens can act on, and where the cursor is. */
  readonly hover: HoverHint | null;
}

/** What a right click on the hovered building would do: work there, help build, repair, or nothing (full). */
export interface HoverHint {
  readonly x: number;
  readonly y: number;
  /** Content kind index: BUILDING_KINDS, or UNIT_KINDS when `unit` is set. */
  readonly kind: number;
  /** Over an enemy of a side at war, with soldiers selected: a right click attacks it. */
  readonly action: 'work' | 'build' | 'repair' | 'full' | 'attack';
  /** The side that owns the hovered thing (attack only). */
  readonly owner?: number;
  /** The hovered thing is a unit (attack only). */
  readonly unit?: boolean;
  readonly workers: number;
  readonly slots: number;
}

export const gameStore = createStore<GameUiState>(() => ({
  selection: { count: 0, byKind: [] },
  keyNames: {},
  drag: null,
  economy: null,
  placing: null,
  modal: null,
  sideView: null,
  mapType: null,
  saves: [],
  resume: null,
  saveNotice: null,
  // Smart citizens start off (owner's choice, 2026-11-10): citizens wait for orders or a rally point.
  settings: { language: DEFAULT_LANGUAGE, smartCitizens: false, edgePan: true, keyLayout: DEFAULT_LAYOUT, keyChanges: {}, showStats: false, sound: true, volume: 60, battleVolume: 70, music: true, musicVolume: 50, musicOrder: [], musicOff: [], graphics: 'auto', citiesOpen: false },
  graphicsLevel: null,
  songs: [],
  nowPlaying: null,
  forceStats: false,
  paused: false,
  tutorial: false,
  tutorialStep: 0,
  loading: false,
  fatal: null,
  orderMode: null,
  formation: 0,
  buildTab: 'economy',
  hover: null,
}));

export function useGame<T>(selector: (s: GameUiState) => T): T {
  return useStore(gameStore, selector);
}

/** HUD actions the app wires up; the UI never talks to the Worker directly. */
/** The menu's "let the seed decide" choice for an opponent's nation. */
export const RANDOM_NATION = 'random';
/** The menu's "let the seed decide" choice for the land; the app settles it before the match starts. */
export const RANDOM_MAP = 'random';

export interface HudActions {
  selectIdle?: (all: boolean) => void;
  /** The next soldier, engine or warship with nothing to do, with the camera on it. */
  selectIdleSoldier?: () => void;
  /** The army on screen, or all of it. */
  selectArmy?: (all: boolean) => void;
  /** Selects the side's hero and moves the camera to it (decision 0076). */
  selectHero?: () => void;
  /** `choice`: which of its nation's Great Works, for that building (decision 0092). */
  startPlacing?: (building: number, choice?: number) => void;
  train?: (unit: number) => void;
  cancelTrain?: (index: number) => void;
  /** Removes the selected building's rally point. */
  clearRally?: () => void;
  setSmartCitizens?: (enabled: boolean) => void;
  research?: (tech: number) => void;
  /** Stops the research at this Library and refunds it. */
  cancelResearch?: (library: number) => void;
  advanceAge?: () => void;
  cancelAdvance?: () => void;
  declareWar?: (side: number) => void;
  /** A gift of Wealth to a city-state (decision 0093). */
  sendGift?: (side: number) => void;
  propose?: (side: number, proposal: 'peace' | 'alliance' | 'trade') => void;
  respond?: (side: number, accept: boolean) => void;
  breakAlliance?: (side: number) => void;
  cancelTrade?: (side: number) => void;
  attackMoveMode?: () => void;
  /** The next left click on the ground sends the selected soldiers on patrol there and back (decision 0091). */
  patrolMode?: () => void;
  /** The selected soldiers hold their ground. */
  hold?: () => void;
  /** Chooses the formation for group moves and re-forms the selected soldiers in it. */
  setFormation?: (formation: number) => void;
  stop?: () => void;
  explore?: () => void;
  /** The selected missionaries leave to gather intelligence on a side (decision 0084). */
  gatherIntel?: (target: number) => void;
  /** Loaded transports in the selection put their army ashore where they lie (decision 0069). */
  unload?: () => void;
  /** The side's next Sea Trade level at the selected Harbor, and stopping it. */
  upgradeSeaTrade?: () => void;
  cancelSeaTrade?: () => void;
  /** Sends a party out from the selected Explorers' Guild (decision 0086). */
  sendExpedition?: (goal: number, trip: number) => void;
  demolish?: (handle: number) => void;
  upgradePolice?: () => void;
  saveGame?: () => void;
  sound?: (id: SoundId) => void;
  /** Plays a song now; the list goes on after it. */
  playSong?: (id: string) => void;
  /** `opponents`: nation id per other side in side order, or RANDOM_NATION. `map`: a land's id, or RANDOM_MAP. */
  startGame?: (nation: string, difficulty: string, format: string, opponents: readonly string[], map: string, victories: readonly string[], cityStates: number) => void;
  startTutorial?: () => void;
  /** Upgrades (decisions 0050, 0051): a soldier kind's next level at the selected building, and the selected tower's path. */
  upgradeUnit?: (unit: number) => void;
  cancelUnitUpgrade?: (unit: number) => void;
  upgradeBuilding?: (path: number) => void;
  cancelBuildingUpgrade?: () => void;
  /** The next level of a city work at the selected City Center, and stopping the one in progress (decision 0073). */
  upgradeCityWork?: (work: number) => void;
  cancelCityWork?: (work: number) => void;
  /** Continues the match the menu offers (GameUiState.resume). */
  continueGame?: () => void;
  mainMenu?: () => void;
  togglePause?: () => void;
  loadGame?: (id: string) => void;
  deleteSave?: (id: string) => void;
  refreshSaves?: () => void;
  selectUnits?: (handles: readonly number[]) => void;
  /** Moves the camera to a point in tile units (event feed, last alert). */
  focus?: (x: number, z: number) => void;
  downloadReplay?: () => void;
}

export const hudActions: HudActions = {};
