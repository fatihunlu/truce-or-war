import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { DigestMessage } from '@truce-or-war/protocol';

export interface DragRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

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
  readonly modal: 'tech' | 'score' | 'diplomacy' | null;
  /** Attack-move mode: the next left click on the ground orders an attack-move. */
  readonly attackMove: boolean;
}

export const gameStore = createStore<GameUiState>(() => ({
  selection: { count: 0, byKind: [] },
  drag: null,
  economy: null,
  placing: null,
  modal: null,
  attackMove: false,
}));

export function useGame<T>(selector: (s: GameUiState) => T): T {
  return useStore(gameStore, selector);
}

/** HUD actions the app wires up; the UI never talks to the Worker directly. */
export interface HudActions {
  selectIdle?: (all: boolean) => void;
  startPlacing?: (building: number) => void;
  train?: (unit: number) => void;
  cancelTrain?: (index: number) => void;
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
  selectUnits?: (handles: readonly number[]) => void;
  downloadReplay?: () => void;
  playAgain?: () => void;
}

export const hudActions: HudActions = {};
