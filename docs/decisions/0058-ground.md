# 0058: Ground

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 4 of the terrain look plan (`docs/design/terrain-look-plan.md`). The ground had one height point per tile, so slopes folded along the tile grid and shading was coarse. Its colour came from large noise patches blended softly, which read as camouflage; rock on steep slopes was a stretched top-down pattern; there was no small detail, no sign of people around buildings and nothing growing near the camera. Faceted hills were moved here from phase 3 because they needed a finer mesh. Render only: the simulation, saves and replays are not affected.

## Decision

- **A finer heightfield.** Heights are still shaped at tile corners by the same rules, then smoothed onto a grid of two points per tile edge with a cubic B-spline (smooth, no overshoot). Crag rock is added at full detail on the fine grid, and wherever the lake shore field reaches (with a margin for the shaders' wavering line) the ground is kept under the water. Levelling under buildings works on the fine grid, so pads stay exactly flat. `sample()` reads the same triangles the mesh draws. The water surface, the rock masses' rims and all scenery follow the fine grid. Baked ambient light and the cavity shading still use the tile-corner heights.
- **Low draws a quarter of the triangles.** On Low the ground meshes switch to an index buffer over whole tiles (every second point). All chunks switch together, so no cracks open between them. Units and buildings still sit on the fine heights; the difference is a few hundredths of a tile.
- **Layered ground.** Base grass with a soft, edgeless tonal drift; lush grass by woods and in hollows; dry grass on hills and crests; earth, gravel and rock on slopes by steepness. Each layer has a reason to be where it is, and noise only breaks up its edge. A first try with noise-driven patches and crisp edges read as camouflage again, so it was dropped. Tile-sized inputs only nudge the noise, so no tile shapes show at the crisp edges.
- **Rock without stretching:** the rock pattern is read from three sides (triplanar), weighted by the slope's facing.
- **Relief:** a fine bump from the noise texture shades the ground with some grain on Medium and High. Hills shade partly with their flat face normals, which gives them gentle facets now that the faces are half a tile wide. The slope for the layers comes from the mesh's own normal, so the bump never moves them.
- **Trodden earth and paths** (`packages/render/src/trodden.ts`): when a building appears, a soft, rounded apron of worn ground is stamped around its footprint and a path with a gentle bend joins it to the nearest earlier building within 14 tiles. A path that would cross water or rock is left out. The field has four texels per tile and is read through a little noise.
- **Ground cover near the camera** (`packages/render/src/groundcover.ts`), Medium and High: small clumps of grass tufts, small patches of flowers in one of three colours, and pebbles, all sparse. Every open or hill tile has a fixed, seeded set; only tiles within 20 tiles of the point the camera looks at are drawn, shrinking away toward the edge of that circle, and only while the camera is low. Nothing grows on paths, under buildings, at the water's edge, on rock, in woods or on mine sites. Cover takes the sun's shadow but casts none.
- **Kept quiet (owner feedback, 2026-11-30).** The first version speckled every tile with dark tufts and sat buildings on brown squares, which looked busy. Now tufts gather in small clumps on about one tile in ten, in tones close to the grass; flowers and pebbles are rarer still (halved again at the owner's request); the relief bump is half as strong; aprons reach only about half a tile past a footprint and paths are narrow and faint, so worn grass shows rather than bare dirt.
- **Software rasterisers** (SwiftShader, llvmpipe) never draw the fine ground, the relief or the cover, at any level: they cannot afford them.
- A `groundDetail` flag in the quality profiles turns relief, cover and the fine mesh on for Medium and High.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off), mountain range / whole map / a close city view: Low 5.0 / 5.3 / 4.9 ms, Medium 7.6 / 6.5 / 6.4 ms, High 8.4 / 7.0 / 5.9 ms. Against phase 3 (Low 5.1 / 5.2, Medium 7.7 / 6.8, High 8.1 / 6.9 ms for the first two views) that is within about 0.4 ms. A match is ready about 0.15 s later (the finer heightfield).
- Software rendering (the CI smoke tests): the default-backend render test takes as long as before the finer mesh (about 28 s locally).
- New tests: sampling on the fine grid, smooth slopes across tile edges, ground under the water wherever the water shows, one water quad per ground cell, trodden aprons and paths (none across water or too far), ground cover placement, exclusions, visibility near the camera only, fading toward the edge, off on Low.
