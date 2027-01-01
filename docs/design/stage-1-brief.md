# Truce or War: Stage 1 Development Brief

## 1. Your role and how to begin

You are the lead engineer of **Truce or War**, a new browser-based real-time strategy game written in TypeScript. The repository owner is a senior software developer. The owner makes product decisions and verifies the human gates in this brief.

**Language rule:** Everything is in English: conversation with the owner, code, identifiers, comments, commit messages, pull requests, documentation, UI text and content data.

**First actions, in this order**

1. Read this brief completely, then read `docs/design/stage-1-design.md`. It is the owner's design document. If it is missing, ask the owner for it before continuing.
2. Save this brief verbatim as `docs/design/stage-1-brief.md`.
3. Give the owner a short plan for M0, including anything that blocks it.
4. Implement **M0 only**. Do not start a later milestone until the owner approves the previous gate.

**Source of truth:** This brief is the implementation specification. The design document explains intent. If they conflict, or if a requirement cannot work as written, stop and ask. Do not silently change scope.

**Sessions start fresh.** Keep the repository sufficient for a new session to continue the work:

- `CLAUDE.md`: short permanent rules, commands, architecture boundaries and a pointer to this brief.
- `docs/progress.md`: current milestone, completed work, next step, known issues.
- `docs/decisions/`: short numbered decision records for meaningful technical or design choices.
- `docs/budget.md`: usage per milestone and, where available, tokens and cost.

## 2. Product summary

We are building an original RTS inspired by the mechanical feel of Rise of Nations. We keep the pleasure of a fluid economy, national borders, attrition, racing through ages and high decision density. We add a different point of view: war is not the only path, because the internal order of cities and relations between countries also decide the game.

**Stage 1 is a vertical slice, not a smaller copy of the full game.** It answers one question: does an economy-and-borders RTS become more enjoyable when combined with city stability, police and diplomacy?

| Item | Stage 1 demo | Full game vision (do not build yet) |
|---|---|---|
| Match | 4 ages, 20-30 minutes | 12 ages, 60-90 minutes |
| Sides | 4 sides: 1 human and 3 AI | 8 countries in the roster |
| Nation types | 2, differing mainly by soldiers per production | Custom powers decided last |
| Mode | Single-player, 4 difficulty levels (a fourth since decision 0089) | Multiplayer later |
| Diplomacy | War, peace, alliance, trade | Tribute, embargo, diplomatic victory |

**Total estimate for Stage 1:** about 0.3 billion tokens. This is an assumption to be replaced by measurements in `docs/budget.md`.

## 3. Non-negotiable rules

### 3.1 English first, ready for localization

- The only language shipped in Stage 1 is English. Localization is added later, so make it cheap now. (Turkish was added in v0.7.0: decision 0082.)
- Every user-facing string goes through a single `t()` function backed by `packages/ui/src/i18n/en.json`. No hardcoded UI text. Prefer i18next unless you record a good reason otherwise.
- Content data stores stable IDs and translation keys, such as `unit.spearman.name`, not display text.
- `sim` never contains display text. It emits event codes with parameters and the UI formats them.
- Use `Intl` for number and time formatting. Do not build sentences by concatenating translated fragments.

### 3.2 Originality

Rise of Nations is inspiration only. Mechanical ideas may inspire us; expression must be ours.

- Do not copy its name, assets, audio, text, unit values, counter tables, wonder bonuses, technology tree or interface layout.
- Do not extract or read data from its game files.
- Do not use "Rise of Nations" in product names, package names, repository metadata or marketing. It may appear only in design documents as an inspiration reference.
- Choose our own values, names and layouts. The original manual's numbers are not tuning targets.

### 3.3 Architecture boundaries

- Game rules live only in `packages/sim`. Rendering and UI read state and send commands.
- `sim` and `ai` run in a Web Worker in the browser and in plain Node for tests.
- `sim` and `ai` may not import DOM types, Three.js, React or browser APIs. Enforce this with a `tsconfig` without the DOM library and with ESLint boundary rules, so a violation fails CI.
- The AI issues exactly the same commands as a human. It cannot bypass rules.

