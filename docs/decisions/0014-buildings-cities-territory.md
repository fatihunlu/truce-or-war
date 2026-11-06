# 0014: Buildings, cities and territory

Status: accepted (M2). Values are in `packages/content/src/economy.ts`.

**Buildings are entities** in the same slot store as units.
- The `C_BUILDING` bit says that `kind` indexes `BUILDING_KINDS`.
- New columns: `hp`, `progress`, `tileX`/`tileY` (footprint origin), `city` (owning city handle), and for citizens `task`, `taskTarget` and `idleTicks`.
- Further mask bits are `C_COMPLETE` and `C_CAPITAL`.

**Footprints block movement as soon as a foundation is placed.**
- The nav grid keeps a terrain `base` cost, and `setFootprint` zeroes or restores the footprint.
- Every active flow field is rebuilt whenever a footprint appears or disappears, so live play and a restored world stay identical.
- On restore, footprints are reapplied before flow fields are rebuilt.

**Placement** (`buildings/placement.ts`) returns a code, never text:
- `place.outOfBounds`, `place.blocked`, `place.notOwnTerritory`;
- `place.noForest`: a camp needs at least 8 forest tiles within 4 tiles;
- `place.noMineSite`: a mine footprint must cover a mine site;
- city rules (`buildings/cities.ts`):
  - `place.outsideEconomicRadius`: civil buildings must be within 12 tiles of a finished own city centre;
  - `place.perCityLimit`: one University or Market per city;
  - `place.farmLimit`: 6 farms per city;
  - `place.cityLimit`: starts at 2 cities;
  - `place.tooCloseToCity`: city centres at least 20 tiles apart;
- `place.cannotAfford`: checked at the terraced price.

All buildings, new city centres included, need own territory.

**Terraced price:** base × (1 + terraceMilli/1000 × the number of that kind the side already owns, finished or not), rounded down.

**Construction and repair** (`systems/tasks.ts`).
- Citizens walk to the nearest open tile on the ring around the footprint.
- Each builder adds one tick of progress per tick, up to `maxBuilders` (6) per building. Hit points grow with progress.
- Repair restores 2 HP per citizen per tick and is free in M2.
- `work` picks the task from the building's state: build when unfinished, repair when damaged, gather when it has free worker slots.
- A move or stop order clears the task.

**Territory** (`systems/territory.ts`) is a per-tile owner grid, part of the hashed state.
- Finished buildings with `territoryRadius` claim a disc around their centre: city centres 10 tiles, forts 8, plus each side's `borderBonus` (research hook).
- A contested tile keeps its current owner while that owner still covers it. Otherwise it goes to the nearest covering source (ties to the lower slot), or becomes unowned.
- It is recomputed when such a building finishes or is removed.

**Standard start** (`setupBases`): each side gets a finished capital centred on its start tile, then territory, then the starting units (6 citizens and a scout) on the nearest open tiles. `MatchSetup.unitsPerSide` now means extra stress-test units, 0 in normal games.
