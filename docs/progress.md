# Progress

**Current milestone:** M1, simulation core. In progress.
**M0:** approved by the owner on 2026-11-06 (PR #1 merged into `develop`). The mid-range laptop FPS check was not run separately; the owner's runs are in `docs/bench/m0/`.

## M1 plan

Owner decision: one branch (`m1/simulation-core`) and one PR into `develop` for the whole milestone, with one commit per piece below.

1. [x] `fixed-point-math`: Q16.16, `floorDiv`, `isqrt`, trig tables, `fxAtan2`, named RNG streams (decision 0006).
2. [x] `ecs-core`: ECS on typed arrays, generation-checked handles, command queue (tick, player, seq) with input delay, tick loop, `hashState()`, snapshot and restore (decision 0007). Node tick with 500 units: 0.04 ms.
3. [x] `map-generation`: seeded 256×256 tile map, 5 tile types and mine sites, four starts normalised to identical targets, validator and generated-map checks over 100 seeds (decision 0008).
4. [x] `pathfinding`: A* (small groups), shared flow fields (6+ units), formation spots, separation, no entry into blocked tiles (decision 0009). Bench: 1.2 ms average tick, flow-field ticks up to about 17 ms.
5. [x] `fog-and-protocol`: visible and explored fog per side (hashed), fog-filtered render snapshots, real World in the Worker, terrain, trees and fog rendered from sim tiles, M0 bench world removed (decision 0010).
6. [x] `selection-and-camera`: click, box, Shift and double-click selection with rings, right-click move, control groups, minimap, selection panel; Zod content schemas; lint and test enforcement of i18n (decision 0011).
7. [ ] `headless-runner`: Node runner, replay log, cross-browser hash check (Chromium, Firefox, WebKit).

**Next step:** `headless-runner`, then the M1 gate report.

## Known issues

- WebGPU cannot be tested in CI. Headless bundled Chromium has no WebGPU device, so CI covers WebGL2 and the fallback. Use `pnpm test:e2e:webgpu` locally (decision 0004).
- The in-browser tick time is coarse (about 0.1 ms resolution in Workers). Use `pnpm bench` for precise numbers.
- `pnpm matches` is a placeholder until M5.
- Flow-field builds cost about 8 ms each and cause single-tick spikes of up to about 17 ms (decision 0009). Average is far below budget; optimise if AI order volume grows.
- The `gh` CLI is not installed on the development machine, so PRs and CI runs have to be opened and checked by the owner, or `gh` installed.

## M0 gate report

### 1. What was completed

- pnpm monorepo (`apps/web`, `packages/{sim,ai,content,protocol,render,ui}`, `tools`), strict TypeScript, `AGPL-3.0-only`, `private: true`.
- ESLint banned-API and dependency-direction rules, proven by tests. `sim`/`ai`/`content`/`protocol` compile without DOM or Node types.
- Vitest, Playwright smoke tests, GitHub Actions CI, and all required root scripts.
- A benchmark scene:
  - A Worker ticks 500 entities at 20 Hz using integer/Q16.16 math.
  - Snapshots are transferable `Int32Array`s and the buffers are reused.
  - Rendering uses Three.js `WebGPURenderer`, with 5 instanced low-poly kinds and 4 team colours.
  - Terrain is 64 chunks of 32×32 tiles over 256×256.
  - The territory overlay is a TSL data texture with border tiles.
  - Fixed-angle camera with WASD/arrow keys, edge pan and wheel zoom.
  - The renderer interpolates between the last two snapshots.
- A React/Zustand debug overlay. All text comes from `en.json` via `t()`, with `Intl` number formatting. It shows backend, FPS, frame time, tick time, tick and entity count.
- `?webgl2` forces WebGL2. `?bench[=60]` runs a 60 s benchmark after a 3 s warm-up, at full-map zoom, and produces JSON: overlay summary, a "Download JSON" button, `window.__towBench`, and the console.
- `CLAUDE.md`, this file, decisions 0001-0004, `docs/budget.md`, `ASSETS.md`.

### 2. Evidence (development machine, 2026-11-06)

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (31 tests), `pnpm test:determinism` (4 tests) and `pnpm build` pass locally.
- `pnpm test:e2e` (bundled Chromium, WebGL2): 3/3 pass. `pnpm test:e2e:webgpu` (Chrome, GPU): 3/3 pass, with the default backend reported as WebGPU.
- 10 s benchmark at 1600×900, 500 entities, through Playwright with the GPU enabled:
  - WebGPU, Chrome and Edge: average 144 FPS, 1% low 140.8 FPS, p99 frame 7.1 ms. Capped by the 144 Hz display.
  - WebGL2: average 60 FPS, 1% low 59.5 FPS, p99 frame 16.8 ms. Bundled headless Chromium caps animation frames at 60 Hz, so this shows only that 60 is reached.
- `pnpm bench` (Node, 500 entities, 2,400 ticks): average 0.003 ms per tick against the 10 ms budget. The bench mover is trivial, so this only proves the harness.
- Determinism: same seed gives the same hash. Golden hashes for the bench world and PRNG are recorded in the tests.
- Owner's 60 s runs ([docs/bench/m0/](bench/m0/)), in the VS Code built-in browser (Electron, Chrome 150) at an 817×548 viewport, pixel ratio 1:

  | Backend | Avg FPS | 1% low | p99 frame | Max frame | Avg tick |
  |---|---|---|---|---|---|
  | WebGPU | 143.9 | 134.6 | 7.1 ms | 13.9 ms | 0.008 ms |
  | WebGL2 | 143.8 | 127.5 | 7.1 ms | 20.9 ms | 0.011 ms |

  Both backends render 500 units at the display cap. These runs were in a small viewport on a fast machine with a 144 Hz display, not a full-screen mid-range laptop, so the laptop check below is still open.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL
```

- `http://localhost:5173/`: the overlay shows "Backend WebGPU" in Chrome/Edge. Pan with WASD, arrows or the screen edges; zoom with the wheel.
- `http://localhost:5173/?webgl2`: the overlay shows "Backend WebGL2".
- `http://localhost:5173/?bench`: wait 63 s, then click "Download JSON". Repeat with `?webgl2&bench`.
- For production-like numbers: `pnpm build && pnpm --filter @truce-or-war/web preview`, then the same URLs on port 4173.

### 4. What the owner must verify

- [ ] CI passes on GitHub after the branch is pushed.
- [x] The scene renders on WebGPU and on forced WebGL2 on your machine (owner runs, 2026-11-06).
- [ ] About 60 FPS with 500 units on a mid-range laptop, in a full-screen browser window.

### 5. Lines of code

1,405 non-blank lines (168 of them tests) against about 1,000 estimated: +40%. Token and cost figures are unknown from inside the session.

### 6. Deviations, risks, decisions

- TypeScript is pinned to 6.0.3, because typescript-eslint does not support 7.x yet (decision 0002).
- `pnpm bench` is a Node sim benchmark. The browser benchmark is `?bench`. The brief does not say which one `pnpm bench` should run.
- Owner decisions: PRs target `develop`; pushing branches is allowed; budget is a soft ceiling per milestone, with a pause at 1.5× (decision 0005).

### 7. Proposed next step

After approval: M1, simulation core. Start with fixed-point math, trig tables, PRNG streams, the ECS and `hashState()`, then the cross-browser hash check in Playwright (Chromium, Firefox, WebKit).
