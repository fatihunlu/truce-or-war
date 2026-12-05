# 0051: Tower upgrade paths

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

The owner asked that towers can be upgraded once per age, along one of two lines, archery or bombard, and only one of them; that a tower's look tells which; and that the design leaves room for other kinds of tower later. The owner chose that each tower picks its own path.

## Decision

- **Paths are data** (`BUILDING_UPGRADES` in `packages/content/src/upgrades.ts`), keyed by building kind: each path has levels that add damage, range, attack interval, hit points, a blast (radius and share of the damage) and target bonuses. A new kind of tower, or a path for another building that attacks, is a new entry; the simulation, the panel and the look read the list.
- **One path per building, chosen with its first level** (`upgradeBuilding`, `cancelBuildingUpgrade`; building columns `upPath`, `upTier`, `upTimer`). Level n needs age n - 1, takes time on the building and is refunded if cancelled; cancelling before the first level frees the path again. The work dies with the building.
- **Archery:** more damage, range and faster shots; from the second level the tower looses two arrows a volley. **Bombard:** slower but heavier shots that burst: enemy units within the blast radius of the target take a share of the damage (`splash`, in ascending slot order), and the gun breaks buildings, which a plain tower cannot.
- **Look:** archers get a wooden gallery and a pennant; a bombard gets a gun on a mount that turns to its target, fires with smoke and a shell that arcs and bursts. Gold bands on the tower count its levels. The snapshot carries the path and level (`withUpgrade`). (Owner's review, 2026-12-01: the tower now has a model per path and level and the gun is a field gun on a carriage; see decision 0062.)
- **Panel:** an Upgrades column on the tower shows both paths before the first choice, then its own with level pips, the attack now and the next level's gains in a tooltip.
- **The AI** upgrades its towers when it has resources to spare; a new tower's path alternates by slot, so its defences mix.
