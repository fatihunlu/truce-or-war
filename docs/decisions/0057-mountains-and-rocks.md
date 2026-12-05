# 0057: Mountains and rocks

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 3 of the terrain look plan (`docs/design/terrain-look-plan.md`). Mountains were the soft ground mesh painted dark grey with blotchy snow, covered in piles of the same three kit rocks. The crags behind mine sites looked the same, with gold veins painted on as orange smears. Most "mountains" on a map are in fact crags: the map generator makes each crag's core mountain tiles so the simulation blocks it, and the renderer then raised those tiles as a mountain and again as a crag, so crags stood twice as tall as meant. The art direction is low-poly with flat-shaded facets (decision 0055). Render only: the simulation, saves and replays are not affected.

## Decision

- **Rock masses.** Mountains and crags get their own meshes over the ground (`packages/render/src/rocks.ts`): a grid of two cells per tile, corners jittered so the triangles are irregular, both diagonals mixed, one flat-shaded colour per face. The rim sinks just under the ground so the rock grows out of the land; inside it stands above the ground mesh. Corners come from global grid indices, so meshes built per 32-tile chunk meet without cracks. When levelling under a building moves the ground near a mass, that chunk's mass is rebuilt so its foot stays in the ground.
- **Mountains.** The mountain tiles' outline is rounded off (a blurred mask with a lower bar inside mountain tiles than outside) and roughened with noise; a mountain tile with at most one mountain neighbour always keeps its cells, so small peaks never vanish. The rock rises fast from the rim, then breaks into ridges and peaks (ridged noise on the existing mountain heights). Faces are darker low and lighter high, with bands of strata and grass on low ledges.
- **Snow** lies only on faces above the snow line (height 5.2, wavering with noise) that are flatter than a set slope. Decided per face, so its edge is a crisp polygon line.
- **Crags** are drawn as crags, not mountains: the renderer treats a crag's core tiles as open land for the mountain heights and the mountain mesh, and draws the crag's own mass on top (the land plus the crag's rock at full detail). Grey-brown stone in bands, a few dark faces, lichen on flat tops. Ore shows as thin seams of gold faces low on the face toward the mine site.
- **Ore crystals** replace the painted veins and the tinted kit rocks: clusters of pointed hexagonal crystals, built in code in two golden tones and lit with a soft shine, break out of each crag's face, and two more stand on the mine site itself. The site's crystals disappear under the Mine when it is built, as the ore rocks did.
- **Boulders** replace the kit rocks: eight shapes built in code (jittered, flat-bottomed polyhedra with some moss on top faces), each instance stretched, leaned and tinted on its own, so no two look alike. They are placed half buried along the foot of mountains, as small scree on the land just below them, in outcrops on about one hill tile in twenty, and along each crag's foot. Mountains themselves carry no loose rocks. The kit rock models stay in the asset build for now but are no longer drawn; they can be dropped at the next asset rebuild.
- **Hills** get rock outcrops. Faceted shading on the hills themselves was tried and dropped for now: with one height point per tile, the facets showed as dark square blocks at the foot of slopes. It moves to phase 4, with the denser ground mesh.
- The ground shader no longer paints snow or veins; those are on the rock masses. Territory tint and fog of war apply to the rock masses as to the ground.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off), with a mountain range filling the view / the whole map in view: Low 5.1 / 5.2 ms, Medium 7.7 / 6.8 ms, High 8.1 / 6.9 ms. Without the rock masses the same views take Low 5.0 / 5.0, Medium 7.2 / 5.8, High 8.1 / 6.1 ms, so the masses cost up to about 1 ms, most of it on Medium and High where they cast shadows.
- New tests: the mass rim under the ground and inside above it, two flat-shaded triangles per cell, no cracks between chunks, distance from the rim, mountain cells covering every mountain tile (a lone one too) but never a lake, with rounded corners; snow only on high flat faces; crag cores drawn as crags and covering what the simulation blocks; crystals on each crag and site; boulders never inside a range, on a lake or on a mine site; boulder and crystal shapes; no kit rocks requested; rock rebuilt after levelling.
