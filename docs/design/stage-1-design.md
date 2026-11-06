# Truce or War: Stage 1 Design Document

As of 2026-11-06

## Summary and goal

Stage 1 tests a single question: does Rise of Nations' economy and border tempo become a more enjoyable game when combined with city stability and diplomacy?

The output is a single-player demo played by 4 sides, lasting 4 ages and 20-30 minutes. The full game targets 12 ages and 60-90 minutes.

- **Preserved feel:** Fluid economy, national borders, attrition, racing through ages and high decision density.
- **Different perspective:** War alone does not decide the outcome. The internal order of cities and relations between countries also steer the game.
- **Limit of inspiration:** Rise of Nations is only a source of inspiration. Code, visuals, name, value tables and interface layout are original.

## Decisions

The decisions below are final. Everything else was designed within this frame.

| Topic | Decision | Consequence |
| --- | --- | --- |
| Full game | 12 ages, 60-90 minutes | 5-7.5 minutes per age; save and load are mandatory |
| Demo | 4 ages, 20-30 minutes | Tests the same tempo in a short match |
| Sides | 4 sides in the demo, 2 nation types | Alliances and betrayal become truly meaningful |
| Game mode | Single-player, 3 difficulty levels | Multiplayer comes later; the simulation is still built deterministically |
| Diplomacy | War, peace, alliance, trade | Tribute, embargo and diplomatic victory move to later stages |
| Countries | 8 countries in the full game, one of them Türkiye | Special powers are decided last |
| Look | Low-poly 3D, fixed-angle camera, zoom | Unit variants and city growth become cheaper |
| Visual assets | CC0 packs and code-generated parts | Style consistency is monitored separately |
| Technology | TypeScript, Three.js, Web Worker | Details are in the Technical architecture section |
| Open source | AGPL together with the demo | Starts in a private repository; visual assets are published under a separate license |

## Scope

The demo is not a miniature of the full game. It is a vertical slice that shows the game's identity. Features kept in the list were not cancelled, only moved to later stages.

| Area | In Stage 1 | In later stages |
| --- | --- | --- |
| Ages and research | 4 ages, 20-25 technologies in a 5-field tree, unit upgrades by age | 12 ages, parallel research, future technologies |
| Economy | Food, Timber, Metal, Knowledge, Wealth, Culture; commerce limit, terraced cost, population limit, smart citizens | Oil, fishermen, rare resources, taxes, market trading, resource-boost buildings |
| Cities and borders | City and capital, economic radius, national borders, border expansion, capture and assimilation, attrition | Competitive border shifting, supply wagons |
| New systems | Culture, city stability, police and revolt | Spies, general tree |
| Units and buildings | Citizen, scout, 6-8 land units, counter chart, soldiers per production by nation; barracks, stable, tower, single-level fort, police station and culture building | Formations, garrison, siege, naval, air, missiles, wonders |
| Diplomacy | War, peace, alliance, trade | Tribute, embargo, diplomatic victory |
| Victory | Capital capture, territorial dominance, score | Wonder victory, combining conditions |
| Map and AI | One randomly generated land map, 3 AI opponents, 3 difficulty levels | Other map types, nomad start, peace period |
| Interface | Minimap, idle citizen, control groups, selection, command palette, health bars, pause, zoom, save and load, guided first match | Help text, data panel, customizable hotkeys |

**Removed from the list:** Conquer the World campaign, Thrones & Patriots content, multiplayer features, scenario editor, ruins, achievements, cloud saves and Twitch. Multiplayer will be revisited later.

**Two recommendations that differ from the owner's list:** The tutorial removed in the list was added back as a short guided first match, because it is needed to introduce police and diplomacy. Save and load were not in the list and were added for the 60-90 minute game.

## Game loop

Each age adds a new choice for the player: first growth, then relations, then war and internal order. The durations below are initial targets and will change through testing.

1. **Ancient Age, minutes 0-5:** Found the capital, produce citizens, gather food and timber, scout, choose the first research.
2. **Classical Age, minutes 5-12:** Found a second city, start producing culture, borders meet neighbors. The first trade and alliance decisions arrive.
3. **Medieval Age, minutes 12-20:** Build an army, declare war or defend an ally. Stability falls in captured cities and the risk of revolt begins.
4. **Gunpowder Age, minutes 20-30:** Split resources between police and army, test alliances, go for a capital or territory victory.

The demo's measure is simple: throughout the match, the player should be asking, "Should I fight now, or should I fix my cities and relations?"

## System design

Culture, stability, police and diplomacy together form the game's identity. Numbers are initial values, are not copied from Rise of Nations and are tuned through testing.

### Economy

- The demo has 6 resources: Food, Timber, Metal, Knowledge, Wealth and Culture.
- Resources never run out. Production is limited by the commerce limit, which pushes the player toward choices instead of upkeep.
- Wealth comes from the market and trade agreements.
- Culture is not free: artists working in the culture building produce it.

### Ages and research

