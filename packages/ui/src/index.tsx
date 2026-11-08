import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DebugOverlay } from './DebugOverlay.js';
import { Hud } from './Hud.js';
import type { Minimap } from './minimap.js';
import './ui.css';

export { t, formatNumber } from './i18n/index.js';
export { debugActions, debugStore, type BenchResult, type BackendId, type DebugActions, type DebugState } from './store.js';
export { gameStore, hudActions, type GameUiState, type DragRect, type HudActions, type SaveSummary } from './game-store.js';
export { Minimap, type MinimapHandlers } from './minimap.js';

let root: Root | null = null;

/** Mounts (or re-renders) the DOM overlay above the canvas. */
export function mountUi(el: HTMLElement, minimap: Minimap | null = null): void {
  root ??= createRoot(el);
  root.render(
    <StrictMode>
      <Hud minimap={minimap} />
      <DebugOverlay />
    </StrictMode>,
  );
}
