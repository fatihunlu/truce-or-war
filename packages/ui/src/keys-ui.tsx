/** The key table (keys.ts) at work: labels on buttons, and what each key press does. */
import { useEffect, useRef } from 'react';
import { t } from './i18n/index.js';
import { gameStore, hudActions, useGame, type GameUiState } from './game-store.js';
import { feedStore } from './alerts.js';
import { TILE_ACTIONS, actionOf, chordLabel, isCamera, keysOf, type KeyAction } from './keys.js';

const named = (key: string): string => t(`keys.name.${key}`);

/** The label of an action's keys: the first one, or the first `count` with a stroke between. */
function labelOf(s: Pick<GameUiState, 'settings' | 'keyNames'>, action: KeyAction, count: number): string {
  return keysOf(s.settings, action).slice(0, count).map((c) => chordLabel(c, s.keyNames, named)).join(' / ');
}

/** The key shown on an action's button; follows the settings. */
export function useKeyLabel(action: KeyAction, count = 1): string {
  return useGame((s) => labelOf(s, action, count));
}

/** Names any chord as the player's keyboard shows it. */
export function useChordLabel(): (chord: string) => string {
  const names = useGame((s) => s.keyNames);
  return (chord) => chordLabel(chord, names, named);
}

/** The keys that move the camera, in one word: "WASD", or "the arrow keys". */
export function useCameraKeys(): string {
  const [up, left, down, right] = [useKeyLabel('cameraUp'), useKeyLabel('cameraLeft'), useKeyLabel('cameraDown'), useKeyLabel('cameraRight')];
  if (up === '↑' && left === '←' && down === '↓' && right === '→') return t('keys.arrows');
  const all = [up, left, down, right];
  return all.every((k) => k.length === 1) ? all.join('') : all.join(' ');
}

/** Asks the browser what the player's keyboard prints on each key, where it can tell. */
export async function readKeyboard(): Promise<void> {
  const keyboard = (navigator as { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } }).keyboard;
  try {
    const map = await keyboard?.getLayoutMap?.();
    if (map) gameStore.setState({ keyNames: Object.fromEntries(map) });
  } catch {
    // Not allowed here: the names of a standard keyboard serve.
  }
}

/** The key of a dock's tile at this place, in its corner. */
export function TileKey({ slot }: { slot: number }) {
  const action = TILE_ACTIONS[slot];
  return action ? <KeyCap action={action} className="tow-tile-key tow-tile-key-left" /> : null;
}

function KeyCap({ action, className }: { action: KeyAction; className: string }) {
  return <span className={className}>{useKeyLabel(action)}</span>;
}

interface TileKeys {
  /** The tile at this place of the open dock, as if clicked. */
  press(slot: number): void;
  /** The next tab of the dock, if it has any. */
  nextTab?(): void;
}

/** The dock on screen that the tile keys work, if any. */
let dock: { readonly current: TileKeys } | null = null;

/** Puts the tile keys to work on a dock while it is on screen. */
export function useTileKeys(keys: TileKeys): void {
  const latest = useRef(keys);
  latest.current = keys;
  useEffect(() => {
    dock = latest;
    return () => {
      if (dock === latest) dock = null;
    };
  }, []);
}

const WINDOWS = { techTree: 'tech', score: 'score', diplomacy: 'diplomacy' } as const;

/** Does what a key asks for. False when the key means nothing now, so the browser may have it. */
function perform(action: KeyAction): boolean {
  if (action === 'pause') {
    hudActions.togglePause?.();
    return true;
  }
  if (action === 'lastEvent') {
    // Jump to the newest event with a place, even after its line has faded.
    const place = feedStore.getState().lastPlace;
    if (place) hudActions.focus?.(place.x, place.z);
    return true;
  }
  const { modal } = gameStore.getState();
  if (action === 'techTree' || action === 'score' || action === 'diplomacy') {
    const window = WINDOWS[action];
    gameStore.setState({ modal: modal === window ? null : window });
    return true;
  }
  // Behind an open window nothing is ordered.
  if (modal) return false;
  const slot = TILE_ACTIONS.indexOf(action);
  if (slot >= 0) {
    dock?.current.press(slot);
    return dock !== null;
  }
  switch (action) {
    case 'nextTab':
      if (!dock?.current.nextTab) return false;
      dock.current.nextTab();
      return true;
    case 'attackMove':
      hudActions.attackMoveMode?.();
      return true;
    case 'stop':
      hudActions.stop?.();
      return true;
    case 'hold':
      hudActions.hold?.();
      return true;
    case 'patrol':
      hudActions.patrolMode?.();
      return true;
    case 'explore':
      hudActions.explore?.();
      return true;
    case 'idleCitizen':
      hudActions.selectIdle?.(false);
      return true;
    case 'idleSoldier':
      hudActions.selectIdleSoldier?.();
      return true;
    case 'armyOnScreen':
      hudActions.selectArmy?.(false);
      return true;
    case 'armyAll':
      hudActions.selectArmy?.(true);
      return true;
    default:
      return false;
  }
}

/** Listens to the keys while a match is on screen. The camera reads its own keys (setCameraKeys in render). */
export function useMatchKeys(): void {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      // First of all, and also from a slider or switch. A prevented Escape counts: VS Code's built-in browser
      // prevents every one, and our own lists and windows that keep Escape for themselves stop it on its way here.
      if (ev.code === 'Escape') {
        if (!ev.ctrlKey && !ev.altKey && !ev.metaKey && gameStore.getState().modal) gameStore.setState({ modal: null });
        return;
      }
      const target = ev.target as HTMLElement | null;
      if (ev.defaultPrevented || (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'))) return;
      const action = actionOf(gameStore.getState().settings, ev);
      if (!action || isCamera(action)) return;
      // A focused button keeps Space, and Shift+Tab still walks the buttons.
      if (ev.code === 'Space' && target?.tagName === 'BUTTON') return;
      if (action === 'nextTab' && ev.shiftKey) return;
      // A key held down acts once, not on and off.
      if (ev.repeat || perform(action)) ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
