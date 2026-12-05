<h1><img src="packages/ui/src/brand/logo.svg" alt="Truce or War" width="560"></h1>

**A real-time strategy game for the browser where peace can win as well as war.**

[![Play in your browser](https://img.shields.io/badge/%E2%96%B6%20Play-in%20your%20browser-e8b94a?style=for-the-badge)](https://fatihunlu.github.io/truce-or-war/)

[![CI](https://github.com/fatihunlu/truce-or-war/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/fatihunlu/truce-or-war/actions/workflows/ci.yml)
[![Deploy](https://github.com/fatihunlu/truce-or-war/actions/workflows/deploy.yml/badge.svg)](https://github.com/fatihunlu/truce-or-war/actions/workflows/deploy.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

<a href="https://fatihunlu.github.io/truce-or-war/"><img src="docs/media/screenshot.jpg" alt="A Japanese city seven minutes into a match: a city centre flying its flag, ringed by fields and buildings, with citizens at work inside the city's golden border and mountains around it." width="100%"></a>

Build an economy, race through four ages and draw your borders. But armies alone won't carry you: a city that goes hungry, gets conquered or lives under endless war starts to unravel, and the neighbour you betrayed last time will remember it. Keep your people calm, choose your friends well, and go to war only when you must.

No install, no account: it runs in a browser tab.

## What's in the demo

- **Four sides on a generated map,** in matches of 20 to 30 minutes: 1 v 1, free for all with 3 or 4 sides, or 2 v 2.
- **Eight nations:** England, Türkiye, France, Germany, Mongolia, China, Japan and Russia, each training its troops in its own way.
- **Six resources, a research tree and four ages,** from the Ancient to the Gunpowder Age.
- **Cities with a mood.** Culture and police keep a city calm; conquest, hunger and war unsettle it. Let it slide and rebels rise.
- **Diplomacy that remembers:** trust, trade pacts, alliances, and the price of breaking them.
- **AI opponents** on three difficulty levels. They play by the same rules as you, fog of war included.
- **A guided first match,** saved games, and sound.

This is an early demo: single player against the AI, one kind of map, and plenty still to come.

## Your first match

New here? Pick **Guided match** on the title screen. It walks you through the economy, research, culture, police and diplomacy in about fifteen short steps.

| Control | Action |
|---|---|
| WASD, arrows, screen edges | Move the camera |
| Mouse wheel | Zoom |
| Left click or drag | Select |
| Right click | Move, attack, or send citizens to work |
| Ctrl + right click | Attack-move |
| Shift + right click | Queue a waypoint |
| Space | Pause |
| T / P / O | Tech tree / score / diplomacy |
| H / X | Stop / send scouts exploring |
| Backspace | Jump to the latest alert |

With soldiers selected, the **Formation** picker beside the orders lines them up as a block, a line or a column wherever you send them.

The **Idle** button at the end of the resource bar jumps to citizens with nothing to do. Shift-click it to select them all. Alerts with a red or gold pin (a city in revolt, units under attack) are clickable and take the camera there, and a ring marks the spot on the minimap.

## Browser support

The game uses WebGPU where it can and falls back to WebGL2 everywhere else, so any recent Chrome, Edge, Firefox or Safari will run it. A mouse and keyboard work best. Safari before 18.4 plays without sound.

## Found a bug? Have an idea?

[Open an issue](https://github.com/fatihunlu/truce-or-war/issues/new/choose). We'd love to hear from you. For a bug, a replay helps a lot: turn on **Show performance stats** under **Settings** on the title screen, and the stats box at the top right of a match gets a **Download replay** button. Attach that file to the issue. The simulation is deterministic, so a replay lets us see exactly what you saw.

## Run it yourself

You need [Node.js](https://nodejs.org/) 22.18 or newer and [pnpm](https://pnpm.io/) 11.

```
pnpm install
pnpm dev          # open the printed address
pnpm build        # static site in apps/web/dist
```

The build is a static folder with relative paths, so any static host can serve it. The public version is published from `main` to GitHub Pages by the [Deploy](.github/workflows/deploy.yml) workflow ([decision 0040](docs/decisions/0040-static-deployment.md)).

## How it's built

TypeScript throughout. The simulation runs in a Web Worker at a fixed 20 ticks per second using only integer and fixed-point math, so the same seed and the same commands give the same match in every browser. Rendering is Three.js with WebGPU and TSL shaders; the interface is React.

```
apps/web          composition, Worker bootstrap, saves, sound
packages/protocol Worker <-> main thread messages
packages/content  game data, IDs and translation keys
packages/sim      deterministic rules
packages/ai       deterministic AI
packages/render   Three.js WebGPURenderer, TSL shaders
packages/ui       React overlay and the English text catalog
tools             headless runners, benchmarks, asset builder
```

Design decisions are written down in [docs/decisions](docs/decisions). Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits and license

Models and sounds are by [Kenney](https://www.kenney.nl), released under CC0. Thank you, Kenney!

The code is licensed under the [GNU Affero General Public License v3.0 only](LICENSE). Game assets are under their own license: see [assets/LICENSE.md](assets/LICENSE.md) and [ASSETS.md](ASSETS.md). Libraries are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