- Research consists of 5 fields shown as a tree: Military, Civic, Commerce, Science and Culture.
- Each field has 4-5 technologies, for 20-25 nodes in total.
- Advancing an age requires enough research and resources.
- Content lives in data files, so moving to 12 ages grows the data, not the code.

### Cities and borders

- Buildings can only be placed on own or allied territory. Most civil buildings must be within a city's economic radius.
- Borders expand through new cities, Civic research and forts.
- Units on non-allied territory suffer attrition.
- A captured city starts with low stability during assimilation.

### City stability, police and revolt

Each city has a stability value from 0 to 100. Culture and police raise it; recent conquest, starvation and war pressure lower it.

```mermaid
flowchart LR
  police["Police station<br/>Tiered, not controlled by the player"]
  culture["Culture<br/>Produced by artists"]
  pressure["Recent conquest, starvation, war<br/>Create pressure on the city"]
  stability["City stability<br/>0-100"]
  revolt["Revolt<br/>Rebels appear"]
  output["Production falls<br/>Culture also declines"]

  police -- raises --> stability
  culture -- raises --> stability
  pressure -- lowers --> stability
  stability -- below 30 --> revolt
  police -- suppresses --> revolt
  revolt --> output
  output -- stability falls further --> stability

  classDef key stroke-width:3px
  class stability key
```

*City stability loop: when stability falls, production and culture fall too, and police break this cycle.*

This loop forces the player to choose between the army and internal order.

| Stability | State | Effect |
| --- | --- | --- |
| 60 and above | Calm | Normal production |
| 30-59 | Unrest | Production falls, police patrols increase |
| Below 30 | Revolt | Rebels appear; if not suppressed, the city can be lost |

The police system is one of the game's biggest additions:

- Each city has a police station that provides internal security.
- The station is upgraded in tiers. As it develops, the city also looks more protected.
- Officers suppress revolts and respond when the city is under attack.
- They are not as strong as soldiers and the player does not control them.
- Normally they patrol the city as animation.

Technical note: Patrols are normally visual only. Officers turn into simulation units at the moment of a revolt or attack. This keeps patrols in every city from loading the processor.

### Diplomacy

- Diplomacy is the foundation of the game. Each relation among the 4 sides has a value from -100 to +100.
- The match starts neutral. Attacks are not possible without a declaration of war, and a declaration also affects relations with other countries.
- **Trade:** Gives both sides Wealth and breaks down during war.
- **Alliance:** The player and the ally suffer no attrition on each other's territory and share vision. Breaking an alliance also reduces the trust of the other sides.
- **Peace:** Accepted or refused according to the balance of power and past behavior.

### Units and combat

- The demo has citizens, scouts and 6-8 land units.
- The counter chart uses original values. The original table is not copied.
- The number of soldiers from one production can be 1, 2 or 3 depending on nation and age. Cost and time change accordingly.
- In the demo, this is what first distinguishes the two nations. Special powers are left for last.

### AI and difficulty

- The AI uses rule-based openings and a system that decides through utility scores. No language model is used in the game.
- Easy, Normal and Hard use the same AI. The difference comes from decision speed, scouting and resource advantage.
- The AI has to play the economy, culture, stability, research, army and diplomacy. This makes it the riskiest work in the demo.

### Victory conditions

- **Capital:** Capture an enemy capital and hold it until the timer ends.
- **Territory:** Control a set large share of the map. The threshold is determined through testing.
- **Score:** At the end of the time limit, the highest score made up of economy, territory, culture and army wins.

## Technical architecture

The main decision is to separate game rules completely from rendering. This allows the game to be tested without a browser, saved safely and moved to multiplayer later.

```mermaid
flowchart LR
  subgraph main["Main thread"]
    direction TB
    ui["UI<br/>React and Zustand, DOM over the canvas<br/>Research tree, diplomacy, commands"]
    render["Rendering<br/>Three.js, WebGPU with WebGL2 fallback<br/>Units, map, borders, fog"]
  end

  subgraph worker["Web Worker"]
    direction TB
    ai["AI<br/>Utility scores, rule-based openings<br/>3 difficulty levels share the same code"]
    sim["Simulation<br/>20 Hz fixed tick, small ECS<br/>Integer math, seeded RNG"]
    ai -- same commands --> sim
  end

  subgraph support["Depend on the simulation package"]
    direction TB
    content["Content data<br/>Files validated with Zod<br/>Ages, units, technologies"]
    save["Save and load<br/>Versioned state in IndexedDB<br/>Autosave and manual save"]
    tests["Headless tests<br/>AI matches in Node<br/>Same seed, same state digest"]
  end

  ui <-- "commands and state digest" --> sim
  sim -- read-only --> render
  support --> worker

  classDef key stroke-width:3px
  class sim key
```

*Demo architecture: the simulation is separate from rendering; the UI sends commands and rendering only reads.*

The AI also uses the same commands as the player, so it cannot bypass the rules.

