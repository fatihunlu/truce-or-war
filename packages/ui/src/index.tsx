import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DebugOverlay } from './DebugOverlay.js';
import './ui.css';

export { t, formatNumber } from './i18n/index.js';
export { debugStore, type BenchResult, type BackendId, type DebugState } from './store.js';

/** Mounts the DOM overlay above the canvas. */
export function mountUi(el: HTMLElement): void {
  createRoot(el).render(
    <StrictMode>
      <DebugOverlay />
    </StrictMode>,
  );
}
