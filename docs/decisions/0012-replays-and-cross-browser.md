# 0012: Replays and the cross-browser determinism check

Status: accepted (M1)

**Format** (in `protocol`, since it is a shared file format): `Replay` holds
- a version;
- a content fingerprint (FNV-1a of the simulation-relevant content tables);
- the `MatchSetup` (seed, players, units per side);
- the tick count;
- every command as a `ScheduledCommand` plus the tick it was **issued** on;
- hash checkpoints;
- the final hash.

It is JSON. There is no binary packing until replays grow large.

**Why the issue tick.** Pending commands are part of the hashed state. Replays re-issue each command on its original issue tick, so the queue, and every checkpoint hash, matches the live run exactly. Live checkpoints are taken just before a step, after that tick's commands have arrived. Commands issued on the final tick are scheduled before the final hash.

**Pieces** (`sim/src/replay.ts`):
- `createMatch(setup)`: the one way to build a standard match, shared by the Worker, the tools and the tests.
- `ReplayRecorder`: records commands and checkpoints.
- `runReplay(replay, beforeStep?)`: re-simulates a replay. The hook lets tests snapshot and restore mid-replay.
- `verifyReplay`: reports the first mismatching checkpoint and whether the content matches.
- `scriptedOrders`: deterministic scripted input until the AI exists.

**Tools.**
- `pnpm matches`: records a replay per seed to `tools/out/replays/`, then re-verifies it from scratch.
- `pnpm replay -- <file>`: verifies any replay, including ones downloaded from the game's debug overlay (the Worker records the human's commands, with a checkpoint every 100 ticks).

**Cross-browser.** `tools/fixtures/determinism-replay.json` is a checked-in 600-tick, 4-side, 500-unit scripted match recorded in Node.
- `apps/web/determinism.html` replays it in the page's JS engine.
- `e2e/determinism.spec.ts` asserts that every checkpoint and the final hash equal the Node recording in Chromium, Firefox and WebKit (`pnpm test:determinism:browsers`, also in CI).
- `tools/src/fixture.determinism.test.ts` fails if the fixture stops replaying in Node, so it cannot silently go stale.
- Regenerate it deliberately with `pnpm --filter @truce-or-war/tools determinism:fixture`.
