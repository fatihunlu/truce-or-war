import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DebugOverlay } from './DebugOverlay.js';
import { Hud } from './Hud.js';
import { MainMenu } from './MainMenu.js';
import { useGame } from './game-store.js';
import { useDebug } from './store.js';
import type { Minimap } from './minimap.js';
import './ui.css';

export { t, formatNumber } from './i18n/index.js';
export { debugActions, debugStore, type BenchResult, type BackendId, type DebugActions, type DebugState } from './store.js';
export { gameStore, hudActions, type GameUiState, type DragRect, type HudActions, type SaveSummary } from './game-store.js';
export { Minimap, type MinimapHandlers } from './minimap.js';
export { initSettings, updateSettings } from './settings.js';
export type { GameSettings, SoundId } from './game-store.js';

let root: Root | null = null;

/** The stats overlay shows when asked for, and always when there is an error to report. */
function Stats() {
  const wanted = useGame((s) => s.settings.showStats || s.forceStats);
  const error = useDebug((d) => d.error);
  return wanted || error ? <DebugOverlay /> : null;
}

/** Mounts the main menu instead of the game. */
export function mountMenu(el: HTMLElement): void {
  root ??= createRoot(el);
  root.render(
    <StrictMode>
      <MainMenu />
    </StrictMode>,
  );
}

/** Mounts (or re-renders) the DOM overlay above the canvas. */
export function mountUi(el: HTMLElement, minimap: Minimap | null = null): void {
  root ??= createRoot(el);
  root.render(
    <StrictMode>
      <Hud minimap={minimap} />
      <Stats />
    </StrictMode>,
  );
}
