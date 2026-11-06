# 0008: Map generation and start fairness

Status: accepted (M1). All values are initial values in `packages/content/src/map.ts` (`MAP_GEN`).

**Tiles.** One byte per tile: a type code in the low 3 bits (open, forest, hills, mountain, lake) and a mine-site flag in bit 3. Mine sites exist only on hills. Passability and movement cost come from `TILE_TYPES` in content, so rules read data. Height stays cosmetic and lives in `render`.

**Generation** (`sim/src/map/generate.ts`, integer only, `map` RNG stream):
1. Elevation and moisture from 4-octave value noise on a hash lattice with integer smoothstep.
2. Tile type by threshold. Natural mine sites go on hills, one per about 40 hill tiles and at least 6 tiles apart.
3. Starts are placed near the four quadrant centres with up to ±12 tiles of jitter, so starts are at least 96 tiles apart.
4. **Each start is normalised to the same targets**, so fairness holds by construction instead of by luck:
   - an 8-tile clearing of open ground;
   - no lakes or mountains within the 22-tile resource radius;
   - exactly 3 mine sites, each on a small hill 12-19 tiles out;
   - 150-180 forest tiles, by planting blobs or thinning nearest-first;
   - at least 1,050 open tiles, by flattening bare hills nearest-first.
5. A 3-wide corridor is carved if a start cannot reach start 0.
6. `validateMap()` re-checks everything and returns issue codes, never text. The checks are forest, mines, open ground, the clearing, reachability, start distance, and the within-map ratio of open ground and forest between starts (at most 1.3). A failing attempt regenerates from the next stream value, up to 8 attempts, then throws.

**Measured over 100 seeds** (`pnpm --filter @truce-or-war/tools map-stats`): 0 failures, 1.02 attempts on average, about 35 ms per map. The tile mix is about 58% open, 18% forest, 11% hills, 7% mountains and 6% lakes. The worst within-map ratios are 1.26 for open ground and 1.20 for forest.

**Trade-off.** Home areas are tidier than the open map: no lakes or mountains within 22 tiles. This was chosen deliberately over retrying, which wasted attempts and let terrain luck decide. It can be relaxed later if starts feel samey.

**World.** `createWorld({ mapGen })` generates the terrain from the world's own `map` stream. Terrain is part of `hashState()` and snapshots, with tiles packed four per word (64 KB).
