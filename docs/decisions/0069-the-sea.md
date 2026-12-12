# 0069: The sea: Harbors, fishing, warships, transports, Sea Trade and two sea lands

Status: accepted (owner's request on 2026-12-08: a Harbor that brings Wealth from sea trade and grows in levels with towers on its corners, like the Guardhouse; fishing boats with a limit that grows with the Harbor; a transport for armies; an archer ship and a bombard ship, with more ships later; one upgrade per age for every Harbor unit; Sea Trade learned once for every Harbor; an island land and a land that the sea splits into two or four parts).

All numbers are our own starting values, set by testing. The values live in `packages/content/src/naval.ts`, `units.ts`, `economy.ts` and `upgrades.ts`.

## The Harbor

- One per city. It costs 160 Timber and 40 Wealth, takes 45 s to build and has 1,600 hit points. It must stand inside the city's territory with its edge on open water: a sea-grid region of at least 120 tiles (`place.noCoast` otherwise).
- It brings 15 Wealth a minute from sea trade, under the commerce limit like any income. That is deliberately little: every Harbor adds its own trade, so wealth from the sea comes from having many Harbors, not from one strong one (owner's request on 2026-12-09). Even at the top level with all of Sea Trade, one Harbor earns less than a Market (57 against 60 a minute).
- It trains fishing boats, transports, war galleys and gunships. Ships are launched on the water beside it.
- **Harbor Works** is the Harbor's upgrade path (`BUILDING_UPGRADES.harbor`). It has four levels, and level n needs age n − 1, like tower paths (decision 0051):

| Level | Name | Towers | Fishing boats | Trade (Wealth/min) | Other |
| --- | --- | --- | --- | --- | --- |
| 0 | | 0 | 3 | 15 | does not shoot |
| 1 | Watch quay | 2 | 5 | 18 | +300 hp |
| 2 | Merchant quay | 3 | 7 | 22 | +2 damage, +1 range |
| 3 | Fortified quay | 4 | 9 | 27 | +3 damage, faster volleys |
| 4 | Great harbor | 4 (roofed) | 11 | 33 | +4 damage, +1 range, a blast, ×1.6 against ships |

- The Harbor shoots only from its towers. All its towers fire in one volley (7 damage each at first, every 1.5 s, 7 tiles out, ×1.2 against ships), so a Harbor without levels cannot defend itself.
- Each level also adds 10% to the catch of every boat fishing for that Harbor.

## Fishing

- Shoals are a tile flag (`TILE_FISH`) on water tiles. Every map has natural shoals on open water. On the sea lands every start gets exactly the same number on the shared sea within reach (6 on Sapphire Isles, 5 on Sundered Realms).
- A fishing boat (60 Timber, 140 hp) works for its Harbor. It sails to a shoal within 32 tiles of it, fishes there for 25 to 40 s, then moves on to another shoal picked by a deterministic draw. At most two boats share a shoal.
- A boat brings Food only while it fishes: 54 a minute × (1 + 10% per Harbor level + 12% per upgrade level of the boat) × the city's output (unrest slows it, as for every worker).
- The limit is the Harbor's boat count above (3, plus 2 per level). `train.fleetFull` stops more boats, and boats on their way count.
- Right-clicking an own Harbor with idle boats puts them to work. A new boat starts by itself.

## Ships

| Ship | Cost | hp | Attack | Range | Notes |
| --- | --- | --- | --- | --- | --- |
| Transport | 120 Timber, 20 Wealth | 420 | none | | carries 10 population; takes no population itself |
| War galley (`archer_ship`) | 110 Timber, 30 Wealth | 300 | 9 every 1.3 s | 6.5 | ×1.4 against ships, ×1.3 against infantry |
| Gunship (`bombard_ship`) | 150 Timber, 60 Metal, 40 Wealth | 380 | 22 every 2.5 s | 8.5 | from the Classical age; ×1.8 against buildings; a 1.2-tile blast at 45% |

- Ships move only on the sea grid (`w.nav.sea`), with A* per ship and no formations. Land units never enter water.
- Every Harbor unit has one upgrade level per age, like soldiers (decision 0050). A fishing boat's level also adds 12% to its catch.
- A sunk ship heels over and goes down. A transport that sinks takes everyone aboard with it.

## Transports

- `board`: units walk to an own transport and go aboard once within 3 tiles. If they cannot get closer, the transport comes to them. Units aboard leave the map (`C_CARRIED`, a `carrier` column), still count against the population, and come back with their hit points and upgrades.
- `unload`: the transport sails to the spot and puts its army ashore within 3 tiles of where it stops.
- In the HUD, right-clicking a transport with soldiers selected boards them, and right-clicking land with a loaded transport selected unloads it there. The selection shows how many are aboard, and an Unload button.

## Sea Trade

- It is learned once per side, at any Harbor, and raises the trade of every Harbor the side has. There are four levels, one per age: +15%, +15%, +20% and +25% trade (+75% in all) and +40, +50, +60 and +80 to the Wealth commerce limit. A Great harbor with full Sea Trade brings 57 Wealth a minute; the raised limit is what lets many Harbors pay off.
- It is refunded when stopped, and when the Harbor that studies it is lost.

## Two sea lands

Both are new `MAP_TYPES` with a `naval` tuning (decision 0068) and are in the Random land pool.

- **Sapphire Isles** (`islands`): every start on its own island, with islets in the open sea between. About 75% of the tiles are water.
- **Sundered Realms** (`channels`): straits split the land between the starts, into two parts for a duel and four for four sides, and each start has a bay reaching to its door. About 17% of the tiles are water, so there is more land per side than anywhere else.

The validator adds three checks for sea lands:
- `start.joined`: no start can walk to another.
- `start.coast`: a Harbor fits from the first minute (`harborFits`). That means a footprint of the start's own land, clear of the city centre, with its centre within `coastMaxTiles` (14) of the start and the shared sea at its edge. The schema keeps `coastMaxTiles` at the city's territory radius less 2, so the footprint is always inside the territory.
- `start.fish`: the same shoal count at every start.

`map-stats`: 80 seeds for each land and side count (480 maps) all pass, most on the first attempt.

The first island tuning had the shore up to 20 tiles out. The territory reaches 16, so more than half of the island starts could not place a Harbor. A test now places a Harbor at every start of both lands for several seeds and side counts.

## The AI

- On a land apart from every enemy, the Harbor comes in the opening, after the Market. Elsewhere, a city by the sea builds one when it can.
- It keeps its boats at work and trains up to two transports once it is at war overseas.
- An overseas wave ferries its soldiers over, unloads them at the target and sends the warships along. Warships are trained only overseas or when enemy ships have been seen.
- It raises Harbor Works with the tower upgrades, and Sea Trade with spare resources.
- Against a passive side on Sapphire Isles, Normal crosses the sea and takes the capital between minutes 13 and 17 (four seeds tested).

## Bugs found on the way

Both bugs are older than the sea, but small islands made them common:
- Trained units appeared on the nearest free tile, which could be inside a pocket closed in by buildings, and never got out. They now appear on the building's open side: the largest region its edge touches. For ships, this also means never on a pond next to the Harbor.
- The AI sent builders who could not reach a site, and that site was demolished unbuilt after a minute. It now picks builders on the site's own ground, and the ferry boards only soldiers on open ground.

Both have regression tests.

A ship in deep water could not be clicked (owner's report on 2026-12-09); only a box selection found it. Clicks were projected onto the terrain height, which under water is the sea bed. With the camera's tilt, the point landed well behind a ship riding at the surface, beyond the pick radius, and move orders on water landed off the clicked spot in the same way. `pickGround` and `toScreen` now use the surface the eye sees: the ground, or the water above the sea bed. Ships, about two tiles long, are also picked from 1.6 times the usual radius, own and enemy alike (`pickReach`; tests in `selection.test.ts`). Checked in the browser: before the fix, clicks on a galley in open water selected nothing; after it, every click on the hull selects it.

## Showcase

`?scenario=harbor` (best with `&map=sapphire_isles`) gives every side a finished Harbor: side 0 at level 4 and each next side one level lower, with its boats at work, two galleys, a gunship and a transport with three soldiers aboard. It is used by the e2e test and for the release images.

## Looks

- The ships (fishing boat, transport, galley, gunship) and the Harbor at each level are built in code from Kenney kit parts and our own hulls (`tools/src/asset-recipes.ts`). Sails and banners take the team colour.
- Ships ride at the water line, bob and pitch. A fishing boat at its shoal turns slowly.
- Galleys loose two arrows from the deck, and gunships fire a broadside with smoke. Harbor towers each loose an arrow.
- Piers run from the Harbor's edge to the water (`pierFor`, tested). Shoals show circling fish, rings and leaping fish.
- `models.bin` is 6.07 MB with nine new models. Existing models are unchanged.

## Compatibility

`SNAPSHOT_VERSION` is 12 and the content fingerprint changed, so older saves and replays are refused. The determinism fixture was regenerated, and its final hash is unchanged.