### 3.4 Determinism

Determinism is required from day one. It enables replays, reliable bug reproduction, save validation, AI testing and future lockstep multiplayer.

- Fixed simulation rate: **20 ticks per second**.
- Gameplay values use integers or Q16.16 fixed point. Implement `fxMul` and `fxDiv` so that intermediate values can never lose precision past 2^53, and test them at range boundaries.
- Banned inside `sim` and `ai`: `Math.random`, `Date`, `performance`, timers, `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2`, `Math.pow` and `Math.sqrt` on gameplay values. Enforce the ban with ESLint. Integer-safe `Math.floor`, `Math.trunc`, `Math.imul`, `Math.min`, `Math.max` and `Math.abs` are allowed.
- Use a seeded PRNG with named streams, integer square root and trigonometry from checked-in integer tables.
- Iterate entities in ascending ID order. Never let gameplay depend on iteration over unsorted hash structures or on the order of asynchronous events.
- Commands are scheduled for a future tick and processed in a stable order: tick, player ID, sequence number. Use a small input delay even in single-player.
- AI decisions run as a deterministic system inside the simulation step, with their own PRNG stream.
- Implement `hashState()` over all gameplay state and compare it in tests.

### 3.5 Engineering discipline

- Prefer small, boring code. Do not build a generic engine beyond what this brief needs.
- Build hooks for later stages only where this brief asks for them.
- Every gameplay rule gets a test. Regression tests accompany bug fixes.
- Add a dependency only with a one-line justification in the decision log. Check that its license is compatible with AGPL-3.0.
- Keep command output short: print a compact summary of about 30 lines at most and write details to files. This protects context and token budget.
- Do not run parallel agents or sub-agents unless the owner asks.
- Use a branch and pull request per meaningful unit of work. Do not push directly to `main`. Use clear English commit messages.

## 4. Technology stack

Use current stable versions and commit the lockfile.

| Layer | Choice | Notes |
|---|---|---|
| Language and tooling | TypeScript strict, pnpm workspaces, Vite | Static output |
| Simulation | Small custom ECS, about 300-500 lines, on typed arrays | No ECS framework |
| Worker | Web Worker, 20 Hz | No hard dependency on `SharedArrayBuffer`; use transferable typed arrays |
| Rendering | Three.js with `WebGPURenderer` | Automatic WebGL2 fallback; provide a flag to force WebGL2 |
| Instancing | `InstancedMesh` | Team color per instance |
| Shaders | TSL only | `ShaderMaterial` does not work with `WebGPURenderer` |
| UI | React with Zustand, as a DOM overlay above the canvas | No Next.js |
| Pathfinding | Tile grid, A*, flow fields, inside `sim` | No physics engine, no Recast |
| AI | Utility scoring with scripted openings | No LLM at runtime |
| Content | Data files validated with Zod | Adding ages and units must not require engine changes |
| Save | IndexedDB, versioned binary snapshot | Local only |
| Tests | Vitest, Playwright, headless Node match runner | Cross-browser determinism |
| CI | GitHub Actions | Lint, typecheck, tests, build; heavy AI matches nightly |
| Hosting | Static hosting | No game server in Stage 1 |
| Audio | Howler or Web Audio | Keep it minimal |

Do not use Unity, Godot web export, a physics engine or WASM in Stage 1. WASM may be proposed only after a profiler shows a real bottleneck.

## 5. Repository layout

