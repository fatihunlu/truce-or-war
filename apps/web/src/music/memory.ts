/** Where the music was, kept for this browser tab: the menu and every match are pages of their own (decision 0079). */
import type { MusicMemory } from './player.js';

const KEY = 'truce-or-war.music';

export function readMemory(): MusicMemory | null {
  try {
    const m = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as MusicMemory | null;
    if (!m?.turns?.song || !m.turns.tune) return null;
    const p = m.place;
    return { turns: m.turns, place: p && Number.isFinite(p.seed) && Number.isFinite(p.at) && p.at >= 0 ? p : null };
  } catch {
    return null;
  }
}

export function writeMemory(memory: MusicMemory): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // The next page starts the music afresh.
  }
}
