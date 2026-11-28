# 0042: Building spots must be reachable

Date: 2026-11-28. Status: proposed, waiting for the owner.

## Context

Placement checked terrain, borders and city rules, but not whether builders could get to the spot. A foundation behind water or inside a pocket of buildings took the resources and was never built: builders walked, failed and gave up. A second cause made it worse: a builder walked to the ring tile nearest to it, even when that tile was across water while the far side of the building could be reached.

## Decision

- **Walkable regions.** The nav grid labels its open tiles by connected region (`regionAt`, `packages/sim/src/nav/grid.ts`). It uses 4-neighbour flood fill, which matches where units can walk, because a diagonal step needs both orthogonal neighbours open. The labels are derived from the grid and rebuilt lazily after `setFootprint` changes it. They are never hashed or saved, and the result does not depend on when they are rebuilt.
- **New placement rule, `place.unreachable`.** An open tile on the ring around the footprint (where builders stand) must share a region with one of the side's citizens. With no citizens out, the side's City Centers count instead. A side with neither is not held back. If some ring tile can be reached, a builder reaches it without crossing the footprint, so the check on the grid before placement is enough. The rule is checked after the city rules and before the price, so the cheaper checks reject most spots the AI tries first.
- **Builders choose a ring tile they can reach,** the nearest one in their own region, and fall back to the old choice only when none is reachable.

## Alternatives considered

- **Check from the citizens named in the build command:** this would be more exact, but the placement preview (ghost) has no builders and the AI places before choosing them. The side-wide check catches the common cases (water, closed pockets). A named builder who is cut off still gives up as before.
- **Refuse spots that would close off other buildings:** this needs a check after placement for every building and was left out. A wall of buildings can still enclose a farm.
- **A path search per check:** the AI tries hundreds of spots per search, and region labels make each check cost almost nothing.

## Effect

8 AI matches on seed 1, before and after: more sides reach Age 2 (97% against 88%) and Age 3 (75% against 63%). The tick costs 0.44 ms against 0.41 ms. The determinism fixture is unchanged.
