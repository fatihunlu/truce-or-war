# Truce or War

Browser RTS in TypeScript. The implementation spec is [docs/design/stage-1-brief.md](docs/design/stage-1-brief.md); intent is in [docs/design/stage-1-design.md](docs/design/stage-1-design.md). If they conflict or a requirement cannot work, stop and ask the owner.

Start every session by reading [docs/progress.md](docs/progress.md). Do not start a milestone until the owner approves the previous gate.

## Commands

```
pnpm install                 # pnpm 11, Node >= 22.18
pnpm dev                     # Vite dev server (apps/web)
pnpm build                   # static build to apps/web/dist
pnpm lint | pnpm typecheck | pnpm test | pnpm test:determinism
pnpm test:changed            # only the unit tests that uncommitted changes can reach; seconds for render and ui work
pnpm test:e2e                # Playwright smoke, bundled Chromium (needs pnpm build); draws the scene only in tests tagged @draws (decision 0087)
pnpm test:e2e:webgpu         # same, installed Chrome with GPU; asserts WebGPU (local only)
pnpm bench [-- --war]        # headless sim tick benchmark -> tools/out/bench-sim.json
pnpm matches -- --n 4 --seed 1   # scripted matches; records and re-verifies replays
pnpm replay -- <file.json>       # verify a replay (e.g. downloaded from the debug overlay)
pnpm test:determinism:browsers   # fixture replay hashes in Chromium, Firefox, WebKit (needs pnpm build)
pnpm --filter @truce-or-war/tools determinism:fixture   # regenerate the fixture deliberately
pnpm --filter @truce-or-war/tools gen:trig   # regenerate sim trig tables
pnpm --filter @truce-or-war/tools map-stats -- --n 100 --seed 1 [--map id] [--players 2]   # map mix and fairness per land and side count
pnpm economy -- --seed 1 --minutes 12   # scripted four-side build order, pacing metrics
pnpm match -- --seed 1 [--side0 scripted] [easy|normal|hard|expert] [--map id]   # full match vs the AI; replay re-verified
pnpm ai-matches -- --n 100 --seed 1 [--mirror [--levels expert,hard]] [--map id] [--players 2]   # parallel AI matches and metrics; --mirror plays two levels 1v1, Hard vs Normal unless told (decision 0089)
pnpm ai-matches -- --n 160 --seed 1 --nations   # win rate per nation, each nation in as many matches as the others (decision 0083)
pnpm ai-matches -- --n 40 --seed 1 [--victory culture] [--level hard]   for these victory types alone, all sides on this level; the report counts Great Works (decision 0092)
pnpm ai-matches -- --n 40 --seed 1 --citystates 1   with so many city-states per player, none when left out; the report counts those taken and still free. `pnpm match` takes it too (decision 0093)
pnpm --filter @truce-or-war/tools save-cost -- --minutes 30   # save time and size as a match goes on
pnpm --filter @truce-or-war/tools works-gain -- --n 20   # what city works add to income in AI matches
pnpm --filter @truce-or-war/tools cities-gain -- --n 24   # income by number of cities in AI matches
pnpm --filter @truce-or-war/tools build-assets   # rebuild assets/game from unpacked packs (see ASSETS.md)
pnpm --filter @truce-or-war/tools notices   # regenerate THIRD_PARTY_NOTICES.md
```

