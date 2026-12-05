# 0059: Forests

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 5 of the terrain look plan (`docs/design/terrain-look-plan.md`). Woods had one or two trees per tile, mostly the same pine, in visible rows; their edges were hard, every tree was the same height, nothing moved, and from afar thousands of cones made a flat carpet. Forest tiles never change during a match (only the map generator writes them), so the render can treat woods as fixed. Render only: the simulation, saves and replays are not affected.

## Decision

- **Density by depth** (`packages/render/src/forest.ts`). Each forest tile knows how deep it lies in its wood (1 at the edge). One tree at the edge (sometimes two), one or two next in, two or three deeper. Small clearings open deep inside a wood where a noise field is high (about one deep tile in ten), with at most one tree.
- **Placement without rows.** Trees stand anywhere in their tile but keep about 0.4 tiles from the trees already placed in it, so no rows or lanes show.
- **Species in clusters.** The share of pines follows broad regions and, inside them, clusters a few tiles wide. Neighbouring trees agree on species most of the time.
- **Crown height** rises toward the middle of a wood and rolls a little with noise.
- **Edges and floor.** Young trees and bushes (three shapes built in code) along the edge, and bushes on open land just outside it; fallen logs and stumps on the floor, more in clearings. Logs, stumps and bushes are our own geometry.
- **Wind.** Trees and bushes sway in the vertex shader, more toward their tops, each to its own beat and with slow gusts. It runs on the view's animation clock, so it stops while the game is paused.
- **The far canopy.** Seen from afar (beyond the detailed-scenery distance, or when Low cuts detail on slow frames), each wood is one faceted canopy mesh per chunk instead of its trees: three cells per tile, a rounded outline (as for mountains), rising from the edge and taller inside, lumpy like crowns, darker over pine stands. It replaces the cheap far cones. A chunk's canopy is built the first time it is seen from afar, one chunk per frame; until then its trees stay. A building levelled in a wood leaves the canopy open over it.
- **Software rasterisers** (SwiftShader, llvmpipe) draw every wood as its canopy at any distance: a fraction of the triangles. The CI graphics test went from about 90 s to 36 s locally.
- The shore field is now computed once and shared by the heightfield and the shaders.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off), mountain range with a large wood / whole map / a close city view: Low 5.1 / 5.5 / 5.4 ms, Medium 8.3 / 6.6 / 7.2 ms, High 9.5 / 7.1 / 7.2 ms (phase 4: Low 5.0 / 5.3 / 4.9, Medium 7.6 / 6.5 / 6.4, High 8.4 / 7.0 / 5.9 ms). There are about 40% more trees than before (about 30 000 on seed 1), which cost up to about 1 ms on Medium and High, mostly in the shadow pass.
- Loading: Medium is ready about 0.1 s later than in phase 4. High is ready about 0.9 s later: building the swaying trees' shaders for the shadow and ambient-occlusion passes on the first frame. Without the sway, High loads as fast as Medium; compiling those shaders in the background before the first frame is a possible later improvement.
- New tests: depth from the edge, thicker inside and thinner at the edge, clearings few and nearly empty, trees kept apart in a tile, species clustered, crowns taller inside, bushes and young trees on the edge, logs and stumps on the floor, closed shapes facing outward, a rounded canopy that keeps lone tiles, canopies built lazily a chunk at a time, the canopy left open over a building.
