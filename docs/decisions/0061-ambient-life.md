# 0061: Ambient life

Date: 2026-11-30. Status: proposed, waiting for the owner.

## Context

Phase 7 of the terrain look plan (`docs/design/terrain-look-plan.md`). Earlier this was a list of later ideas. The owner chose only ambient life (2026-11-30): no night, no light moods, no weather and no tilt-shift. Render only: the simulation, saves and replays are not affected. The camera sits 18 to 230 tiles away at a fixed pitch, so anything small must stay sparse and readable.

## Decision

- **Chimneys.** Ten building looks get a chimney from the Fantasy Town Kit (CC0, already in `ASSETS.md`). They are the Woodcutter's Camp, University, Library, Barracks, Culture Center, the Guardhouse in each age, and a flue up the City Center's tower (since decision 0062, the hall of each age's City Center). A recipe marks the chimney's top part (`smoke: true`). The asset build writes the middle of its top into the model manifest as a smoke point. About 1 200 more triangles in all (30 927 to 32 091).
- **Chimney smoke** (`packages/render/src/smoke.ts`). Each chimney on a finished building in sight sends up ten small low-poly puffs at a time. They rise about 2.4 tiles, swell, drift about 1.7 tiles with one wind and shrink away over 6.5 seconds. The puffs are sooty grey out of the chimney and paler higher up, and partly self-lit so their facets stay soft. Each puff gets its own size and turn. No smoke rises from building sites, fallen city centres or buildings remembered under fog. A house fire burns low now and then (no smoke for a while). City centres, and buildings with someone working inside, burn steadily and a little thicker. All the motion is in the shader. The CPU lists the chimneys each frame, as it already walks the buildings. Smoke is on at every quality level.
- **Birds** (`birds.ts`). Each 40-tile square can have one flock over the deepest point of its woods (at least 3 tiles deep) and one over its lakes (at least 2). Each flock has a seeded chance to be left out, and flocks of a kind keep 24 tiles apart (since the owner's review, 32 tiles, and each flock only visits now and then; decision 0062). Woods flocks have 5 to 9 birds; lakes have 2 to 4 gulls. A few flocks also pass high across the map on arcs so wide they look straight. Each bird flies its own loose circle round the flock's centre, flaps, and now and then glides, banking into the turn. The motion is in the shader; the CPU sets the flocks up once. Flocks fly clear of the ground under them and below the cloud layer, so the clouds hide them over unexplored land. The birds are pale, because dark birds were lost against the woods. They cast no shadow: from that height it would land tiles away and read as a stray speck. They hide while zoomed far out. Medium and High only.
- **Fish rings** (`water.ts`). Deep water is split into 6-tile cells. About 45% of the cells have a fish that now and then sends out two rings that widen and fade, every 7 to 16 seconds. Each ring stays inside its own cell, so the shader only looks at the pixel's own cell. They are drawn by the full water shader (Medium and High) with no extra meshes.
- **Falling leaves** (`leaves.ts`). Leafy (not pine) trees within 14 tiles of the view's centre can drop leaves. A fixed share of them (30%, at most 400) has a leaf falling at a time. Each leaf comes loose near the crown, flutters and spins down with the wind, lies on the ground a moment and fades. The leaves are yellow and rust, with a few still green. They show only at close zoom and only on High. The trees are picked again when the view moves 2 tiles; the fall is in the shader.

## Effect

- Frame time on the owner's GPU (WebGPU, 1280×800, vsync off, seed 1). The views are a town with chimneys, woods and a lake with birds, close over leafy woods, and the whole map. "Before" is the same build with smoke, birds, fish rings and leaves turned off. Before → after at each level:
  - Low: 7.1 → 7.3, 7.7 → 6.9, 7.9 → 6.6, 7.8 → 8.1 ms.
  - Medium: 8.7 → 8.0, 9.3 → 10.2, 9.0 → 9.7, 10.9 → 11.8 ms.
  - High: 9.7 → 8.7, 9.5 → 10.9, 9.4 → 9.3, 10.5 → 10.5 ms.

  All within the noise of this machine.
- Loading: flocks and the leafy tree list are made once, from data the terrain already has.
- New tests:
  - Smoke rises from the chimney's mouth on finished buildings in sight, but not from building sites, ruins or remembered buildings.
  - Smoke burns steadily and thicker where someone works inside; each chimney keeps its own beat.
  - Flocks sit over deep woods and lakes, apart, clear of the ground and under the clouds.
  - Passing flocks cross the map on wide arcs.
  - The bird's wings flap; birds hide when far out and on Low.
  - Fish rings stay in their cells.
  - Leaves come from a fixed share of the trees near the view, and fall from the crown to the ground only at close zoom.
