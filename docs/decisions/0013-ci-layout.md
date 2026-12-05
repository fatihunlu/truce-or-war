# 0013: CI layout, with browser tests in the Playwright image

Status: accepted (M1, owner)

Installing Chromium, Firefox and WebKit with `playwright install --with-deps` downloads hundreds of Ubuntu packages on every run. It took more than 17 minutes and came close to the job timeout.

Decision: two parallel jobs.
- **`check`** runs on a plain runner, with no browsers: lint, typecheck, unit and determinism tests, build, bench and matches.
- **`browsers`** runs in `mcr.microsoft.com/playwright:v<version>-noble`, which has all three browsers and their system libraries preinstalled. It builds the app, then runs the e2e smoke tests and the three-browser determinism check. `HOME=/root` is set because Firefox refuses to start as root otherwise.

Since decision 0067, the browser tests run as four `e2e` shards and a `determinism` job side by side, and `browsers` only gathers their results.

The image tag must equal the `@playwright/test` version. `tools/src/ci-playwright.test.ts` fails if they drift apart, so upgrade both together.
