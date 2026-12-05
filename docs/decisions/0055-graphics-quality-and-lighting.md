# 0055: Graphics quality and lighting

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

The owner asked for terrain, mountains, forests and water that look more professional, starting with light and atmosphere (phase 1 of the terrain plan), and for a graphics quality setting. The scene had one sun and one sky light, no shadows, no ambient occlusion, no tone mapping and no haze, so everything looked pasted onto the ground. The lake surface was also drawn as overlapping see-through quads per 32-tile chunk, which showed as darker strips across lakes. The art direction stays low-poly with flat-shaded facets (owner's choice).

## Decision

- **A graphics setting:** Auto, Low, Medium, High. It is stored with the other settings, shows in the settings card and the in-game menu, and the stats overlay shows the level in use. `?quality=low|medium|high` overrides it for a run.

  | | Low | Medium | High |
  |---|---|---|---|
  | Sun shadows | none | 2048 map, light blur | 4096 map, softer edges |
  | Post-processing (grade, vignette, MSAA) | none | yes | yes |
  | Screen-space ambient occlusion | none | none | GTAO at half resolution |
  | Pixel ratio cap | 1 | 1.5 | 2 |
  | Detailed scenery distance | 120 | 150 | 190 |

- **Auto** starts at High on WebGPU and Medium on WebGL2. It starts at Low on a software rasteriser (SwiftShader, llvmpipe, Microsoft Basic Render Driver), which is what CI uses. While the average frame stays slower than 25 ms for two seconds, it steps down one level, and it judges each new level on its own frames. Thinning distant trees on slow frames (decision 0036) now happens only at Low, so a level the player picks is kept as picked.
- **Every level** gets neutral tone mapping, which keeps the stylised colours' hues, and a distance haze that grows as the camera zooms out. Both cost almost nothing.
- **The sun's shadow** is one map fitted each frame to the ground the camera sees, up to the height of mountains and trees. The camera's angle is fixed, so this is enough: a few tiles at the closest zoom, the whole view at the farthest. The box moves in whole texels and grows in 6-tile steps, so shadows do not crawl while the view pans. The sun sits a little lower than before, so shadows are longer. Selection rings, hover marks, rally dots, ghosts, water, health bars and effects never cast shadows.
- **Baked ambient light.** At load, each terrain corner gets its ambient light from the horizon it sees in eight directions, darker under forest canopy. Valleys, the feet of slopes and forest floors are darker at every level. Trees and rocks darken toward the ground they stand in.
- **Water fix.** The surface is one quad per covered tile (lake tiles and their shore ring), so no part of it is drawn twice.
- **Imports.** GTAO comes from `three/addons/tsl/display/GTAONode.js`. That module itself imports only `three/webgpu` and `three/tsl`, so the bundle still holds one copy of Three.js.

## Effect

- On the owner's GPU (WebGPU, 1280×800): about 7 ms a frame at Low and 7-11 ms at High, against about 7 ms before.
- Software rendering in CI starts at Low, so the smoke tests keep their speed. A new smoke test switches levels and checks that each one draws without errors. On the real-GPU project it covers High too.
- No change to rules, saves or replays.