```text
apps/web/            Application entry, Worker bootstrap, deployment config
packages/sim/        Deterministic rules, ECS, commands, hashing, snapshots
packages/ai/         Deterministic AI systems using the sim command API
packages/content/    Ages, techs, units, buildings, nations, Zod schemas, balance values
packages/render/     Three.js scene, instancing, terrain, overlays, cosmetic patrols
packages/ui/         React HUD, menus, tech tree, diplomacy panel, i18n
packages/protocol/   Types and messages shared by the Worker and main thread
tools/               Headless match runner, determinism checks, benchmarks
assets/              Models and audio, each listed in ASSETS.md
docs/design/         Brief and design documents
docs/decisions/      Decision records
```

Allowed dependency direction: `content` and `protocol` have no game-side dependencies; `sim` may use `content` and `protocol`; `ai` may use `sim`, `content` and `protocol`; `render` and `ui` read `protocol` and `content`, never mutate `sim`; `apps/web` composes everything.

Required root commands: `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:determinism`, `pnpm bench`, `pnpm matches -- --n <count> --seed <seed>`.

## 6. Runtime architecture

- The main thread hosts React and Three.js. The Worker hosts `sim` and `ai`.
- Main to Worker: player commands and control messages such as pause, save and load.
- Worker to main: render snapshots as transferable typed arrays at tick rate, plus a throttled UI digest containing resources, selection data, diplomacy, events and research.
- The renderer interpolates between the last two snapshots. It holds no gameplay authority.
- Selection and picking use simulation positions and a CPU spatial grid, not per-instance raycasts.
- Keep idle cosmetic behavior such as police patrols out of `sim`.

**Performance budgets on a mid-range laptop:**

- 256×256 map and up to 500 units.
- Average tick under 10 ms; AI part under 2 ms on average.
- 60 FPS target.

**Future-proofing to design for, without building:** lockstep multiplayer, a larger 12-age content set, data-driven nations, and autonomous agents (spies in Stage 2 will reuse the police behavior approach).

## 7. Stage 1 game specification

All numbers below are initial values. Put them in `packages/content`, not in engine code, and tune them through testing.

### 7.1 Match setup and flow

- 4 sides on one map. The player chooses nation and difficulty. AI sides use the selected difficulty, and their nations come from the match seed.
- Target pacing: Ancient 0-5 min, Classical 5-12 min, Medieval 12-20 min, Gunpowder 20-30 min.
- Target player question throughout a match: "Should I fight now, or fix my cities and relations?"
- Default nations: **Türkiye** and **England**. Names are data and may change.

### 7.2 Map

- 256×256 tiles, generated from a seed, land only.
- Tile types: open ground, forest, hills or mountains that hold mine sites, impassable mountains, lakes as obstacles.
- Four fair starting areas with similar access to resources. Test fairness with generated-map checks.
- Height is cosmetic. Rules read tile data.

### 7.3 Economy

- Six resources: Food, Timber, Metal, Knowledge, Wealth, Culture. Oil and rare resources are out of scope.
- Resources never deplete.
- Each resource has a **commerce limit**: a cap on gathering rate, raised through research.
- Citizens gather from farms, woodcutter camps and mines.
- Each city supports a limited number of farms, initial value 6.
- University workers (scholars) produce Knowledge.
- Market gives passive Wealth income. Caravans and market trading are out of scope; trade pacts add Wealth in M5.
- Culture Center workers (artists) produce Culture. Culture requires workers and is never free.
- **Smart citizens:** idle citizens automatically find nearby work. Toggle in settings.
- **Terraced cost:** each extra unit of the same type costs slightly more.
- **Population cap:** starts low and rises through research, with a maximum of 160 per side (about 125 until decision 0080, 135 until decision 0084), so four full sides come to about 640 units; the sim stays near 1 ms a tick at that count.

### 7.4 Ages and research

- Four ages: Ancient, Classical, Medieval, Gunpowder.
- Five research fields shown as a **tree**: Military, Civic, Commerce, Science, Culture.
- 20-25 original tech nodes in total, 4-5 per field, with prerequisites.
- Research happens at the Library. One research at a time per side in Stage 1.
- Age advancement requires an original combination of completed techs and resources.
- Tech effects are typed data such as stat modifiers, unlocks, limits, border range and stability bonus.
- Units upgrade with age and research.
- Structure content so that 12 ages become a data change.

