# 0036: Terrain look

Status: accepted (after the M6 gate, from the owner's playtest on 2026-11-10: "the game looks like 8 pixels", fields on hills look broken). Render only; the simulation and its hash are unchanged.

**Height.** Corner heights come from tile types, blurred, plus noise: gentle rolling plains, bumpy hills, ridged mountains with snow on the peaks. Lake shores sit on the lake tiles' edges, so water never covers walkable land. `Heightfield.sample` follows the mesh triangles, so units stand exactly on the drawn ground.

**Levelling under buildings.** When the renderer first sees a building, it levels the ground under the footprint to its average height and blends it back over 2.5 tiles. Levelled corners are locked, so a later neighbour cannot tilt an earlier one. Scenery under a footprint is hidden; scenery nearby is re-seated. This fixed farms half-buried on slopes.

**Ground colour.** One shader blends grass, forest floor, hills, rock, snow, sand and ore from a per-tile weight texture, read through a noise warp so type edges look natural. Rock follows steep slopes too. Noise comes from one tiling texture read at several scales: computing noise per pixel doubled frame cost in software rendering.

**Borders and fog.** Territory is stored as per-side membership and drawn as a soft line at the bilinear 0.5 contour, instead of square border tiles. Fog is blurred 3x3 on upload and thresholded in the shader, so its edge is round; explored land is dimmed and greyed, and unexplored land stays black.

**Scenery.** Trees and rocks are kit models (`nature:*` recipes): 1-2 trees per forest tile, pines and broadleaf by region, rocks on mountains and hills, gold-tinted rocks on mine sites. They are instanced per 32-tile chunk. Distant chunks draw a simple cone tree in the model's crown colour.

**Mine sites are rock faces.** The owner asked for mining to read as a rock face that workers dig at, not a few small stones (2026-11-10). Behind every mine-site tile, on the side away from the nearest start, the ground rises into an oval crag about 10 by 6 tiles and 3-4 high. Its steep face looks at the site, so the Mine is built at its foot. The face is grey stone with faint bands, lichen on gentler parts and sparse gold veins. Half-sunk big kit rocks sit on it, boulders line its foot, and gold-tinted ore rocks mark the site tile itself. Trees are not drawn on the crag. The tiles keep their gameplay types; only the look changes.

**Adaptive detail.** After 3 s, frames slower than 25 ms for 1.5 s in total shorten the detailed-scenery distance by 30, down to cone trees everywhere. It never rises again in a match. Detailed trees were what slowed software rendering (CI) by about 2x; with this, the smoke tests are back to their earlier times.
