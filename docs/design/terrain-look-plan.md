# Terrain look plan

Owner request, 2026-11-29: make mountains, rocks, forests, ground and water look more distinct and professional. Render only: the simulation, saves and replays are never affected.

**Art direction** (owner's choice, open to change): low-poly with flat-shaded facets. Mountains, rocks and ground move toward the crisp, faceted look of the buildings and units, rather than a soft painted one.

**How each phase is checked.**
- Before and after images from the same seeds and camera positions, on a real GPU.
- Frame time at each quality level.
- The smoke tests in software rendering (CI) and on the real GPU.
- Anything expensive is tied to the graphics quality setting (decision 0055).

## Where we started (2026-11-29)

| Area | Problem |
|---|---|
| Light | One sun and one sky light; no shadows, no ambient occlusion, no tone mapping, no haze. Everything looked pasted onto the ground. |
| Style | Buildings, units and trees are faceted low-poly models; ground and mountains are soft and blurred. Two different looks side by side. |
| Ground | Flat green with large camouflage-like blotches; no small detail; blurry close up. One height point per tile. |
| Mountains | Piles of the same kit rock repeated (grey cones, column stacks); blotchy snow; gold veins on mine crags look like orange smears. |
| Forests | One or two trees per tile, mostly the same pine; a carpet from afar, rows close up; hard edges, no height variation, no motion. |
| Water | Denim-like noise, no depth, no reflection; darker strips where water quads overlapped. |
| Map edge | Black void beyond the map; unexplored land is plain black. |

## Phases

### Phase 1: light and atmosphere ✅ done (2026-11-30, decision 0055)
- [x] Sun shadows: one map fitted to the view each frame, snapped to texels; a slightly lower sun for longer shadows.
- [x] Baked ambient light on the terrain (horizon in eight directions, darker under forest); trees and rocks darken toward the ground.
- [x] Screen-space ambient occlusion (GTAO) on High.
- [x] Neutral tone mapping, colour grade (cool shadows, warm light), soft vignette, distance haze that grows with zoom.
- [x] Graphics quality setting: Auto, Low, Medium, High. Auto picks by device and steps down while frames stay slow.
- [x] Fix: darker strips across lakes (overlapping see-through quads).

### Phase 2: water ✅ done (2026-11-30, decision 0056)
Impact high, cost low to medium.
- [x] Colour by real depth (water surface to lake bed): shallow turquoise near shores, deep blue in the middle.
- [x] Sky reflection by viewing angle (Fresnel).
- [x] Scrolling normal maps for small waves and sun glints, replacing the denim noise.
- [x] Moving foam lines along shores.
- [x] Softer, more natural shorelines (less tile-shaped), wet sand band.
- [x] Low: depth colour and simple waves only; Medium and High: everything (water costs about 0.1 ms at any level).

### Phase 3: mountains and rocks ✅ done (2026-11-30, decision 0057)
Impact high, cost high.
- [x] Mountains built as faceted low-poly masses with their own geometry: tall ridges, steep faces, flat-shaded planes in the game's style.
- [x] Snow only on peaks, by height and slope, with a clean edge.
- [x] Fewer but varied rocks: different scale, rotation and tint, no visible repeats; boulders and scree at the feet.
- [x] Mine crags: real ore veins or crystal models instead of painted streaks. Crags are now drawn as crags, not as mountains under a crag.
- [x] Hills: rock outcrops. Faceted rises moved to phase 4: with one height point per tile the facets showed as dark square blocks.

### Phase 4: ground ✅ done (2026-11-30, decision 0058)
Impact medium to high, cost medium.
- [x] Denser terrain mesh (2×2 or 4×4 points per tile) for smoother slopes and better normals. Two points per tile edge, smoothed; Low draws one per tile corner.
- [x] Hills as gentle faceted rises (moved from phase 3; needs the denser mesh).
- [x] Layered ground: grass, dry grass, earth, gravel and rock, with sharper and more natural blends by height and slope; no camouflage blotches.
- [x] Rock on steep slopes without stretching (triplanar).
- [x] Small detail that looks like relief (detail normal).
- [x] Paths and trodden earth around and between buildings.
- [x] Near the camera: grass tufts, flowers and pebbles (instanced, fading with distance; Medium and High).

### Phase 5: forests ✅ done (2026-11-30, decision 0059)
Impact medium, cost medium.
- [x] Density that varies: thick in the middle, thinning at the edges, small clearings.
- [x] Bushes and young trees along forest edges; logs and stumps.
- [x] Species mixed in clusters; varied canopy height.
- [x] Gentle wind sway in the shader (almost free per frame; on High it adds about 0.9 s to loading, for building its shaders).
- [x] Far view: one merged canopy shape per patch instead of thousands of cones (faster and better looking).

### Phase 6: map edge and unexplored land ✅ done (2026-11-30, decision 0060)
Impact medium, cost low to medium.
- [x] Land that continues past the map edge (a band of hills, distant mountains, or sea) fading into haze, instead of a black void. Owner's choice: hills and mountains. The edge's own land carries on for a few tiles (a lake on the edge runs on with its water), then hills and faceted ranges fade into the haze.
- [x] Unexplored land as stylised clouds or parchment instead of black. Owner's choice: clouds. A drifting cloud layer, with nothing of the land under it showing; past the edge it thins into scattered clouds, with peaks above them. Nothing under the clouds is drawn, so the start of a match is faster.
- [x] Sky colour that matches the haze.

## Ambient life

Owner, 2026-11-30: only ambient life goes ahead. No night, no light moods, no weather and no tilt-shift. Weather would never have changed play either. It is all cosmetic: no rule, save or replay changes.

**What the code has to build on.**
- The animation clock already stops while the game is paused (water, flags and work poses use it). Tree sway already runs in the shader.
- Combat effects already have a small particle system (`combat.ts`), driven by the CPU.
- Snapshots tell whether a citizen works inside a building (`WORK_INSIDE`), so a chimney can burn steadily where someone works.
- The camera's pitch never changes, and its distance runs from 18 to 230 tiles. At that range, a single leaf or bird is small: ambient life must stay sparse and readable, never busy.

### Phase 7: ambient life ✅ done (2026-11-30, decision 0061)
Impact medium, cost low to medium. Nothing is drawn on unexplored land or under the clouds. All motion runs in the shader, so it costs almost nothing per frame.
- [x] Chimney smoke: thin wisps drifting with one wind, only from finished buildings in sight. The models had no chimneys, so ten building looks got one from the town kit, with its mouth written into the model manifest. A house fire burns low now and then; city centres, and buildings where someone works inside, burn steadily. Low as well, since it is cheap.
- [x] Birds: small flocks of flapping low-poly birds that wheel over woods, and now and then a flock passing across the map, under the cloud layer. Gulls over large lakes. Pale, because dark birds were lost against the woods. No shadows: from that height they land tiles away and read as stray specks. Hidden when zoomed far out. Medium and High.
- [x] Fish rings: rings that widen and fade at random spots on deep water, drawn by the water shader itself (no extra meshes). Medium and High.
- [x] Falling leaves: a few yellow and rust leaves fluttering down from leafy trees near the camera, at close zoom only (High). They read as small flecks of colour at that zoom, so they stay.
