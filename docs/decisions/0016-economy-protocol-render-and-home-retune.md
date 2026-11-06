# 0016: Economy protocol, building rendering, and the home-area retune

Status: accepted (M2)

**Messages.**
- Worker to main:
  - `territory`: the owner grid, sent when its checksum changes, checked every 10 ticks;
  - `digest`: every 5 ticks (4 Hz), from `sim/src/digest.ts`. It carries stock, capped rates, commerce limits, population and cap, idle citizen handles, the smart-citizen setting, city count and limit, a build menu with current terraced prices, and the inspected building: hit points, progress, workers, queue, train options with codes, and the buildings that belong to a city;
  - `placement`: the answer to a placement query, as a `place.*` code.
- Main to Worker: `inspect` (building handle) and `queryPlacement` (id, kind, tile). Placement previews therefore use the simulation's own rules, never a copy on the main thread.

**Rendering** (`render/src/buildings.ts`).
- One instanced body per building kind, sized to the footprint and inset 0.3 tiles, in team colour.
- City centres get a roof, taller on the capital.
- Foundations are 35% height and tinted toward a scaffold colour.
- The selected building gets a ring.
- The real territory grid replaces the M0 border stub.
- Limitation: enemy buildings are shown only while in sight. There is no "last seen" memory yet.

**Selection.** Clicking a building selects it and asks the Worker to describe it; foreign buildings can be inspected too. Right-clicking an own building with units selected sends a `work` order; elsewhere it moves.

**Home-area retune.** The first values made the start unplayable:
- the home mine sites and most of the forest lay outside the 10-tile city border and the 12-tile economic radius;
- the 20-tile city spacing made a second city impossible inside a 10-tile border.

New values:

| Setting | Old | New |
|---|---|---|
| Start clearing | 8 tiles | 6 tiles |
| Mine sites | 12–19 tiles out | 9–11 tiles out |
| Resource normalisation radius | 22 tiles | 16 tiles |
| Forest per start | 150–180 tiles | 90–115 tiles |
| Open ground per start | at least 1,050 tiles | at least 520 tiles |
| City border | 10 tiles | 16 tiles |
| Minimum city spacing | 20 tiles | 12 tiles |

- The generator also removes home mine sites farther than 11 tiles before topping up to 3.
- The 16-tile border fully contains the 12-tile economic radius.
- A second city fits roughly 12–14.5 tiles from the first.
- The no-lakes-or-mountains zone shrinks with the normalisation radius (22 to 16 tiles), which partly relaxes the "tidy home areas" trade-off from 0008.

Over 100 seeds: no failures, 1.2 attempts on average, worst start-to-start ratio 1.28.

**Regression test** (`buildings.test.ts`, "home area is buildable"): on generated maps, every side can place a mine on each of its 3 home mine sites, at least one woodcutter camp, and a second city.
