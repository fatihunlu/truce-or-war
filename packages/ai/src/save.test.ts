import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, type SaveGame } from '@truce-or-war/protocol';
import { hashState, verifyReplay } from '@truce-or-war/sim';
import { loadSave } from './save.js';
import { SETUP, newMatch, play, resume, saved } from './save-testing.js';
import { MIN } from './testing.js';

describe('saved games', () => {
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
