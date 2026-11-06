import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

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
}

export const gameStore = createStore<GameUiState>(() => ({
  selection: { count: 0, byKind: [] },
  drag: null,
}));

export function useGame<T>(selector: (s: GameUiState) => T): T {
  return useStore(gameStore, selector);
}
