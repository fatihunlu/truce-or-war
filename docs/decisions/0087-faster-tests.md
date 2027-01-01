# 0087: Faster tests, and the same code tested once

Status: **built, waiting for the owner's review** (2026-12-28, `feature/v0.8.0`, not committed). Changes decisions [0040](0040-static-deployment.md) (what starts a deploy) and [0067](0067-sharded-browser-tests.md) (jobs of CI).

Owner's request: the tests take too long, and so do the GitHub Actions runs and every piece of work that waits for them.

## What was slow

- **Browser tests:** without a graphics card the browser draws the scene on the processor, at about 3 frames a second, and a click took about 3 seconds. 24 of the 26 tests need no picture; they paid for it all the same.
- **Unit tests:** Vitest runs files side by side, but one after another inside a file. A few files held most of the long AI matches, so the other threads waited for them.
- **Long matches ran to the end** even when what the test looks for had happened in the first minutes.
- **CI tested the same code four times for a release:** the pull request into `develop`, `develop` after the merge, the pull request into `main`, and `main` after that. v0.7.0 needed seven runs and 2 h 13 min from the first run to the deploy.

## Decision

1. **Browser tests draw only where a test looks at the scene.** The two tests tagged `@draws` do; in the others the WebGL draw calls do nothing, and neither does the copy of the finished picture (`blitFramebuffer`): without that part, copies of empty pictures piled up in the browser and the next page load waited 20 seconds for them. Everything else runs as in the game: the simulation, the panels, models, clicks and frames. `pnpm test:e2e:webgpu`, run locally on a real graphics card, still draws every test.
2. **Long AI tests have files of their own** (`ai-growth`, `ai-war`, `ai-sea`, `ai-siege`, `save-continue`), with shared helpers in `testing.ts` and `save-testing.ts`.
3. **Long matches stop once the test has its answer** (`playUntil`). The time limit stays, so a match in which it never happens still fails.
4. **CI tests the same code once.** It runs on pull requests, except into `main`, and on `develop` after a merge: two runs for a release instead of four. A pull request from `develop` into `main` shows the checks of `develop`'s own commit, so the required checks `check` and `browsers` stay in force.
5. **A deploy starts from the push to `main`.** It first compares: if the content is that of the merged branch and both required checks passed there, it builds and publishes. Otherwise, as with an urgent fix straight to `main`, all of CI runs first. Nothing reaches players untested.
6. **CI's checks without browsers run side by side:** static checks, unit tests, and AI matches. `check` waits for all three and keeps its name. The separate run of the determinism tests is gone, because `pnpm test` includes them.
7. **`pnpm test:changed`** runs only the unit tests that uncommitted changes can reach.

## A test that could not fail

The "renders with …" tests counted the colours of the page to prove that something was drawn. The panels alone gave 468 colours, so the tests passed with an empty scene. They now hide the panels first: an empty scene has 1 colour, and the test asks for more than 200.

## Measured on the development machine

| | Before | After |
|---|---|---|
| Unit tests, all threads | 131 s | 42 s |
| Unit tests, 3 workers as on GitHub | 141 s | 86 s |
| Browser tests, one worker | 648 s | 216 s |

The time on GitHub is not measured yet: the first pull request will show it.

## Tried and left out

- **Low graphics quality in the browser tests:** no gain (646 s).
- **Several browser workers on one machine:** four workers without drawing took 79 s, but one timing test failed. Decision 0067 keeps one worker a shard.

## Consequences

- An urgent fix that goes straight to `main` gets no run from its pull request. Start CI by hand on its branch (Actions, CI, Run workflow) so the required checks appear.
- A new browser test that looks at the scene needs the tag: `test('…', DRAWS, …)`. Without it the picture is empty.
- The `github-pages` environment needs only `main` from now on. `develop` can stay allowed; it is no longer used.
- The path "already tested, publish at once" is proven only by the next release. Checked beforehand: the last eight merges into `main` all had the content of the branch they merged, and the check query finds both checks on v0.7.0's commit.
