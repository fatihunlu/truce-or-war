# 0052: Build anywhere within your borders

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Economy, civic and military buildings had to stand within 12 tiles of a city centre (the economic radius), while a city's borders start at 16 tiles and grow with research. In the ring between, placement said "Too far from a city" on land the player plainly owned. The owner asked that any building can be built anywhere inside the borders.

## Decision

- **A building that belongs to a city** (`needsEconomicRadius` kinds) can stand anywhere on the side's own land; it counts toward the nearest finished own city, for per-city limits (one Academy, farms per city) and for the city's stability effects (`cityCovering`, `packages/sim/src/buildings/cities.ts`).
- **On allied land** (decision on building on allied land, M5) it still needs an own city whose border reach (territory radius plus the side's border bonus) covers the spot.
- `ECONOMY.economicRadius` is removed; the refusal code is now `place.noCity` ("Not inside your borders").

## Effect

40 AI matches on seed 1 play as before (Age 2 at minute 10.1, Age 3 by 78% of sides). A regression test places a farm far out inside enlarged borders.
