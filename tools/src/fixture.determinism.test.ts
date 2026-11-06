/**
 * The checked-in browser fixture must still replay exactly in Node; if rules
 * or content change, regenerate it deliberately (see determinism-fixture.ts).
 */
import { describe, expect, it } from 'vitest';
import type { Replay } from '@truce-or-war/protocol';
import { verifyReplay } from '@truce-or-war/sim';
import fixture from '../fixtures/determinism-replay.json';

describe('cross-browser determinism fixture', () => {
  it('replays exactly in Node', () => {
    const v = verifyReplay(fixture as Replay);
    expect(v.contentMatches).toBe(true);
    expect(v.firstMismatch).toBeNull();
    expect(v.finalHash).toBe(fixture.finalHash);
  });
});
