# Contributing

Thanks for your interest in Truce or War! Bug reports, playtest feedback and ideas are as welcome as code: [open an issue](https://github.com/fatihunlu/truce-or-war/issues/new/choose) and tell us what you think. Please follow our [code of conduct](CODE_OF_CONDUCT.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

By contributing you agree that your work is licensed under the [AGPL-3.0-only](LICENSE).

## Setup

You need Node.js 22.18 or newer and pnpm 11.

```
pnpm install
pnpm dev
```

## Checks

Run these before opening a pull request. CI runs them too.

```
pnpm lint
pnpm typecheck
pnpm test
pnpm test:determinism
pnpm build && pnpm test:e2e                # after: pnpm exec playwright install chromium firefox webkit
pnpm test:determinism:browsers
```

Useful tools:

```
pnpm test:changed                          # only the unit tests your uncommitted changes can reach
pnpm bench [-- --war]                      # simulation speed
pnpm match -- --seed 1                     # one full match, replay re-verified
pnpm ai-matches -- --n 20 --seed 1         # parallel AI matches and a metrics report
```

Starting the app with any URL flag skips the main menu: `?noai`, `?reveal`, `?seed=7`, `?scenario=unrest`, `?difficulty=hard`, `?webgl2`, `?bench`.

## Rules of the code

**Determinism comes first.** `packages/sim` and `packages/ai` may not use the DOM, timers, `Date`, `performance`, `Math.random`, floating-point trigonometry, `Math.pow`, `Math.sqrt` or `**`. Use the integer and Q16.16 helpers in `packages/sim/src/math`. Iterate entities in ascending ID. ESLint enforces these rules.

**Game rules live only in `packages/sim`.** `render` and `ui` read `protocol` and `content`, and never import `sim` or `ai`.

**Every gameplay rule gets a test,** and every bug fix gets a regression test. If a change alters rules or state on purpose, regenerate the determinism fixture with `pnpm --filter @truce-or-war/tools determinism:fixture` and say so in the pull request. Changing rules also makes older saved games refuse to load, by design.

**All player-facing text** goes through `t()` from `packages/ui/src/i18n/en.json`. Content stores IDs and translation keys, and the simulation emits codes, never text.

**Import Three.js** only from `three/webgpu` and `three/tsl`. Shaders are written in TSL.

**New dependencies** need a one-line reason and a license compatible with the AGPL in `docs/decisions/0001-dependencies.md`. If one ships in the game, run `pnpm --filter @truce-or-war/tools notices`.

**Assets** must have a verified license, recorded in `ASSETS.md`. Models are built from their sources by `pnpm --filter @truce-or-war/tools build-assets`; `ASSETS.md` explains how.

**Originality.** Mechanics may be inspired by other games. Names, art, sound, text, value tables and interface layouts must be our own.

## Pull requests

Keep each pull request to one purpose, with one commit per step, and record lasting design choices in `docs/decisions`.
