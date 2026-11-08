/**
 * Player settings, kept in this browser only. Storage can be blocked or
 * empty (private windows), so every access falls back to the defaults.
 */
import { gameStore, type GameSettings } from './game-store.js';

const KEY = 'truce-or-war.settings';

/** Reads saved settings over `defaults` into the store. */
export function initSettings(defaults: Partial<GameSettings> = {}): void {
  let saved: Partial<GameSettings> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<GameSettings>;
  } catch {
    saved = {};
  }
  gameStore.setState((s) => ({ settings: { ...s.settings, ...defaults, ...saved } }));
}

export function updateSettings(change: Partial<GameSettings>): void {
  gameStore.setState((s) => ({ settings: { ...s.settings, ...change } }));
  try {
    localStorage.setItem(KEY, JSON.stringify(gameStore.getState().settings));
  } catch {
    // The setting still applies for this session.
  }
}
