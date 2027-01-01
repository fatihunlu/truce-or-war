/**
 * Saved games: everything needed to continue a match exactly where it was.
 *
 * A save holds the simulation snapshot, each AI's options and memory (which
 * are not simulation state) and the replay log so far, so a replay recorded
 * across a save still verifies from the start of the match. Saves refuse to
 * load when the format or the game's rules have changed.
 */
import { SAVE_VERSION, type AiSave, type MatchSetup, type SaveGame } from '@truce-or-war/protocol';
import { ReplayRecorder, SNAPSHOT_VERSION, contentFingerprint, restoreWorld, snapshotWorld, type World } from '@truce-or-war/sim';
import { AiPlayer } from './ai.js';

export function createSave(w: World, ais: readonly AiPlayer[], recorder: ReplayRecorder, setup: MatchSetup): SaveGame {
  const ai: AiSave[] = ais.map((a) => ({ player: a.player, options: a.options, memory: a.saveMemory() }));
  return { version: SAVE_VERSION, content: contentFingerprint(), setup, tick: w.tick, snapshot: snapshotWorld(w), ai, replay: recorder.log() };
}

export type SaveCode = 'save.version' | 'save.content' | 'save.corrupt';

export type LoadResult =
  | { readonly ok: true; readonly world: World; readonly ais: AiPlayer[]; readonly recorder: ReplayRecorder; readonly setup: MatchSetup }
  | { readonly ok: false; readonly code: SaveCode };

/** The snapshot format version, read from the snapshot's header, or -1 when it is too short. */
function snapshotVersion(bytes: Uint8Array): number {
  return bytes.byteLength < 8 ? -1 : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true);
}

export function loadSave(save: SaveGame): LoadResult {
  if (save.version !== SAVE_VERSION) return { ok: false, code: 'save.version' };
  if (save.content !== contentFingerprint()) return { ok: false, code: 'save.content' };
  const version = snapshotVersion(save.snapshot);
  if (version === -1) return { ok: false, code: 'save.corrupt' };
  if (version !== SNAPSHOT_VERSION) return { ok: false, code: 'save.version' };
  try {
    const world = restoreWorld(save.snapshot, save.setup.teams, save.setup.victories);
    if (world.tick !== save.tick) return { ok: false, code: 'save.corrupt' };
    const ais = save.ai.map((a) => {
      const player = new AiPlayer(a.player, a.options);
      player.loadMemory(a.memory);
      return player;
    });
    return { ok: true, world, ais, recorder: new ReplayRecorder(save.setup, save.replay), setup: save.setup };
  } catch {
    return { ok: false, code: 'save.corrupt' };
  }
}
