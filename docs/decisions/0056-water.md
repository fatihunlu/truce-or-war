# 0056: Water

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 2 of the terrain look plan (`docs/design/terrain-look-plan.md`). Lakes were one flat blue with a denim-like noise, no sense of depth and no reflection. Their shores stepped along the tile grid, because the terrain has one height point per tile and the water line was wherever the ground mesh crossed the water plane. The art direction stays low-poly with flat-shaded facets (decision 0055). Render only: the simulation, saves and replays are not affected.

## Decision

- **The water line follows a smooth shore field, not the mesh.** The lake tiles are drawn into a texture at four texels per tile and blurred over about half a tile. Its contour at 0.53 (`SHORE`) rounds off the tile steps; the shaders read it through a little noise so the line wanders. On a straight shore it lies just inside the lake tiles, so dry tiles stay dry. The ground reads the same field for its sand beach and the darker wet band at the water line, so beach and water always meet.
- **Every lake tile is wet.** The shore corners of the heightfield sit just under the water (0.03 to 0.08 below), and the lake bed deepens smoothly away from the shore: about 0.25 at the first corners in, 1.5 to 2 in the middle. Dry land a tile or more from a lake is unchanged. A shore corner shared with a dry tile is now slightly below the water level, but the water is not drawn there (the shore field says land), so it reads as beach.
- **Exact depth.** The surface is one quad per lake tile and per tile around it (still one quad per tile, so nothing is drawn twice). Each quad is split along the same diagonal as the ground mesh and carries the ground's depth below the water at its corners, so the depth under every pixel is exact. Levelling under a building updates it.
- **Colour by depth:** turquoise in the shallows, blue, then deep blue. Shallow water lets the bed show through; deep water is nearly opaque.
- **Waves:** a tiling slope map built at load (our own noise), scrolled in two crossing directions at different scales. It lights the surface through the material's normal.
- **Full water (Medium and High):** a stylised Fresnel sky reflection (stronger toward the top of the screen and on the far side of waves), sun glints on wave facets in drifting patches, a foam line where water meets the shore and broken foam lines rolling in toward it. **Simple water (Low):** depth colour and one wave layer, no reflection, glints or foam. A new `fullWater` flag in the quality profiles picks it.
- **Animation** runs on the view's animation clock, so it stops while the game is paused.
- **Code:** `packages/render/src/water.ts` holds the shore field, the slope map, the geometry and both materials; `terrain.ts` shapes the shore and the bed and draws the beach. The ground weight textures no longer carry a lake channel. `blur` moved to `noise.ts`.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off), with a lake filling most of the view against dry land: Low 4.5 against 4.4 ms, Medium 5.6 against 5.5 ms, High 5.3 against 5.3 ms. The water costs about 0.1 ms at any level.
- New tests: water line between lake and land tile centres, a stepped shore rounded into a slanted line, every lake tile under water with a bed deepening from the shore, one quad per tile with exact depth (regression for the darker strips kept), depth following levelling, simple and full water by level, a seamless and balanced slope map.
- Known limit: the ground still has one height point per tile, so a very thin lake (one tile wide) shows as a narrow channel at best. A denser terrain mesh is phase 4.
