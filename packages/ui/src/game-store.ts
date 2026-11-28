import { createStore } from 'zustand/vanilla';
import type { BuildingCategory } from '@truce-or-war/content';
import { useStore } from 'zustand';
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

/** Player settings; see settings.ts. */
export interface GameSettings {
  readonly smartCitizens: boolean;
  readonly edgePan: boolean;
  readonly showStats: boolean;
  /** Sound volume, 0-100. */
  readonly volume: number;
}

export type SoundId = 'click' | 'order' | 'build' | 'hit1' | 'hit2' | 'hit3' | 'notice' | 'age' | 'war' | 'alarm' | 'research' | 'victory' | 'defeat';

/** Throttled UI digest written by the app; React reads it. */
export interface GameUiState {
  /** Selected unit count and per-kind counts as [kindIndex, count]. */
  readonly selection: { readonly count: number; readonly byKind: readonly (readonly [number, number])[] };
  /** Box-selection rectangle in client pixels while dragging. */
  readonly drag: DragRect | null;
  /** Latest economy digest from the Worker. */
  readonly economy: DigestMessage | null;
  /** Building placement mode: kind being placed and the latest placement code. */
  readonly placing: { readonly building: number; readonly code: string } | null;
  /** Open modal panel, if any. */
  readonly modal: 'tech' | 'score' | 'diplomacy' | 'saves' | null;
  /** Saved games, newest first. */
  readonly saves: readonly SaveSummary[];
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
  /** Attack-move mode: the next left click on the ground orders an attack-move. */
  readonly attackMove: boolean;
  /** Open tab of the build bar. */
  readonly buildTab: BuildingCategory;
  /** The own building under the cursor that the selected citizens can act on, and where the cursor is. */
  readonly hover: HoverHint | null;
}

/** What a right click on the hovered building would do: work there, help build, repair, or nothing (full). */
export interface HoverHint {
  readonly x: number;
  readonly y: number;
  /** Building kind (content BUILDING_KINDS index). */
  readonly kind: number;
  readonly action: 'work' | 'build' | 'repair' | 'full';
  readonly workers: number;
  readonly slots: number;
}

export const gameStore = createStore<GameUiState>(() => ({
  selection: { count: 0, byKind: [] },
  drag: null,
  economy: null,
  placing: null,
  modal: null,
  saves: [],
  saveNotice: null,
  // Smart citizens start off (owner's choice, 2026-11-10): citizens wait for orders or a rally point.
  settings: { smartCitizens: false, edgePan: true, showStats: false, volume: 60 },
  forceStats: false,
  paused: false,
  tutorial: false,
  loading: false,
  fatal: null,
  attackMove: false,
  buildTab: 'economy',
  hover: null,
}));

export function useGame<T>(selector: (s: GameUiState) => T): T {
  return useStore(gameStore, selector);
}

/** HUD actions the app wires up; the UI never talks to the Worker directly. */
/** The menu's "let the seed decide" choice for an opponent's nation. */
export const RANDOM_NATION = 'random';

export interface HudActions {
  selectIdle?: (all: boolean) => void;
  startPlacing?: (building: number) => void;
  train?: (unit: number) => void;
  cancelTrain?: (index: number) => void;
  /** Removes the selected building's rally point. */
  clearRally?: () => void;
  setSmartCitizens?: (enabled: boolean) => void;
  research?: (tech: number) => void;
  cancelResearch?: () => void;
  advanceAge?: () => void;
  cancelAdvance?: () => void;
  declareWar?: (side: number) => void;
  propose?: (side: number, proposal: 'peace' | 'alliance' | 'trade') => void;
  respond?: (side: number, accept: boolean) => void;
  breakAlliance?: (side: number) => void;
  cancelTrade?: (side: number) => void;
  attackMoveMode?: () => void;
  stop?: () => void;
  explore?: () => void;
  demolish?: (handle: number) => void;
  upgradePolice?: () => void;
  saveGame?: () => void;
  sound?: (id: SoundId) => void;
  /** `opponents`: nation id per other side in side order, or RANDOM_NATION. */
  startGame?: (nation: string, difficulty: string, format: string, opponents: readonly string[]) => void;
  startTutorial?: () => void;
  mainMenu?: () => void;
  togglePause?: () => void;
  loadGame?: (id: string) => void;
  deleteSave?: (id: string) => void;
  refreshSaves?: () => void;
  selectUnits?: (handles: readonly number[]) => void;
  /** Moves the camera to a point in tile units (event feed, last alert). */
  focus?: (x: number, z: number) => void;
  downloadReplay?: () => void;
  playAgain?: () => void;
}

export const hudActions: HudActions = {};
