# 0010: Fog of war and the Worker protocol

Status: accepted (M1)

**Fog** (`sim/src/systems/fog.ts`).
- Each side has two bitsets over tiles: `visible` (seen now) and `explored` (ever seen).
- They are recomputed every `FOG_INTERVAL_TICKS` (4 ticks, 5 Hz) by stamping a disc for every unit, using its kind's `sightTiles` from content. The discs come from cached row-extent tables, all integer.
- Both bitsets are gameplay state, because AI decisions must read and obey them, so they are hashed and snapshotted (about 16 KB per side).

**Render snapshot** (`sim/src/view.ts`, layout in `protocol`).
- Four int32 per entity slot: `[handle, x, y, meta]`, where `meta = owner | kind << 8 | flags << 16`.
- Slots keep their index, so the renderer interpolates slot i while its handle is unchanged.
- **Enemy units outside the viewer's current visibility are written as empty (handle 0) in the Worker**, so the main thread never receives hidden information.
- Viewer `-1` sees everything. It is used only by `?reveal` and `?bench`, so the benchmark still draws all 500 units.

**Messages.**
- Worker to main:
  - `init`: map size, tile bytes, starts, player count, the human side, slot capacity;
  - `snapshot`: every tick, with a transferable `Int32Array` sized to capacity;
  - `fog`: one byte per tile for the human side, sent when fog is recomputed.
- Main to Worker: `start` (seed, units per side, reveal), `command`, `returnBuffer`, `pause`.
- Snapshot and fog buffers are pooled and returned, so there is no per-tick allocation.

**Renderer.**
- Terrain colours come from the real tiles, in a data texture with a gold tint on mine sites.
- Height is cosmetic and comes from tile type.
- Instanced trees sit on forest tiles.
- Territory (still a stub until M2) and fog are sampled in TSL by world position. Unexplored ground is near black so it leaks no terrain, and explored ground is dimmed. Trees use the same fog.
- Units are rebuilt into per-kind instanced meshes every frame.

**Removed:** the M0 bench world. The Worker, `pnpm bench`, `pnpm matches` and the e2e tests all run the real `World` now. The e2e tests use `?reveal` so the unit count is exact.

**Measured:**
- Browser (Chrome, WebGPU, 1400×800, 500 units, full map in view): 144 FPS at the display cap, 1% low 140.7, browser tick 0.13 ms.
- Node bench: 1.18 ms average tick under heavy order load.
