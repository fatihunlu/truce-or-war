import { StrictMode, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DebugOverlay } from './DebugOverlay.js';
import { Hud } from './Hud.js';
import { MainMenu } from './MainMenu.js';
import { useGame } from './game-store.js';
import { useDebug } from './store.js';
import type { Minimap } from './minimap.js';
import './ui.css';

export { t, formatNumber, showLanguage } from './i18n/index.js';
import { t, useLanguage } from './i18n/index.js';
export { debugActions, debugStore, type BenchResult, type BackendId, type DebugActions, type DebugState } from './store.js';
export { GRAPHICS_CHOICES, RANDOM_MAP, RANDOM_NATION, gameStore, hudActions, type GraphicsChoice, type GraphicsLevel, type GameUiState, type DragRect, type HoverHint, type HudActions, type ResumeSummary, type SaveSummary } from './game-store.js';
export { Minimap, type MinimapHandlers } from './minimap.js';
export { CityLabels } from './city-labels.js';
export { AttackWatch, SiegeWatch, attackItems, pushFeed, siegeItems, type AttackAlert } from './alerts.js';
export { initSettings, updateSettings } from './settings.js';
export { keysOf } from './keys.js';
export { readKeyboard } from './keys-ui.js';
export { orderedSongs, songsToPlay } from './song-list.js';
export type { GameSettings, SoundId } from './game-store.js';

let root: Root | null = null;

/** The stats overlay shows when asked for, and always when there is an error to report. */
function Stats() {
  const wanted = useGame((s) => s.settings.showStats || s.forceStats);
  const error = useDebug((d) => d.error);
  return wanted || error ? <DebugOverlay /> : null;
}

/** Full-screen overlays: the match loading, or the game unable to go on. */
function Screens() {
  const loading = useGame((s) => s.loading);
  const fatal = useGame((s) => s.fatal);
  if (fatal !== null) {
    return (
      <div className="tow-screen" role="alert" data-testid="fatal-screen">
        <h1>{t('app.fatalTitle')}</h1>
        <p>{t('app.fatalHint')}</p>
        <p className="tow-screen-detail">{fatal}</p>
        <div className="tow-screen-buttons">
          <button type="button" data-testid="fatal-reload" onClick={() => location.reload()}>{t('app.reload')}</button>
          <button type="button" data-testid="fatal-menu" onClick={() => location.assign(location.pathname)}>{t('menu.mainMenu')}</button>
        </div>
      </div>
    );
  }
  if (!loading) return null;
  return (
    <div className="tow-screen" data-testid="loading-screen">
      <h1>{t('app.title')}</h1>
      <p>{t('app.loading')}</p>
    </div>
  );
}

/**
 * Draws everything below again when the language changes. The children are made
 * anew each time, not passed in, or React would skip them; nothing is mounted
 * again, so the open settings page stays open.
 */
function Localized({ draw }: { draw: () => ReactNode }) {
  useLanguage();
  return draw();
}

/** Mounts the main menu instead of the game; `version` is the game's own, shown at the foot of every menu screen. */
export function mountMenu(el: HTMLElement, version: string): void {
  root ??= createRoot(el);
  root.render(
    <StrictMode>
      <Localized draw={() => <MainMenu version={version} />} />
    </StrictMode>,
  );
}

/** Mounts (or re-renders) the DOM overlay above the canvas. */
export function mountUi(el: HTMLElement, minimap: Minimap | null = null): void {
  root ??= createRoot(el);
  root.render(
    <StrictMode>
      <Localized
        draw={() => (
          <>
            <Hud minimap={minimap} />
            <Stats />
            <Screens />
          </>
        )}
      />
    </StrictMode>,
  );
}