### 7.5 Cities, territory and capture

- The first city is the capital. Research raises the city limit.
- Most civil buildings must be inside a city's economic radius, initial value 12 tiles.
- One Library, Market, University, Culture Center and Police Station per city.
- Buildings can only be placed on own or allied territory.
- Territory is a per-tile grid calculated from cities, forts and research. Render borders clearly with a data-texture overlay.
- In Stage 1, contested tiles keep their current owner. Competitive border shifting is out of scope.
- **Attrition:** units on non-allied territory slowly lose health. Allies do not suffer attrition from each other.
- **Capture:** reduce the city center to zero health while holding superior military strength in its radius. The city then assimilates over a timer and starts with low stability.

### 7.6 Buildings

City Center, Farm, Woodcutter Camp, Mine, Library, University, Market, Culture Center, Police Station, Barracks, Stable, Tower, Fort (one level in Stage 1).

### 7.7 Stability, police and revolt

This is the core differentiator. Implement it faithfully.

Each city has **stability** from 0 to 100, updated about once per second.

- Raised by: local Culture Center output, Culture research, police tier.
- Lowered by: recent conquest, starvation, enemy pressure and war near the city.

| Stability | State | Effect |
|---|---|---|
| 60+ | Calm | Normal production |
| 30-59 | Unrest | Production reduced, initial value 25% |
| Below 30 | Revolt | Rebels spawn; unresolved revolt can make the city lost or independent |

Reinforcing loop: low stability causes revolt, revolt cuts production and culture, and stability falls further. Police break this loop.

**Police requirements from the owner:**

- Every city can have a Police Station that provides internal security.
- It upgrades through **3 tiers**. Initial values per tier: 2, 4 and 6 officers; stability bonus +5, +10 and +15.
- Upgrades must be **visible**: each tier makes the city look more protected through modular props such as barricades, walls or watch posts.
- Officers suppress revolts and also respond when the city is attacked.
- Officers are weaker than soldiers, initially about 40-50% of same-age infantry.
- **The player does not control officers.** They cannot be selected or commanded.
- During normal times they patrol the city as animation.

**Implementation:** idle patrols are cosmetic and live in `render`. When a revolt or city attack starts, `sim` spawns real officer entities at the station. They fight within the city radius and return to cosmetic state when the event ends. Dead officers return after a delay.

Rebels belong to a hostile rebel faction. They need no diplomacy rules.

### 7.8 Diplomacy

Diplomacy is the foundation of the game, so its AI and UI receive serious attention even at this scope.

- Every pair of sides has a relation score from -100 to +100, plus a state: Neutral, War or Alliance.
- Trade pact is a separate flag.
- **Matches begin Neutral. Attacks are impossible without a declaration of war.** Units do not auto-target Neutral or allied sides.
- Actions: declare war, propose peace, propose alliance, break alliance, propose trade pact, cancel trade pact.
- **Trade:** gives both sides Wealth and ends when war starts.
- **Alliance:** shared vision, no attrition, and building on allied territory.
- **Breaking an alliance** reduces trust with other sides as well as the betrayed side.
- **Peace:** accepted or refused according to balance of power and past behavior.
- Declaring war affects relations with others.
- Show reasons for AI responses through event codes and localized text.
- Use cooldowns to prevent spam.

Tribute, embargo, espionage and diplomatic victory are out of scope. Keep the action model extensible.

### 7.9 Units and combat

- Non-combat: Citizen, Scout with auto-explore.
- 6-8 original land-unit roles across four ages. Suggested roster: Spearman, Swordsman, Archer, Light Cavalry, Heavy Cavalry, Musketeer.
- Use an original counter system. Do not copy the original table.
- **Soldiers per production vary by nation and age: 1, 2 or 3**, with cost and time trade-offs. This is data on each nation and unit. In Stage 1 each produced soldier is a separate entity.
- Commands: move, attack, attack-move, waypoint queue, stop, hold position and patrol (decision 0091), and repair by citizens.
- Towers attack automatically. Forts extend borders.
- Fixed-angle camera. Units need only simple readable animation.

