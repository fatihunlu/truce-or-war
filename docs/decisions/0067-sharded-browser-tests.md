# 0067: Browser tests in parallel shards

Status: accepted (owner, 2026-12-05)

The `browsers` job (decision 0013) ran the smoke tests and the three-browser determinism check one after the other, with a 15-minute limit. CI renders in software, about 4x slower than a development machine. On `develop` the job was already close to the limit (17 tests, 3.9 minutes locally). The new look added two tests and made a match about 20% slower to start (19 tests, 6.1 minutes locally, about 24 minutes in CI), so the job was cancelled at 15 minutes on PR #16.

Decision:
- **`e2e`** runs the Chromium smoke tests in four shards side by side: `pnpm test:e2e --fully-parallel --workers 1 --shard N/4`. `--fully-parallel` lets Playwright split the tests of one file; without it, all of `smoke.spec.ts` lands in one shard. One worker per shard, because parallel workers would share the CPU that renders and make timing-sensitive tests (Auto graphics stepping down) flaky. Limit: 25 minutes per shard.
- **`determinism`** runs the three-browser determinism check in its own job, alongside the shards.
- **`browsers`** waits for both and passes only when all of them passed. It keeps the name of the required status check, so branch protection needs no change.
- `playwright.config.ts` and local runs are unchanged.

Expected time: the slowest shard holds about 125 seconds of tests locally, so about 9 to 10 minutes in CI with set-up, instead of about 24.

Consequences:
- Every shard repeats install and build (about a minute each). Actions minutes are free for a public repository.
- Playwright splits by test count in file order, not by duration. If a shard grows past the limit, add a shard or move heavy tests apart.
- A long test asks for more time with `test.slow()`, which triples the configured timeout (180 s locally, 540 s in CI). A fixed `test.setTimeout(120_000)` was below CI's 180 s default: the graphics quality test takes about 200 s software-rendered and failed on some runs (2026-12-06), so the four long tests now use `test.slow()`.

Alternatives:
- **A longer limit only:** one line, but every PR would wait about 25 minutes, and the time keeps growing with each test.
- **Two workers in one job:** software rendering would share the runner's CPU, so it helps less and makes timing tests flaky.