With no URL flags the app opens the main menu; any flag starts a match directly, with the stats overlay on. App URL flags: `?play` as from the menu (no forced stats), `?webgl2` force WebGL2, `?bench=60` benchmark seconds (implies `?reveal`), `?units=125` per side, `?seed=1`, `?reveal` no fog, `?noai` no opponents, `?nation=england`, `?war=3` first opponent declares war at minute 3 (others staggered after it), `?scenario=unrest` a just-conquered city under attack, `?scenario=watch` every age's city watch, one per side (decision 0053), `?scenario=harbor` a Harbor per side at every level with its fleet, each side in the age its Harbor's level opens in (best with `&map=sapphire_isles`; decisions 0069, 0086), `?scenario=siege` a siege column of every engine, in the last age with all levels bought, bringing down side 1's outworks and capital, with a top-level Siege Workshop at home (decisions 0072, 0086), `?scenario=works` a full city in the last age with no city works yet, to build them and see before and after; the other sides have some or all (decision 0073), `?scenario=heroes` a Hall of Heroes, a hero and an escort per side, each side in a later age than the last, its citizens dressed for it (decisions 0076, 0078), `?scenario=nations` a company of each side's special unit at home; the player's soldiers turn into it 12 seconds in, best with `&nation=` (decision 0083), `?scenario=religion` a temple at each of its five looks per side, in the last age, clergy tending wounded soldiers and two missionaries ready for both skills, best with `&nation=` (decision 0084), `?scenario=army` every land unit on parade in the last age, the player with the most levels bought and each side after it one fewer, and a line of the player's fighting side 1's beside it, best with `&noai&nation=` (decision 0085), `?scenario=march` a full city with every addition to queue, and beside it a wounded army with clergy, a missionary and citizens among them, an enemy company a short march away; best with `&noai&reveal` (decisions 0073, 0084), `?scenario=discovery` the Age of Discovery: every soldier on parade, the player's city and army changing with the age 12 seconds in, an Explorers' Guild to send out, a Hall of Heroes with its hero, a Guardhouse, and three Field Guns against side 1's infantry, best with `&noai&nation=` (decision 0086), `?scenario=greatwork` the Great Works: the player's builders and stock for any of its nation's three, side 1's finished one two and a half minutes from victory with the player's column before it, side 2 half way through one and side 3 just begun, best with `&noai&nation=`; `&ai=france,turkiye,japan` gives the others their nations (decision 0092), `?scenario=citystates` city-states in the Medieval Age: the player's army and Rams before the nearest, a scout watching each, the second nearest one gift short of a friend, best with `&noai&nation=`; `&citystates=2` shows all eight (decision 0093), `?scenario=victory` and `?scenario=defeat` a match that ends five seconds in, to see the result screen, `?difficulty=easy|normal|hard|expert` the opponents' level, `?victory=conquest,culture` the ways to win the match is played with, both when left out (decision 0092), `?citystates=1|2` city-states per player, none when left out, as many as the land holds (decision 0093), `?map=heartland|wildwood|silver_sea|iron_ridges|sapphire_isles|sundered_realms` the land (decisions 0068, 0069), `?song=2` only this song of [docs/music.md](docs/music.md), `?quality=low|medium|high` graphics level for the run, over the setting (decision 0055). `?resume=<id>` and `?load=<id>` continue a match (a menu match's URL becomes `?resume=` so a reload continues it; decision 0043).

## Permanent rules

- Code, comments and docs in English. All UI text via `t()` from `packages/ui/src/i18n/en.json`, and every new or changed text also in the other catalogs there (`tr.json`; decision 0082, [docs/localization.md](docs/localization.md)). Format numbers, percentages and dates with the helpers in `i18n/index.ts`; content stores IDs and translation keys; `sim` emits codes, never text.
- No Rise of Nations names, assets, values, tables or layouts. Our own values only.
- Game rules live only in `packages/sim`. `render`/`ui` read `protocol`/`content` and never import `sim` or `ai`.
- `sim` and `ai`: no DOM, Three.js, React, timers, `Date`, `performance`, `Math.random`, float trig/pow/sqrt, `**`. Integers or Q16.16 only. ESLint enforces this; `tools/src/lint-boundaries.test.ts` proves it.
- Determinism: 20 Hz fixed tick, seeded PRNG, iterate in ascending entity ID, commands ordered by (tick, player, seq).
- Math: use `packages/sim/src/math` (Q16.16 with floor rounding and saturation, 4096-unit angles, named RNG streams). See decision 0006.
- Every gameplay rule gets a test; bug fixes get regression tests.
- New dependency: one-line justification and license in `docs/decisions/0001-dependencies.md` (AGPL-3.0 compatible).
- Keep command output short (about 30 lines); write details to files.
- One branch and one PR into `develop` per milestone (e.g. `m1/simulation-core`), with one commit per planned piece. Never push to `main`. No parallel agents unless the owner asks.
- Update `docs/progress.md`, `docs/budget.md` and `docs/decisions/` as you go.
- Tick a milestone's exit criteria in the brief (section 8) once they are met; tick "Owner verifies" only after the owner approves the gate.

## Architecture

```
apps/web          composition, Worker bootstrap (wall-clock timing lives here)
packages/protocol Worker <-> main messages      (no game deps)
packages/content  data, IDs, translation keys   (no game deps)
packages/sim      deterministic rules           (content, protocol)
packages/ai       deterministic AI              (sim, content, protocol)
packages/render   Three.js WebGPURenderer, TSL  (content, protocol)
packages/ui       React + Zustand overlay, i18n (content, protocol)
tools             headless runners, benchmarks
```

Import Three.js only from `three/webgpu` and `three/tsl` (never `three`), so only one copy is bundled. Shaders are TSL only.
