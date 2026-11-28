# Truce or War

A real-time strategy game for the browser. Build an economy, race through the ages and fight over borders, but war alone will not decide the match: the internal order of your cities and your relations with other nations matter just as much.

- Four sides on a generated map, in matches of 20-30 minutes.
- Six resources, a research tree and four ages.
- Every city has a stability value. Culture and police raise it; conquest, hunger and war lower it. Let it fall and rebels appear.
- Diplomacy with trust scores, trade pacts, alliances and betrayal.
- AI opponents on three difficulty levels, playing every system under fog of war.
- A guided first match, saved games and a deterministic simulation.

This is the Stage 1 demo.

## Play it locally

You need [Node.js](https://nodejs.org/) 22.18 or newer and [pnpm](https://pnpm.io/) 11.

```
pnpm install
pnpm dev
```

Open the printed address. New players should start with **Start guided match**.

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

The game uses WebGPU where available and falls back to WebGL2. The full game is tested automatically in Chromium; the simulation's results are also checked in Firefox and WebKit. Safari before 18.4 plays without sound.

## Build

```
pnpm build        # static site in apps/web/dist
```

The result is a static folder with relative paths, so any static host can serve it.

## Deployment

Releases go out from `main`. When CI passes on `main`, the [Deploy](.github/workflows/deploy.yml) workflow builds the same commit and publishes it to GitHub Pages at <https://fatihunlu.github.io/truce-or-war/>. Day-to-day work merges into `develop`; merging `develop` into `main` is a release. See [decision 0040](docs/decisions/0040-static-deployment.md).

## How it is built

TypeScript throughout. The simulation runs in a Web Worker at a fixed 20 ticks per second, using only integer and fixed-point math, so the same seed and commands give the same result in every browser.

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

Design decisions are recorded in [docs/decisions](docs/decisions). To work on the code, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The code is licensed under the [GNU Affero General Public License v3.0 only](LICENSE). Game assets are under their own license: see [assets/LICENSE.md](assets/LICENSE.md) and [ASSETS.md](ASSETS.md). Libraries are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Models and sounds are by [Kenney](https://www.kenney.nl), released under CC0.
