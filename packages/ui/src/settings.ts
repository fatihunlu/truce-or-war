/**
 * Player settings, kept in this browser only. Storage can be blocked or
 * empty (private windows), so every access falls back to the defaults.
 */
import { gameStore, type GameSettings } from './game-store.js';
import { cleanKeys } from './keys.js';

const KEY = 'truce-or-war.settings';
/**
 * Stored settings format. Version 2 turned smart citizens off by default; a
 * version 1 record stored every setting, so its smart-citizens value is
 * dropped once to let the new default apply.
 */
const VERSION = 2;

type Stored = Partial<GameSettings> & { v?: number };

/** Reads saved settings over `defaults` into the store. */
export function initSettings(defaults: Partial<GameSettings> = {}): void {
  let saved: Stored;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Stored;
  } catch {
    saved = {};
  }
  const { v, ...values } = saved;
  if ((v ?? 1) < VERSION) delete values.smartCitizens;
  gameStore.setState((s) => ({ settings: { ...s.settings, ...defaults, ...values, ...cleanKeys(values.keyLayout, values.keyChanges) } }));
}

export function updateSettings(change: Partial<GameSettings>): void {
  gameStore.setState((s) => ({ settings: { ...s.settings, ...change } }));
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...gameStore.getState().settings, v: VERSION }));
  } catch {
    // The setting still applies for this session.
  }
}
