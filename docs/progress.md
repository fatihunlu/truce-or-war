# Progress

**Current milestone:** M3, ages and war (branch `m3/ages-and-war`). In progress.
**M2:** approved by the owner on 2026-11-08 (PR #3 merged into `develop`).
**M1:** approved by the owner on 2026-11-07 (PR #2 merged into `develop`). Movement feel verified: "flows well".

## M3 plan

1. [x] `research-and-ages`: four ages, five fields, 20-25 techs with prerequisites and typed effects (pop cap, commerce limits, city limit, border range, stat modifiers, unlocks); Library; one research at a time per side; age advancement from techs plus resources. (decision 0021)
2. [x] `military-and-nations`: Spearman, Swordsman, Archer, Light Cavalry, Heavy Cavalry, Musketeer with age gating and age upgrades; Barracks, Stable, Tower; Türkiye and England data with soldiers per production (1-3) and its cost and time trade-off. (decision 0022)
3. [x] `combat`: health, damage, original counter table; attack, attack-move, waypoint queue, stop; auto-targeting; towers and forts shoot; buildings take damage and citizens repair; per-pair Neutral/War state with a `declareWar` command (decision below). (decision 0023)
4. [x] `attrition-and-capture`: attrition on non-allied territory; city capture (city center at zero health plus superior strength in its radius), assimilation timer, territory transfer. (decision 0024)
5. [x] `victory`: capital, territory and score victories, match time limit, match-end state. (decision 0025)
6. [x] `scripted-opponents`: a fixed script in `packages/ai` (build order, research, army, attack waves, war declaration after a set time). (decision 0026)
7. [x] `protocol-and-render`: health bars, attack feedback, unit looks per kind and age, scout auto-explore. (decision 0027)
8. [x] `war-ui`: command palette (attack-move, stop, waypoints), tech tree with age advancement, declare-war button, score view, end screen. (decision 0028)
9. [ ] `match-run`: headless full matches against the scripted opponents, pacing metrics, gate report.

**Owner choices for M3** (2026-11-08):
- Minimal war state now: each pair of sides is Neutral or War, matches start Neutral, `declareWar` is a command, and units auto-target only sides at war. Peace, alliance, trade, relation scores and AI reactions come in M5 on this model.
- M3 opponents follow a fixed script: build order, research, army and attack waves at the player's nearest city.

**Defaults I chose** (stop me if wrong): match time limit 30 minutes; territory victory at 40% of land tiles held for 2 minutes; capital victory after holding an enemy capital for 90 seconds. All are content values to tune in the match run.

**Next step:** piece 9, `match-run`.

## Known issues

- WebGPU cannot be tested in CI. Headless bundled Chromium has no WebGPU device, so CI covers WebGL2 and the fallback. Use `pnpm test:e2e:webgpu` locally (decision 0004).
- The in-browser tick time is coarse (about 0.1 ms resolution in Workers). Use `pnpm bench` for precise numbers.
- `pnpm matches` drives matches with scripted orders until the M5 AI exists.
- Command latency is about 150 ms: the 2-tick input delay plus one tick of interpolation. There is no instant click feedback (such as a move marker) yet.
- Enemy buildings are shown only while in sight (no "last seen" memory yet).
- Flow-field builds cost about 8 ms each and cause single-tick spikes of up to about 17 ms (decision 0009). Average is far below budget; optimise if AI order volume grows.
- The `gh` CLI is not installed on the development machine, so PRs and CI runs have to be opened and checked by the owner, or `gh` installed.
- In M2 the economy plateaus at the starting population cap of 30, around minute 5–6. Research raises the cap in M3.
- Repair is free and buildings take no damage yet. Damage arrives with combat in M3.

## M2 gate report

### 1. What was completed

All seven planned pieces. Pieces 2 and 3 landed as one commit because they were intertwined. Decisions 0014–0017 record the design.
- **Economy content:**
  - six resources;
  - unit roles and costs, and a building table (City Center, Farm, Woodcutter Camp, Mine, University, Market, Fort) with Zod validation;
  - per-side state, included in the hash: stock in milli units, commerce limits, population cap, city limit, farms per city, smart-citizen flag, border bonus and exact income remainders.
- **Buildings:**
  - footprints block movement, with flow fields rebuilt when they change;
  - placement rules return codes (bounds, terrain, own territory, forest nearby, mine site, economic radius, one per city, farm limit, city limit, city spacing, affordability);
  - construction by up to 6 citizens, repair, and terraced prices.
- **Cities and territory:**
  - each side starts with a capital, territory, 6 citizens and a scout;
  - a per-tile territory grid from finished cities (16 tiles) and forts (8), where a contested tile keeps its current owner while that owner still covers it.
- **Gathering and production:**
  - worker buildings and market income;
  - the commerce limit on each resource rate;
  - training queues with terraced prices, a population cap and cancel;
  - smart citizens, with a per-side toggle.
- **Protocol and rendering:** territory, digest and placement messages; buildings drawn per kind; the real border overlay; building selection and right-click work orders.
- **HUD:**
  - a resource bar with income and a commerce-limit marker;
  - the idle-citizen button and smart-citizen toggle;
  - a build menu with prices, and a placement ghost that shows the simulation's reason when a spot is invalid;
  - a building and city panel with training and a queue you can cancel from.
- **Pacing:** `pnpm economy` runs a scripted four-side build order and reports metrics every minute.

### 2. Evidence (development machine, 2026-11-07)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 202 tests in 21 files pass. `pnpm test:determinism`: 21 tests pass.
- **Rule tests cover limits, placement and gathering:**
  - `buildings.test.ts`, 18 tests: every placement code, construction speed and builder cap, repair, work orders, territory growth and the contested-tile rule, the standard start, and a regression test that on generated maps each side can mine its 3 home sites, place a camp and found a second city;
  - `economy.test.ts`, 11 tests: exact per-minute gathering, worker slot caps, commerce limit, market income, builders switching to work, smart citizens and their toggle, training, queue length, population cap, trainable kinds, cancel refunds, and snapshot and restore with queues and remainders;
  - `sides.test.ts`: stock, prices, terraced cost and hash coverage.
- **Determinism tests still pass:**
  - `pnpm test:determinism` passes;
  - `pnpm test:determinism:browsers` passes 3/3: Chromium, Firefox and WebKit match Node on the re-recorded fixture;
  - `pnpm matches` replays verify.
- e2e: `pnpm test:e2e` passes 5/5, including "economy by hand": select idle citizens, place a farm where the Worker allows it, timber is charged, select the capital and train a citizen.
- `pnpm bench` (500 units, heavy orders): 1.28 ms average tick, max 15.9 ms.
- Map generation over 100 seeds: no failures; worst start-to-start ratio 1.28 for both open ground and forest.
- `pnpm economy -- --seed 1 --minutes 12`, all four sides on the same scripted build order:
  - by minute: population 11 → 20 → 30 at minutes 1, 3 and 5;
  - food reaches its 400/min limit by minute 5, and timber 330/min by minute 7;
  - Market and University placed at minutes 3.5–4.2;
  - second city placed at minute 5.2–5.3 on every side.

### 3. How to try it

```
pnpm install
pnpm dev                     # open the printed URL
```

1. Click "6 idle citizens" with Shift to select them all, then pick Farm in the build menu (bottom right).
2. Move the mouse: the ghost turns green where you can build, and the panel at the top explains why it can't elsewhere. Left-click to build, Shift-click to place several, right-click or Esc to cancel.
3. Click your City Center to see its panel and train citizens. Click a queue entry to cancel it.
4. Build a Woodcutter Camp next to forest, a Mine on a gold hill, and a Market and a University. Watch the income per minute in the resource bar; it turns yellow at a commerce limit.
5. Untick "Smart citizens" to stop idle citizens finding work on their own.
6. Found a second city near your border once you can afford it. The cities counter shows the limit (2).
7. Right-click one of your buildings with citizens selected to send them to work there.
8. Headless: `pnpm economy -- --seed 1 --minutes 12`.

### 4. What the owner must verify

- [x] An economy can be built by hand (owner, 2026-11-08).
- [x] The pacing feels promising. Keep in mind the population cap of 30 stops growth around minute 5–6 until research arrives in M3.
- [x] CI passes on the PR (PR #3 merged into `develop`).

### 5. Usage

Usage on Pro: please add what `/usage` showed for M2 to `docs/budget.md`. Lines of code are no longer tracked (decision 0019).

### 6. Deviations, risks, decisions

- **Home-area retune** (decision 0016). The first values made the start unplayable: mines and forest lay outside the borders, and a second city could never fit. New values: mine sites 9–11 tiles out, city border 16 tiles, city spacing at least 12, city sight 16. A regression test now guards this.
- **Fort is in M2 for border growth only** (built and claiming 8 tiles). Its combat role comes in M3.
- **All buildings need own territory,** including new cities, so you expand from your border outward.
- **Cancelling training refunds the base price,** not the terraced price, so cancelling never returns more than was paid.
- **Enemy buildings are visible only while in sight.** "Last seen" memory can come later.
- **Commerce limits** start at Food 400, Timber 350, Metal 250, Knowledge 200, Wealth 200 and Culture 150 per minute. Food reaches its limit quickly, which leaves room for the commerce research in M3.
- **Smart-citizens toggle placement:** it sits on the HUD instead of a settings menu, until the settings menu arrives in M6.

### 7. Proposed next step

After approval, M3: ages and war. Start with the Library, tree-based research and age advancement, which also lift the population cap and commerce limits. Then military buildings, unit production by nation, combat and counters, attrition, capture, and the three victory conditions.

## M1 gate report

### 1. What was completed

All seven planned pieces, one commit each, on `m1/simulation-core`. Decisions 0006-0012 record the design.
- **Math:** Q16.16 fixed point that never exceeds 2^53, integer square root, checked-in trig tables, named RNG streams.
- **ECS:** typed-array columns with generation-checked handles. The command queue orders commands by tick, player and sequence, with a 2-tick input delay. A fixed tick drives everything.
- **State:** a single walk over all gameplay state feeds both `hashState()` and versioned binary snapshots.
- **Map:** a seeded 256×256 map (open ground, forest, hills with mine sites, mountains, lakes) with four starts normalised to identical resource targets, plus a validator.
- **Movement:**
  - A* with path smoothing for small groups;
  - shared flow fields for groups of 6 or more;
  - formation spots, separation, and no entry into blocked tiles.
- **Fog:** visible and explored fog per side (hashed). Enemy units outside the human's sight are stripped in the Worker.
- **Worker and renderer:** the Worker runs the real match. The renderer draws sim tiles, trees, mine sites and fog in TSL, and interpolates by handle.
- **Controls:**
  - click, Shift-click, box and double-click selection with rings;
  - right-click move;
  - control groups (Ctrl/Alt+digit to assign, digit to recall, double-tap to focus);
  - a minimap with fog, units and the camera outline, plus a selection panel.
- **Content and i18n:** Zod schemas validate all content at Worker startup. A lint rule rejects hardcoded JSX text, and a test checks that every translation key exists in the catalog.
- **Replays:** a replay log records the setup, content fingerprint, commands with issue tick, and checkpoints. The game can download one, and `pnpm replay` verifies it. `pnpm matches` records and re-verifies replays.
- **Cross-browser:** a checked-in fixture is replayed in Chromium, Firefox and WebKit.

### 2. Evidence (development machine, 2026-11-06)

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: pass.
- `pnpm test`: 167 tests in 17 files pass. `pnpm test:determinism`: 21 tests pass.
- **Same seed and commands give identical hashes across repeated runs in Node:** `state.determinism.test.ts` runs 500 units and 1,200 ticks of scripted input four times, and the replay tests confirm it.
- **Hashes match in Chromium, Firefox and WebKit:** `pnpm test:determinism:browsers` passes 3/3. Every checkpoint and the final hash equal the Node recording.
- **Restoring a snapshot and continuing gives the same hash as an uninterrupted run:** covered on open ground, on a generated map with active paths and flow fields, and mid-replay.
- **Banned APIs fail lint inside `sim` and `ai`:** `tools/src/lint-boundaries.test.ts` passes 25 cases.
- **Average tick is within budget with 500 units:**
  - `pnpm bench` in Node, with a group order every 5 ticks: 1.16 ms average, p99 8.9 ms, max 15 ms, against the 10 ms budget.
  - In the browser Worker: about 0.13 ms average during normal play.
- `pnpm matches -- --n 3 --ticks 600`: all replays verify, at about 0.6 ms per tick.
- Rendering on WebGPU (Chrome, 1400×800, 500 units, whole map in view): 144 FPS, at the display cap.
- e2e: `pnpm test:e2e` 4/4 and `pnpm test:e2e:webgpu` 4/4, including a selection and move test.
- Map generation over 100 seeds: no failures. The worst within-map start ratios are 1.26 for open ground and 1.20 for forest.

### 3. How to try it

```
pnpm install
pnpm exec playwright install chromium firefox webkit   # once, for browser tests
pnpm dev                                               # open the printed URL
```

- Your red side starts at the top left. Everything else is black (unexplored) or dimmed (explored, not in sight).
- Drag a box over your units and right-click somewhere: groups of 6 or more share a flow field and fan out into spots.
- Try Shift-click and double-click (selects all of one kind on screen), Esc, Ctrl+1 or Alt+1 then 1, and press 1 twice quickly.
- Click or drag on the minimap to look, and right-click it to send the selection there.
- Pan with WASD, the arrows or the screen edges, and zoom with the wheel.
- `?reveal` shows the whole map, `?seed=7` gives a different map, and `?units=50` changes the starting units per side.
- "Download replay" (top-right overlay) saves your session. Check it with `pnpm replay -- <file>`.
- Headless: `pnpm bench`, `pnpm matches -- --n 4 --seed 1`, `pnpm --filter @truce-or-war/tools map-stats -- --n 100 --seed 1`.

### 4. What the owner must verify

- [x] Moving units feels responsive: selection, right-click moves, group movement and control groups (owner, 2026-11-07: "flows well").
- [ ] CI passes on the PR. It now also runs the Firefox and WebKit determinism checks and `pnpm matches`.

### 5. Lines of code

M1 adds 4,680 non-blank lines (repository total 6,085) against about 7,000 estimated, which is 67% of the estimate. That includes about 1,214 lines of new tests and 137 generated lines of trig tables. Usage on Pro: please add what `/usage` showed for M1 to `docs/budget.md`.

### 6. Deviations, risks, decisions

- **Fog factor:** unexplored terrain renders fully black. It was dimmed at first, but that leaked lake and forest shapes.
- **Command latency:** about 150 ms (input delay plus interpolation), with no instant click feedback yet. If movement feels laggy, the cheapest fix is a cosmetic move marker on right-click. Reducing the input delay to 1 tick is also possible.
- **Tidy home areas:** start areas have no lakes or mountains within 22 tiles (decision 0008), chosen for fairness. This can be relaxed if starts feel samey.
- **Flow-field spikes:** flow-field builds cause single-tick spikes of up to about 15 ms. This is harmless at 20 Hz in the Worker, and can be optimised if AI order volume grows.
- **Control group keys:** Chrome reserves Ctrl+1..8 for tabs, so Alt+digit also assigns a group.
- **Content format:** content stays as typed TS objects validated by Zod at runtime, not JSON files (decision 0011).
- **No decisions needed** unless the movement feel is off.

### 7. Proposed next step

After approval: M2, economy and cities. Start with resources and citizen work, then building placement and construction, then cities, territory and the borders overlay, which replaces the stub.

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
