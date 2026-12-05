# 0060: Map edge and unexplored land

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 6 of the terrain look plan (`docs/design/terrain-look-plan.md`). Past the map edge there was a black void, and unexplored land was plain black. Tall rock on unexplored land still showed its outline against the black. The sky colour was nearly black too, so it did not match the light haze from phase 1. The owner chose clouds for unexplored land and hills and mountains past the edge (2026-11-30). Render only: the simulation, saves and replays are not affected.

## Decision

- **Land past the edge** (`packages/render/src/apron.ts`) is a ring of ground around the map, 512 tiles wide, so the camera never sees past it at any zoom or window shape. Its cells grow away from the edge: half a tile at the edge, 128 tiles at the rim. Where the cell size doubles, the coarser cell's inner edge takes the finer ring's middle vertex, so no cracks open. A strip half a tile wide tucks under the map's own ground, so a sliver between the two meshes never shows the sky. About 24 000 vertices and 46 000 triangles on a 256-tile map.
- **Its shape.** The land starts at the map's own height at the nearest edge point. Over 7 to 16 tiles, a length that changes along the edge, it hands over to land made from noise. That land has the map's own rolling plains, gentle hills from about 3 tiles out, and ranges of mountains from about 16 tiles out, broken by wide gaps, up to about 20 tiles high. A lake on the edge runs on past it until the land rises out of it with a natural shore. The lake water runs on too, with the same material and the shore read from the depth. A mountain on the edge runs on as a short ridge. The map's own shapes end within 14 tiles of the edge (`CONTINUE_REACH`).
- **Its look.** The map's ground shader draws it. The map's own data, read at the edge, fades out over the first few tiles past it: forest, hills, mine sites, paths, ambient light and fog. Territory stops at the edge. Shores come from height, woods are broad soft areas on gentle low slopes, snow lies on high flat faces, and facets grow sharper with distance (low-poly ranges). The land greys a little from the edge out, so the playable edge reads. It takes shadows but casts none.
- **Haze and sky.** The sky colour is now the haze colour (`SKY_COLOR`, 0xa9bcc4). Land past the edge fades all the way into the haze between 10 and 150 tiles out, so the world ends in the sky's own colour.
- **Clouds over unexplored land** (`packages/render/src/clouds.ts`). One flat layer of stylised cloud floats over the map at height 11, above every mountain, tree and flag. For each pixel, the layer looks up the fog of war where the camera's ray through it meets open ground. This puts the clouds over unexplored land as the camera sees it, not shifted by the height of the layer. The edge billows with the clouds' own density and thins out softly over the explored ground beside it. The colours are soft, low-contrast greys close to the sky's own colour, a little lighter toward the sun and darker in the hollows, so the cover reads as a faded mist, not as bright white cloud. This follows the owner's review on 2026-11-30: the first version was white. The cover is opaque over unexplored land, because a see-through cover would show the map under it. They drift slowly on the view's animation clock, so they stop while the game is paused.
- **Nothing shows through.** Every terrain material paints unexplored ground with the same cloud colour, read from the same point on the layer (an emissive term, with the lit colour at zero). Where something tall pokes out from under the layer's edge, it is painted as cloud, so nothing of unexplored land shows, not even a silhouette. The layer writes depth where it is drawn, so ambient occlusion sees a flat sheet there, not the woods under it.
- **Past the edge,** over an unexplored edge, the deck stays whole for 16 tiles over the land that still carries on the map's shapes. Then it thins out over the next 60 or so tiles into scattered clouds over the land beyond. The tallest peaks there rise above them. The same scattered clouds lie over the land beyond an explored edge.
- **Less drawing under the clouds.** Woods, rocks, crystals, mountains, crags and far canopies are not drawn in a 32-tile chunk with no explored tile within 2 tiles (`seenChunks`). The clouds hide them anyway.
- Explored land that is not in sight keeps its dimmed, greyed look.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off, seed 1). The views are the start under the clouds, the same zoomed out, a map corner zoomed out, and the whole map. Before → after at each level:
  - Low: 22.8 → 16.1, 10.4 → 7.7, 9.3 → 7.9, 11.9 → 10.5 ms.
  - Medium: 34.3 → 20.0, 13.5 → 9.5, 10.9 → 8.4, 13.9 → 13.3 ms.
  - High: 38.2 → 20.7, 13.9 → 11.6, 12.9 → 10.2, 15.5 → 17.3 ms.

  "Before" is the same build with the land past the edge, the clouds and the cloud colour turned off. The start of a match is much faster because nothing under the clouds is drawn. The other views are within the noise of this machine, whose numbers are higher today than in phase 5.
- Loading: building the land past the edge takes about 0.14 s (measured in Node on this machine, against about 0.5 s for the rest of the terrain).
- New tests: distance past the edge; the edge carried on smoothly; land beyond kept above the water, with high ranges far out; a lake on the edge running on and its water; a mountain on the edge running on only within the continuing band; a mesh without cracks that faces up, matches the map height on the edge and tucks under it inside; reaching 512 tiles on every side; re-reading heights after levelling near the edge; clouds above the tallest rock and past the edge, with no shadow; chunks marked as seen with a margin; no woods or rock drawn under the clouds until explored; the land past the edge built into the terrain.
