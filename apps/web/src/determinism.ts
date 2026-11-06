/**
 * Developer page: replays the checked-in fixture in this browser's JS engine
 * and exposes the hashes for Playwright to compare with the Node recording.
 */
import type { Replay, ReplayCheckpoint } from '@truce-or-war/protocol';
import { runReplay, verifyReplay } from '@truce-or-war/sim';
import fixture from '../../../tools/fixtures/determinism-replay.json';

declare global {
  interface Window {
    __towDeterminism?: { finalHash: string; checkpoints: readonly ReplayCheckpoint[]; ok: boolean; ms: number };
  }
}

const replay = fixture as Replay;
const t0 = performance.now();
const r = runReplay(replay);
const ms = performance.now() - t0;
const ok = verifyReplay(replay).ok;
window.__towDeterminism = { finalHash: r.finalHash, checkpoints: r.checkpoints, ok, ms };
document.getElementById('out')!.textContent = JSON.stringify(window.__towDeterminism, null, 2);
