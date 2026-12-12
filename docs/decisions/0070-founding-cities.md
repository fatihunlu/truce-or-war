# 0070: Founding cities: past the border, in a clearing

Status: accepted (owner's request on 2026-12-09: founding a new city was too hard, with no room anywhere and no city in a forest; founding a city should clear some of the forest).

The values live in `packages/content/src/economy.ts` (`ECONOMY.foundingReach`, `ECONOMY.cityClearing`).

## What was wrong

Forest and hills never blocked a building: only mountains, water and other buildings do. The real squeeze was the band a new city could use. A City Center had to stand fully inside its own borders (16 tiles from its city), and at least 12 tiles from any other city. That left a ring about three tiles wide at the edge of the borders, and part of it was mountain. Once farms and houses filled the ring, there was no room for a city at all. Near the capital the message said "Too close to another city"; one step past the border it said "Must be inside your borders".

In a forest, the placement preview stood among the trees, which hid it and its green or red tint. Players read that as "cities cannot go in a forest".

## The rules

- **Founding past the border.** A City Center may also stand on unclaimed land, as long as its centre lies within `foundingReach` (6) tiles past the border reach of one of the side's finished cities. Border reach is the city's territory radius plus the side's border bonus, as for allied land (decision 0052). The usable band becomes about 10 tiles wide instead of 3. The other rules stay the same:
  - the city limit;
  - 12 tiles from any other city;
  - passable ground;
  - citizens must be able to walk there.
- An unfinished city claims no land and gives no reach.
- A City Center can never stand on land another side holds (`place.foreignLand`, "Cannot stand on another nation's land"). Past the reach, the code is `place.tooFarFromBorders` ("Too far past your borders"). Every other building still needs own (or allied) land, as before.
- **The clearing.** Laying a new city's foundation, by the `build` command, turns every forest tile within `cityClearing` (4) tiles of its centre into open land. The nav grid's base cost follows, so people there walk at open-land speed. Tiles under a building stay blocked, and open at open-land cost when it is gone. Starting capitals clear nothing, so the land's start fairness (decision 0068) is unchanged.
- Cleared tiles are part of the terrain, so saves keep them. On load, the nav grid is rebuilt from the tiles.

## What the player sees

- The Worker sends the land as the player knows it (`tiles` message) whenever a tile in sight has changed. A forest cleared out of sight still stands for the player until they see the spot, like borders seen once (`seeTiles` in `apps/web/src/sight.ts`).
- The view fells the trees and bushes on cleared tiles and opens the far canopy there. Stumps and fallen logs stay, as in a fresh clearing. Felled trees stay down when the ground is re-read later, for example when a building nearby levels it, and they drop no more leaves. The minimap recolours the land.
- The placement preview draws its footprint plate and a faint silhouette over whatever stands in front of it (`THROUGH_OPACITY`), so its verdict reads in a forest or behind a hill.

## Trade-offs

- Expansion is easier and goes further out. Cities spread more, and the border between rivals is reached sooner. A city founded on unclaimed land claims it only when it is finished, so its foundation stands outside any border until then.
- The opponents use the same placement check, so they gain the same room. Their search still takes the nearest valid spot first.
- The ground under a clearing keeps its forest-floor tint, which reads as a fresh clearing.
- A loaded save shows the land as it is now, including clearings the player had not seen yet.