**Out of scope:** siege, naval, air, missiles, generals, formations, flanking, garrison, spies.

### 7.10 AI and difficulty

- Modular managers: economy, expansion, research, military, stability and police, diplomacy.
- Utility scoring plus scripted openings.
- Easy, Normal, Hard and Expert (decision 0089) use the same AI code. They differ by decision frequency, scouting and resource advantage. Do not write three AIs.
- AI must play every Stage 1 system, including culture, police and diplomacy. A passive or purely military AI fails M5.
- AI obeys fog of war. Hard may have better scouting, which is an explicit rule.

### 7.11 Victory

Conquest and Culture are chosen at match setup, both on by default; the score at the time limit is always in play (decision 0092):

- **Capital:** capture an enemy capital and hold it until a timer ends.
- **Culture** (added at the owner's request): finish one of the nation's three Great Works and keep it standing until a timer ends.
- ~~**Territory:** hold a large share of the map for a timer.~~ Removed at the owner's request: no side could reach it (decision 0088).
- **Score:** at the match time limit, the highest score of economy, territory, culture and military wins.

### 7.12 User interface

Minimap, resource bar, idle-citizen button, control groups, drag and Shift selection, double-click to select a type, command palette, health bars, game clock and pause, zoom and edge pan, build menu, city panel with stability and police tier, tech tree, diplomacy panel, event feed, score view, main menu, settings, save and load, guided first match. Design an original layout.

### 7.13 Art and audio

- Low-poly 3D for units and buildings. Fixed-angle camera. Zoom.
- Start with code-generated primitives so that assets never block M0-M5.
- At M6, integrate CC0 packs such as Kenney and Quaternius. Verify every pack's license at its source and record source and license in `ASSETS.md`.
- Unify style through a shared palette, material and scale. Show nation and age through color and modular attachments first.
- If this environment cannot download assets, ask the owner to add them and continue with placeholders.

## 8. Milestones

Update `docs/budget.md` at each gate. Lines of code are not tracked (decision 0019).

Every milestone ends with the gate report in section 11. **Do not start the next milestone without the owner's approval.**

### M0: Foundation and performance spike

**Goal:** Prove the visual and threading direction before investing in the game.

**Build:**

- Monorepo, strict TypeScript, ESLint boundaries, Vitest, CI and required scripts.
- `CLAUDE.md`, progress, decisions and budget documents.
- `package.json` license `AGPL-3.0-only` with `private: true`. Keep the repository private.
- A benchmark scene: a Worker ticking 500 moving entities at 20 Hz on a 256×256 map; transferable snapshots; Three.js instanced low-poly entities in several types with team colors; chunked terrain; fixed-angle zoom and pan; a stub territory overlay using a TSL data texture.
- A debug overlay showing FPS, tick time, entity count and active backend.
- A flag to force WebGL2, and a 60-second benchmark mode producing a JSON result.

**Gate:**

- [x] CI passes.
- [x] The scene renders on both WebGPU and forced WebGL2.
- [x] **Owner verifies** about 60 FPS with 500 units on a mid-range laptop.

If this fails, stop and propose a changed visual direction before M1.

### M1: Simulation core

**Goal:** A deterministic game world where units can be selected and moved.

**Build:**

- Fixed-point math, integer sqrt, trig tables, seeded PRNG streams.
- ECS with stable IDs, command queue, tick loop, `hashState()`, snapshot and restore.
- Seeded map generation and validation of four fair starts.
- Tile-based pathfinding with A* and flow fields, group movement, simple separation.
- Fog of war per side.
- Worker protocol, renderer integration with interpolation.
- Selection, right-click move, control groups, minimap, camera.
- Headless Node runner and replay log.
- `content` schemas and the i18n foundation.

**Gate:**

- [x] Same seed and commands produce identical hashes across repeated runs in Node.
- [x] Hashes match in Chromium, Firefox and WebKit, in CI if needed.
- [x] Restoring a snapshot and continuing gives the same hash as an uninterrupted run.
- [x] Banned APIs fail lint inside `sim` and `ai`.
- [x] Average tick is within budget with 500 units.
- [x] **Owner verifies** that moving units feels responsive.

### M2: Economy and cities

**Goal:** A player can build an economy and a second city.

**Build:**

- Resources, citizen work, farms, camps, mines, Market, University and workers.
- Build placement, construction, repair.
- Smart citizens, commerce limit, terraced cost, population cap.
- Cities, capital, city limit, economic radius, one-per-city rules.
- Territory grid, border overlay, border growth from cities and forts.
- Resource bar, build menu, idle-citizen button, city panel.

**Gate:**

- [x] Rule tests cover limits, placement and gathering.
- [x] Determinism tests still pass.
- [x] **Owner verifies** that an economy can be built by hand and the pacing feels promising.

### M3: Ages and war

**Goal:** A complete match can be played by hand against simple scripted opponents.

**Build:**

- Library, tree-based research with 5 fields, 20-25 techs, 4 ages.
- Barracks, Stable, Tower, Fort, unit production, nation-based soldiers per production, Türkiye and England data.
- Combat, original counter system, attack-move, waypoints, health bars, auto-explore.
- Attrition, city capture, assimilation.
- Capital, territory and score victories, end screen.
- Tech tree UI and score view.

**Gate:**

- [x] Tests cover research prerequisites, age advancement, counters, attrition, capture and every victory path.
- [x] Determinism tests still pass.
- [x] **Owner verifies** that a hand-played match reaches an end.

### M4: Culture, stability and police

**Goal:** Test the first half of the game's identity.

**Build:**

- Culture Center, artists, Culture research effects.
- City stability, thresholds, production effects, starvation and conquest pressure.
- Revolts and the rebel faction, possible city loss.
- Police Station with 3 tiers, autonomous officers, cosmetic patrols, activation on revolt or attack.
- Modular visual upgrades for each police tier.
- Stability display, warnings and events.
- A scenario for the owner to try: a recently conquered city under pressure while a border war continues.

**Gate:**

- [x] Tests cover all stability thresholds, officer activation, despawn, non-selectability and revolt paths.
- [x] Cosmetic patrols have no gameplay state and do not change the state hash.
- [x] Determinism tests still pass.
- [x] **Owner verifies** that police and army create a real strategic choice. If not, propose changes before M5.

### M5: Diplomacy and AI

**Goal:** Test the second half of the game's identity with real opponents.

**Build:**

- Relations, states, trade pacts, alliances, declarations, cooldowns, trust effects.
- Shared vision, allied building and attrition rules.
- Diplomacy panel, proposals, responses with reasons, event feed.
- All AI managers from section 7.10, 3 difficulties.
- Headless AI match runner with parallel execution and a metrics report: match length, age timing, win conditions, revolts, diplomacy actions and resource curves.

**Gate:**

- [x] 100 AI versus AI matches finish without a crash or lockup.
- [x] In mirrored 1v1 seeds, Hard beats Normal in at least 70% of matches.
- [x] Metrics show AI using culture, police and diplomacy.
- [x] Average match length is on track for 20-30 minutes.
- [x] Determinism tests still pass.
- [x] **Owner verifies** that diplomacy decisions matter in a 4-side match.

### M6: Demo and launch preparation

**Goal:** A polished public demo ready to be open-sourced by the owner.

**Build:**

- Versioned save and load in IndexedDB, manual save and autosave.
- Main menu, settings, guided first match teaching economy, research, culture, police and diplomacy.
- CC0 asset integration, `ASSETS.md`, audio, visual polish, loading states and error handling.
- Performance pass and WebGL2 fallback verification.
- Static deployment configuration.
- English `README.md`, build instructions, `CONTRIBUTING.md`, `LICENSE` (AGPL-3.0-only), asset license file, third-party notices.
- Open-source checklist: dependency license audit, no secrets, no Rise of Nations assets or data, no unintended references, owner's trademark check of the title.

**Important:** Do not make the repository public. The owner does that after legal review and launch preparation.

**Gate:** Every item in section 9 is complete and the **owner approves** the demo.

## 9. Stage 1 definition of done

- [ ] 60 FPS on a mid-range laptop with 500 units on a 256×256 map.
- [x] Same seed and commands produce the same state hash on Chrome, Firefox and Safari.
- [x] 100 AI versus AI matches finish without a crash or lockup.
- [x] Hard beats Normal in at least 70% of matches in mirrored 1v1 tests.
- [x] A match loaded from a save produces the same state hash as an uninterrupted match.
- [x] A demo match ends in 20-30 minutes.
- [ ] A new player can complete the guided first match without help.
- [x] Every visual and audio asset has its source and license recorded in `ASSETS.md`.
- [x] All UI text comes from the English translation catalog.
- [x] No original Rise of Nations material or tables exist in the repository.

## 10. Out of scope for Stage 1

Do not implement these. Preserve only the hooks requested above.

**Planned for Stage 2:**

- 12 ages with names to be decided, future technologies, parallel research.
- 8 countries, final nation powers, nation-specific units, advantages that change by age.
- Autonomous spies from a dedicated building: the player only chooses a target country; spies move on their own, enemies cannot see them, they can steal technology and reveal enemy soldiers for a limited time.
- Compact experience-based general upgrade tree.
- ~~Wonders, wonder victory, choosing combinations of victory conditions.~~ Built early at the owner's request as Great Works and victory types (decision 0092).
- City-states were never planned here; the owner asked for them in v0.8.0 (decision 0093).
- Competitive border shifting, building attrition, supply wagons.
- Formations, flanking, raid stance, garrison and healing, siege, fort upgrades, lookout towers.
- Oil, rare resources, caravans, market trading, taxation, resource-boost buildings.
- Additional map types, nomad start, peace period.
- Help text, data panel, custom hotkeys, improved visuals.

**Planned for Stage 3:** naval units, docks, fishermen, automatic transport, air units, air bases, air defense, missile silos, missiles, nuclear embargo, Armageddon countdown.

**Deferred:** multiplayer and ranked play.

**Removed:** world-conquest campaign, Thrones & Patriots content, scenario editor, ruins, achievements, cloud saves, Twitch, leaderboards.

## 11. Gate report format

At the end of every milestone, send the owner this report and keep a copy in `docs/progress.md`:

1. What was completed.
2. Evidence: test results, benchmark numbers, hash checks.
3. How the owner can try it: exact commands and what to look for.
4. What the owner must verify.
5. Usage: tokens or cost if known.
6. Deviations, risks and decisions needing the owner.
7. Proposed next step.

## 12. Owner decisions and current defaults

Use these defaults. They do not block work. Record any change in `docs/decisions/`.

| Topic | Default |
|---|---|
| Game title | "Truce or War"; repository `truce-or-war`; package scope `@truce-or-war/*`. The owner completes a trademark check before public launch |
| Budget ceiling | Not set; report spending at every gate and ask before M1 |
| Declaration of war | Required before attacks |
| Demo nations | Türkiye and England |
| Full-game roster | Türkiye, USA, Russia, China, Germany, England, France, Japan |
| Name "Türkiye" or "Turks" | Keep as data; default "Türkiye" |
| 12-age names | Stage 2 |
| Parallel research | Stage 2 |
| Leaderboards | Removed |
| License | Private during development; AGPL-3.0-only for code at demo launch; assets under their own licenses |

Begin now with the first actions in section 1.
