/** Matches that are saved and taken up again, for the tests of saved games. */
import type { MatchSetup, SaveGame } from '@truce-or-war/protocol';
import { ReplayRecorder, createMatch, step, submitCommand, type World } from '@truce-or-war/sim';
import { DEFAULT_AI, createOpponents, type AiPlayer } from './ai.js';
import { createSave, loadSave } from './save.js';
import { MIN } from './testing.js';

// This package compiles without DOM or Node types; tests run where it exists.
declare function structuredClone<T>(value: T): T;

export interface Match {
  w: World;
  ais: AiPlayer[];
  recorder: ReplayRecorder;
  setup: MatchSetup;
}

export function newMatch(setup: MatchSetup): Match {
  const { world: w } = createMatch(setup);
  const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: 2 * MIN }, 'hard');
  return { w, ais, recorder: new ReplayRecorder(setup), setup };
}

/** Plays like the Worker does: AI commands, then a checkpoint, then the step. Returns the command log. */
export function play(m: Match, ticks: number): string[] {
  const log: string[] = [];
  for (let i = 0; i < ticks; i++) {
    for (const ai of m.ais) {
      for (const cmd of ai.think(m.w)) {
        m.recorder.record(m.w.tick, submitCommand(m.w, ai.player, cmd));
        log.push(`${m.w.tick}:${ai.player}:${JSON.stringify(cmd)}`);
      }
    }
    if (m.w.tick % 100 === 0) m.recorder.checkpoint(m.w);
    step(m.w);
  }
  return log;
}

export function saved(m: Match): SaveGame {
  // What IndexedDB and postMessage do to the data.
  return structuredClone(createSave(m.w, m.ais, m.recorder, m.setup));
}

export function resume(save: SaveGame): Match {
  const r = loadSave(save);
  if (!r.ok) throw new Error(r.code);
  return { w: r.world, ais: r.ais, recorder: r.recorder, setup: r.setup };
}

export const SETUP: MatchSetup = { seed: 11, playerCount: 4, unitsPerSide: 0, difficulties: ['normal', 'hard', 'hard', 'hard'] };
