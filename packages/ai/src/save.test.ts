import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, type MatchSetup, type SaveGame } from '@truce-or-war/protocol';
import { ReplayRecorder, createMatch, hashState, step, submitCommand, verifyReplay, type World } from '@truce-or-war/sim';
import { DEFAULT_AI, createOpponents, type AiPlayer } from './ai.js';
import { createSave, loadSave } from './save.js';

const MIN = 20 * 60;

// This package compiles without DOM or Node types; tests run where it exists.
declare function structuredClone<T>(value: T): T;

interface Match {
  w: World;
  ais: AiPlayer[];
  recorder: ReplayRecorder;
  setup: MatchSetup;
}

function newMatch(setup: MatchSetup): Match {
  const { world: w } = createMatch(setup);
  const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: 2 * MIN }, 'hard');
  return { w, ais, recorder: new ReplayRecorder(setup), setup };
}

/** Plays like the Worker does: AI commands, then a checkpoint, then the step. Returns the command log. */
function play(m: Match, ticks: number): string[] {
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

function saved(m: Match): SaveGame {
  // What IndexedDB and postMessage do to the data.
  return structuredClone(createSave(m.w, m.ais, m.recorder, m.setup));
}

function resume(save: SaveGame): Match {
  const r = loadSave(save);
  if (!r.ok) throw new Error(r.code);
  return { w: r.world, ais: r.ais, recorder: r.recorder, setup: r.setup };
}

const SETUP: MatchSetup = { seed: 11, playerCount: 4, unitsPerSide: 0, difficulties: ['normal', 'hard', 'hard', 'hard'] };

describe('saved games', () => {
  it('continue with the same state hash and the same AI commands as an uninterrupted match', () => {
    const a = newMatch(SETUP);
    play(a, 7 * MIN);
    const b = resume(saved(a));
    expect(hashState(b.w)).toBe(hashState(a.w));
    expect(play(b, 5 * MIN)).toEqual(play(a, 5 * MIN));
    expect(hashState(b.w)).toBe(hashState(a.w));
  }, 120_000);

  it('hold through a revolt, officers on duty and a war', () => {
    const a = newMatch({ ...SETUP, scenario: 'unrest' });
    play(a, 2 * MIN);
    const b = resume(saved(a));
    play(a, 3 * MIN);
    play(b, 3 * MIN);
    expect(hashState(b.w)).toBe(hashState(a.w));
  }, 120_000);

  it('can be saved and loaded again and again', () => {
    const a = newMatch(SETUP);
    play(a, MIN);
    let b = resume(saved(a));
    for (let i = 0; i < 3; i++) {
      play(a, MIN);
      play(b, MIN);
      b = resume(saved(b));
    }
    expect(hashState(b.w)).toBe(hashState(a.w));
  }, 120_000);

  it('keep the replay whole: one recorded across a save verifies from the start', () => {
    const a = newMatch(SETUP);
    play(a, 2 * MIN);
    const b = resume(saved(a));
    play(b, 2 * MIN);
    const v = verifyReplay(b.recorder.finish(b.w));
    expect(v.ok).toBe(true);
  }, 120_000);

  it('do not share state with the match they were taken from', () => {
    const a = newMatch(SETUP);
    play(a, MIN);
    const save = saved(a);
    const before = save.replay.commands.length;
    play(a, MIN);
    expect(save.replay.commands.length).toBe(before);
    expect(save.tick).toBe(MIN);
  }, 120_000);
});

describe('refusing a bad save', () => {
  const base = (): SaveGame => saved(newMatch(SETUP));
  const code = (s: SaveGame): string => {
    const r = loadSave(s);
    return r.ok ? 'ok' : r.code;
  };

  it('accepts a good one', () => {
    expect(code(base())).toBe('ok');
  });

  it('refuses another save format', () => {
    expect(code({ ...base(), version: SAVE_VERSION + 1 })).toBe('save.version');
  });

  it('refuses a save made under different rules', () => {
    expect(code({ ...base(), content: 'deadbeef' })).toBe('save.content');
  });

  it('refuses a snapshot in an older format', () => {
    const s = base();
    const bytes = s.snapshot.slice();
    new DataView(bytes.buffer).setUint32(4, 1, true);
    expect(code({ ...s, snapshot: bytes })).toBe('save.version');
  });

  it('refuses damaged data instead of crashing', () => {
    const s = base();
    expect(code({ ...s, snapshot: s.snapshot.slice(0, 4) })).toBe('save.corrupt');
    expect(code({ ...s, snapshot: s.snapshot.slice(0, 1000) })).toBe('save.corrupt');
    expect(code({ ...s, tick: s.tick + 1 })).toBe('save.corrupt');
  });
});
