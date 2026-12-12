# 0068: Map types, sized by the number of sides

Status: accepted (owner's request on 2026-12-06: "four classic maps, scaled to the number of players, some with plenty of forest and some with little, some with plenty of water (naval war may come later) and some with little, some rich in metal and some poor; with names, chosen on the match setup").

The brief lists "additional map types" as out of scope for Stage 1 (section 9). The owner has asked for them now, so they come in here, as the extra nations and formations did before.

## Four lands

`MAP_TYPES` in `packages/content/src/map.ts` lists the lands. Each one changes some `MAP_GEN` values (`tuning`); everything else, including the fairness checks, stays the same.

| Land | Character | Forest | Water | Metal at home |
| --- | --- | --- | --- | --- |
| **Heartland** (default) | Rolling fields, scattered woods, a few lakes. This is the standard map from before. | usual (about 18%) | usual (about 7%) | 3 mine sites |
| **Wildwood** | Deep forest from edge to edge. Homes are clearings in it. | plenty (about 44%) | little (about 3%) | 2 mine sites |
| **Silver Sea** | A wide sea in the middle and lakes around it. The shore is the way around. | less (about 13%) | plenty (about 21%) | 3 mine sites |
| **Iron Ridges** | Mountain chains winding between valleys, crossed at passes. | little (about 7%) | almost none | 4 mine sites, about twice the mine sites on the map |

The figures are shares of all tiles from `map-stats` over 100 seeds. Every start on a map still gets the same number of mine sites, and forest and open ground within the fairness ratio. Every map type, for every side count, generated a valid map on the first attempt for 100 seeds.

Two new generation options:
- `sea`: elevation sinks in a smooth bowl around the map centre, so the sea's shore, bays and islands still follow the noise. Start areas lie outside the bowl.
- `ridged`: elevation folds around its middle value, so high ground runs in long winding chains. This walls in some valleys. On a ridged map, every valley of at least 120 walkable tiles that the first start cannot reach gets a pass: the shortest way through the rock to reachable land becomes a 3-wide strip of hills. A pass never cuts a mine site's crag (decision 0046), because the renderer draws the crag from the same rule. After this, about 99% of the walkable land is reachable on foot.

`mapTraits()` compares a land's forest, water and metal with Heartland's (less, the same, more), read from the tuning. The menu shows these comparisons, so the menu cannot drift from the data.

## Choosing the land

The skirmish screen has a Map card that shows the chosen land drawn large, its description, its forest, water and metal, and its size for the chosen format. Change (or a click on the picture) opens a window that lists every land as a card, with its three gauges, beside the focused land in full. The window grows with the list, so more lands need no new layout. Arrow keys move between cards; Enter, a double-click or the gold button chooses; Escape or Cancel leaves the choice as it was.

The first card, and the default, is **Random land**. The app settles it when the match starts, from the high bits of a mix of the match seed (the low bits would tie the land to the random nation, which uses `seed % nations`), and writes the land into the match URL like any other. So the sim, saves and replays only ever see a real land, and a reload plays the same one. The game menu shows which land it was. Without `?map=`, a match is on Heartland as before.

## Sized by the number of sides

A map now has exactly one start per side. The size follows the side count (`MAP_SIZE_BY_PLAYERS`): 192 tiles for two sides, 224 for three and 256 for four. That gives each side about the same land, 16,000 to 18,000 tiles. Before this change a duel was played on two neighbouring quadrants of the four-side map. Starts come from `START_LAYOUTS`: across the diagonal for two sides, a triangle for three, the quadrants for four (2 v 2 teammates stay neighbours). Each start is jittered as before. Maps stay at 256 tiles or less, where fixed-point math is exact.

Heartland for four sides is the old `MAP_GEN`, with the same starts. The golden map (seed 2026) is unchanged.

## Generator fixes found on the way

- A mine site's small hill could reach into the start clearing, because flooring a point on the mine ring can bring it a little closer to the start. The hill now stops at the clearing. Such attempts used to fail validation and were regenerated. Now they pass, so a few seeds give a different map.
- On a hilly home area, groves were only planted on open ground, which could leave a start without enough forest. Groves now go on bare hills too (away from mine sites) when open ground is not enough.
- The schema now rejects a forest range wider than the fairness ratio (`forestMax / forestMin` above 1.3), which could never pass validation.

## Units no longer give up on a long way round

Stuck detection measured how close a unit was to its destination in a straight line. If that distance did not shrink for 6 seconds, the unit stopped. A route around a lake, a sea or a ridge often leads away from the destination for longer than that, so whole armies stopped halfway. This was rare on the old map and common on the new ones. Progress is now measured along the route:
- On an A* path: the distance to the current waypoint. Reaching a waypoint counts as progress.
- On a flow field: the field's cost to the goal (kept next to its directions, derived and not hashed), plus the distance to the next tile.

A unit that really is blocked still re-plans and then gives up as before. Regression test: `walks a long way round` in `nav.test.ts`.

## What changes for saves and replays

`MatchSetup.map` names the land, and a missing id means Heartland. The URL carries it as `?map=`, the start message passes it to the Worker, and saves and replays keep it with the setup. The content fingerprint now includes the map types, sizes and layouts. Together with the movement change, this means older saves and replays are refused. The determinism fixture was regenerated. The golden hash and the golden map are unchanged.

## Later

For naval play, Silver Sea's water would need to become a sea that ships can sail. That would mean a coast tile type, docks and transport (Stage 3 in the brief). Map previews from the real generator and more lands can follow.
