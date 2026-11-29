# 0046: Rock faces behind mines are real obstacles

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Every mine site had a large crag behind it (decision 0036), but only the renderer drew it. The simulation saw open ground there, so farms were built on the rock and soldiers and horses walked over it. The owner asked that nothing be built on these mountains and nothing cross them.

## Decision

- **The crag's core is mountain in the simulation.** Map generation (`raiseCrags`, `packages/sim/src/map/generate.ts`) turns the tiles inside 75% of the crag's oval into mountain, which is impassable and unbuildable like any mountain. Mine sites and the tiles next to any site stay open, so a 2x2 Mine always fits; start clearings and lakes stay as they are. Each home area's crags rise before its forest and levelling, so the open-ground minimum still holds; a final pass covers sites outside the home areas.
- **One shape for both.** `CRAG`, `cragDirection` and `inCragCore` in `packages/content/src/map.ts` (integer only) set the direction (one of eight, away from the nearest start) and the size. The renderer raises its mound from the same values, so the rock seen is the rock that blocks.
- The home-area rule "no obstacles" now reads "no obstacles but the rock faces behind its mines".

## Effect

`map-stats` on 100 maps: no failures, 1.27 attempts on average, every start keeps 520 or more open tiles. 40 AI matches on seed 1 play as before (Age 2 at minute 10.1, Age 3 by 78% of sides). Golden map and determinism fixture regenerated.