- **Code structure:** A pnpm monorepo with `sim`, `ai`, `content`, `render`, `ui` and `app` packages. `sim` cannot depend on the DOM or Three.js.
- **Determinism:** Game logic does not use `Math.random`, `Date` or `Math.sin`. Positions use Q16.16 fixed point, and trigonometry is read from tables.
- **Worker communication:** State is sent through transferable typed arrays. `SharedArrayBuffer` is not required, because it needs special server headers.
- **Rendering:** A fixed-angle camera and `InstancedMesh`. [Shaders are written in TSL from the start](https://www.utsubo.com/blog/webgpu-threejs-migration-guide), because `ShaderMaterial` does not work with `WebGPURenderer`.
- **Pathfinding:** A* and flow fields on a tile grid. No physics engine is used.
- **Tests:** Determinism and rule tests with Vitest, AI matches in Node, browser smoke tests with Playwright.
- **Publishing:** A static site. Stage 1 has no game server.

## Art, audio and originality

In the demo, units and buildings are a mix of ready-made CC0 packs and code-generated parts. [Kenney](https://app.cinevva.com/guides/sketchfab-polyhaven-kenney) and [Quaternius](https://gamefromscratch.com/quaternius-free-3d-assets/) are the starting candidates.

- **Style consistency:** Instead of mixing the two packs at random, use the same color palette, shared materials and the same scale.
- **Attachments and colors:** Nation and age differences are shown first through color and attachment parts.
- **City development:** Police upgrades add modular parts such as walls, towers and barriers to buildings.
- **Record keeping:** The source and license of each file are listed in `ASSETS.md`. A pack's license is verified on its own page before use.
- **Audio:** A small number of CC0 effects and one music track are enough for the demo.

**Not to be copied:** Rise of Nations' name, visuals, audio, unit values, counter chart, wonder bonuses and interface layout. Mechanical ideas serve as inspiration; expression stays original. An intellectual property lawyer should be consulted before publishing.

## Roadmap and acceptance criteria

The demo is estimated at about 35,000 lines, 0.3 billion tokens and $700-7,300 at Opus 5.5 API list prices. These figures are assumptions, not measurements; visual asset production and human testing are not included.

| Milestone | Scope | Estimate | Exit condition |
| --- | --- | --- | --- |
| M0: Performance spike | Tick in a Worker, 500 units, 256×256 map | ~1k lines | 60 FPS on a mid-range laptop |
| M1: Simulation core | ECS, map, selection, movement, pathfinding, determinism test | ~7k lines | The same seed produces the same digest |
| M2: Economy and cities | Resources, citizens, cities, buildings, national borders | ~6k lines | The economy can be built by hand |
| M3: Ages and war | 5-field tree, 4 ages, units, attrition, capture | ~6k lines | A hand-played match reaches its end |
| **M4: Culture, stability and police** | Culture building, stability, revolt, police tiers | ~4k lines | A real choice emerges between police and army |
| **M5: Diplomacy and AI** | 4 sides, relations, war, peace, alliance, trade, 3 difficulty levels | ~7k lines | Hard beats Normal in 70% of matches |
| M6: Demo and launch | Save, guided first match, visual polish, AGPL release | ~4k lines | A new player finishes the first match unaided |

The demo has seven steps, each with an exit condition. The core idea is tested in M4 and M5, shown in bold.

The next step does not begin until the exit condition of the current step is met. If M0 fails, the visual direction changes before M1. If M4 and M5 are not enjoyable, the design is corrected before moving on to the full game.

The demo is considered complete when the following items are met:

- [ ] 60 FPS on a mid-range laptop with 500 units on a 256×256 map.
- [ ] The same seed and commands produce the same state digest on Chrome, Firefox and Safari.
- [ ] 100 AI versus AI matches finish without a crash or lockup.
- [ ] Hard beats Normal in at least 70% of matches.
- [ ] A match loaded from a save produces the same state digest as an uninterrupted match.
- [ ] A demo match ends in 20-30 minutes.
- [ ] A new player completes the guided first match without help.
- [ ] The source of every visual and audio asset is recorded in `ASSETS.md`.

## Open decisions

Only the first item is required to begin coding. The others can wait until the relevant milestone.

- [ ] **GitHub connection:** No GitHub account was connected to the session that produced this document. A private repository requires connecting one under Connectors in claude.ai settings.
- [ ] **Budget limit:** What should the upper limit be for Stage 1?
- [x] **Game title:** Truce or War. A trademark check is still required before public launch.
- [ ] **8 countries:** Recommendation: Türkiye, USA, Russia, China, Germany, England, France and Japan.
- [ ] **The name Türkiye:** Since the game starts in the Ancient Age, "Turks" may fit better.
- [ ] **Two nations in the demo:** Recommendation: Türkiye and England.
- [ ] **Names of the 12 ages:** Ancient, Classical, Medieval and Gunpowder are enough for the demo; the rest are decided in Stage 2.
- [ ] **9 undecided rows in the list:** Recommendation: keep Inexhaustible resources, Parallel research, Supply wagon, Nuclear embargo, Score victory and Combining victory conditions. Move Building attrition, Flanking and the Armageddon countdown to later.
- [ ] **Leaderboards:** Kept in the list, but they need a server in a single-player game without cloud services. Recommendation: remove them.
