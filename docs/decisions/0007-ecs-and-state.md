# 0007: ECS layout, commands and state hashing

Status: accepted (M1)

**Entities.** Slots in a fixed-capacity store (default 4,096, max 65,536). A handle is `generation * 65536 + slot`. Generations start at 1, so handle 0 is never valid, and they change when a slot is freed, so stale handles in commands or the UI are rejected. Systems iterate slots in ascending order.

**Components.** Typed-array columns declared in one table (`COLUMN_DEFS` in `ecs/columns.ts`), plus a `mask` column of component bits. There is no generic query engine: a system loops over slots and tests the mask. Hashing and snapshots iterate the column table, so a new column is covered automatically. The table is append-only, because its order is the hash and snapshot order. Freed slots are zeroed.

**Commands.** Defined in `protocol` (`move`, `stop` so far), so the UI, the AI and replays share them. `submitCommand` schedules a command `INPUT_DELAY_TICKS` (2, i.e. 100 ms) ahead with a per-player sequence number. `scheduleCommand` accepts pre-scheduled commands (replays, future lockstep peers) and rejects past ticks. The queue is kept sorted by (tick, player, seq) and drained at the start of each tick. Execution validates ownership and liveness and ignores invalid units, so human and AI commands go through one path.

**Tick.** `step()` runs due commands, then systems in a fixed list, then increments the tick.

**State coverage.** `visitState()` emits every piece of gameplay state as 32-bit words: header, RNG streams, sequence counters, entity store, columns up to the high-water mark, and pending commands. `hashState()` (a 64-bit FNV-1a and murmur3 pair, as 16 hex characters) and `snapshotWorld()` (little-endian words with magic `TOWS` and a version) both consume that one stream, so they cannot disagree about coverage. `restoreWorld()` reads the same order back and rejects bad magic, unknown versions, truncation and trailing data.

**Rule:** all gameplay state must be reachable from `World` and emitted by `visitState()`. A test mutates each column and checks that the hash changes.

**Measured (Node, 500 moving units):** tick 0.04 ms, `hashState` 0.13 ms, snapshot 0.18 ms and 20 KB.
