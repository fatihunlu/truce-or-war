# 0009: Pathfinding, group movement and separation

Status: accepted (M1). Tuning values are in `packages/content/src/map.ts` (`MOVEMENT`).

**Grid.** The nav grid is derived from terrain: each tile's cost comes from `TILE_TYPES` (open 1000, hills 1400, forest 1600, mountains and lakes blocked). Movement is in 8 directions, diagonals cost ×1.414, and corner cutting is not allowed. The grid is a pure function of terrain, so it is rebuilt instead of hashed.

**A\*** (`nav/astar.ts`) is used for groups of 1-5 units.
- Integer costs, an octile heuristic and a typed-array binary heap.
- Heap keys are `cost * 2^20 + tile`, so ties break by tile index and the pop order is deterministic.
- The search is capped at 30,000 expansions. If the goal is unreachable or the cap is hit, the unit goes to the explored tile closest to the goal.
- Paths are string-pulled with a grid line-of-sight walk that refuses corner cutting.

**Flow fields** (`nav/flowfield.ts`) are used for groups of 6 or more.
- Dijkstra runs outward from the goal tile and stores one direction byte per tile.
- One field per goal tile is shared and reference-counted, and freed when no unit uses it.
- Only the field's id, goal and reference count are gameplay state and get hashed. Its directions are rebuilt from terrain on restore.

**Group movement** (`nav/orders.ts`).
- Units are processed in ascending slot order and each gets its own spot. The first unit takes the exact target, and the others take passable tiles in a spiral around it.
- Flow units follow the field, then steer straight to their spot within 3 tiles.
- A unit that has no flow direction falls back to A*.

**Movement and separation.**
- Units never enter impassable tiles. They slide along one axis when blocked.
- Units closer than 0.65 tiles push apart by half the overlap per tick. Pairs are found through per-tile buckets.
- All pushes are computed before any is applied, so the result is independent of processing order.

**State.** New columns are `navMode`, `pathCursor` and `flowId`. Paths, flow entries and `nextFlowId` are emitted by `visitState()`, and `despawn` and `stop` release a unit's nav state.

**Measured** (`pnpm bench`, Node, 500 units on a generated map, a group order every 5 ticks alternating 20 and 4 units):
- tick average 1.2 ms against the 10 ms budget;
- p95 8.5 ms and max 17 ms, on ticks that build a flow field (about 8 ms per field);
- `hashState` 0.9 ms, and snapshots 94 KB.

**Known risk.** Flow-field builds cause single-tick spikes. They are harmless at 20 Hz because the Worker has 50 ms per tick and rendering runs on the main thread. They can be optimized later if AI order volume grows, for example with a bounded search region, building across ticks, or caching.
