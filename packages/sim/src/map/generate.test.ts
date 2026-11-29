import { describe, expect, it } from 'vitest';
import { CRAG, MAP_GEN, TILE, TILE_MINE_SITE, TILE_TYPE_MASK, cragDirection, inCragCore } from '@truce-or-war/content';
import { createRng } from '../math/rng.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { createWorld } from '../world.js';
import { generateMap } from './generate.js';
import { floodPassable, forEachInRadius, isPassableByte } from './terrain.js';
import { validateMap } from './validate.js';

/** Whether (x, y) lies in the crag core of a mine site near it. */
function inSomeCrag(t: { width: number; height: number; tiles: Uint8Array; starts: readonly { x: number; y: number }[] }, x: number, y: number): boolean {
  const r = CRAG.reachTiles;
  for (let sy = Math.max(0, y - r); sy <= Math.min(t.height - 1, y + r); sy++) {
    for (let sx = Math.max(0, x - r); sx <= Math.min(t.width - 1, x + r); sx++) {
      const site = sy * t.width + sx;
      if ((t.tiles[site]! & TILE_MINE_SITE) === 0) continue;
      const [ax, ay] = cragDirection(sx, sy, site, t.starts);
      if (inCragCore(x - sx, y - sy, ax, ay)) return true;
    }
  }
  return false;
}

const SEEDS = Array.from({ length: 40 }, (_, i) => i * 7919 + 1);

function tileHash(tiles: Uint8Array): number {
  let h = 0x811c9dc5;
  for (const b of tiles) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}

describe('map generation', () => {
  it('is deterministic per seed and differs between seeds', () => {
    const a = generateMap(MAP_GEN, createRng(123)).terrain;
    const b = generateMap(MAP_GEN, createRng(123)).terrain;
    const c = generateMap(MAP_GEN, createRng(124)).terrain;
    expect(tileHash(a.tiles)).toBe(tileHash(b.tiles));
    expect(a.starts).toEqual(b.starts);
    expect(tileHash(a.tiles)).not.toBe(tileHash(c.tiles));
  });

  it('raises a rock face behind every mine site that nothing crosses, and keeps the tiles around each site open for its Mine', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const t = generateMap(MAP_GEN, createRng(seed)).terrain;
      const sites: number[] = [];
      for (let i = 0; i < t.tiles.length; i++) if ((t.tiles[i]! & TILE_MINE_SITE) !== 0) sites.push(i);
      const nearSite = (x: number, y: number): boolean => sites.some((i) => Math.max(Math.abs((i % t.width) - x), Math.abs(Math.trunc(i / t.width) - y)) <= 1);
      let core = 0;
      let mountain = 0;
      for (const site of sites) {
        const sx = site % t.width;
        const sy = Math.trunc(site / t.width);
        // A 2x2 Mine over the site has room: some 2x2 square holding the site is all passable.
        const open = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < t.width && y < t.height && isPassableByte(t.tiles[y * t.width + x]!);
        const fits = [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([ox, oy]) => open(sx + ox!, sy + oy!) && open(sx + ox! + 1, sy + oy!) && open(sx + ox!, sy + oy! + 1) && open(sx + ox! + 1, sy + oy! + 1));
        expect(fits).toBe(true);
        const [ax, ay] = cragDirection(sx, sy, site, t.starts);
        forEachInRadius(t, sx, sy, CRAG.reachTiles, (i, x, y) => {
          if (!inCragCore(x - sx, y - sy, ax, ay) || (t.tiles[i]! & TILE_TYPE_MASK) === TILE.lake || nearSite(x, y)) return;
          if (t.starts.some((st) => (x - st.x) ** 2 + (y - st.y) ** 2 <= MAP_GEN.startClearRadius ** 2)) return;
          core++;
          if ((t.tiles[i]! & TILE_TYPE_MASK) === TILE.mountain) mountain++;
        });
      }
      // Only corridors carved between starts may cut through a crag.
      expect(core).toBeGreaterThan(0);
      expect(mountain / core).toBeGreaterThan(0.97);
    }
  });

  it('matches the recorded golden map', () => {
    // Update deliberately when generation or MAP_GEN values change.
    const { terrain, attempt } = generateMap(MAP_GEN, createRng(2026));
    expect({ hash: tileHash(terrain.tiles), starts: terrain.starts, attempt }).toMatchInlineSnapshot(`
      {
        "attempt": 1,
        "hash": 3482272608,
        "starts": [
          {
            "x": 54,
            "y": 57,
          },
          {
            "x": 181,
            "y": 68,
          },
          {
            "x": 71,
            "y": 189,
          },
          {
            "x": 190,
            "y": 202,
          },
        ],
      }
    `);
  });

  it('produces every tile type, land only, with mine sites only on hills', () => {
    const { terrain } = generateMap(MAP_GEN, createRng(5));
    const seen = new Set<number>();
    for (const b of terrain.tiles) {
      seen.add(b & TILE_TYPE_MASK);
      if (b & TILE_MINE_SITE) expect(b & TILE_TYPE_MASK).toBe(TILE.hills);
      expect(b & ~(TILE_TYPE_MASK | TILE_MINE_SITE)).toBe(0);
    }
    expect([...seen].sort()).toEqual([TILE.open, TILE.forest, TILE.hills, TILE.mountain, TILE.lake]);
  });
});

describe('four fair starts (generated-map checks)', () => {
  it.each(SEEDS)('seed %i passes validation', (seed) => {
    const { terrain, report } = generateMap(MAP_GEN, createRng(seed));
    expect(report.issues).toEqual([]);
    // Re-validate independently of the generator's own report.
    expect(validateMap(terrain, MAP_GEN).issues).toEqual([]);
    expect(terrain.starts).toHaveLength(4);
  });

  it('gives every start identical mine counts and forest and open ground within the fairness ratio', () => {
    for (const seed of SEEDS) {
      const { report } = generateMap(MAP_GEN, createRng(seed));
      const mines = report.starts.map((s) => s.mines);
      expect(new Set(mines).size).toBe(1);
      for (const metric of ['open', 'forest'] as const) {
        const v = report.starts.map((s) => s[metric]);
        expect((Math.max(...v) * 1000) / Math.min(...v)).toBeLessThanOrEqual(MAP_GEN.fairnessMaxRatioMilli);
      }
    }
  });

  it('connects all starts over passable ground', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const { terrain } = generateMap(MAP_GEN, createRng(seed));
      for (const s of terrain.starts) {
        const reach = floodPassable(terrain, s.x, s.y);
        for (const o of terrain.starts) expect(reach[o.y * terrain.width + o.x]).toBe(1);
      }
    }
  });

  it('keeps each start clearing open and mine sites reachable on foot', () => {
    const { terrain } = generateMap(MAP_GEN, createRng(77));
    const reach = floodPassable(terrain, terrain.starts[0]!.x, terrain.starts[0]!.y);
    for (const s of terrain.starts) {
      forEachInRadius(terrain, s.x, s.y, MAP_GEN.startClearRadius, (i) => expect(terrain.tiles[i]).toBe(TILE.open));
      forEachInRadius(terrain, s.x, s.y, MAP_GEN.resourceRadius, (i, x, y) => {
        if (terrain.tiles[i]! & TILE_MINE_SITE) expect(reach[i]).toBe(1);
        // The only obstacles in a home area are the rock faces behind its mine sites.
        if (!isPassableByte(terrain.tiles[i]!)) expect(inSomeCrag(terrain, x, y)).toBe(true);
      });
    }
  });
});

describe('validator', () => {
  it('reports each kind of unfairness with a code', () => {
    const { terrain } = generateMap(MAP_GEN, createRng(9));
    const s = terrain.starts[1]!;
    // Flood one start's surroundings with lake: blocked, short on everything, unreachable.
    forEachInRadius(terrain, s.x, s.y, MAP_GEN.resourceRadius + 2, (i) => {
      terrain.tiles[i] = TILE.lake;
    });
    const codes = new Set(validateMap(terrain, MAP_GEN).issues.map((i) => i.code));
    for (const code of ['start.forest', 'start.mines', 'start.open', 'start.blocked', 'start.unreachable', 'map.unfair']) {
      expect(codes.has(code as never), code).toBe(true);
    }
  });
});

describe('terrain in the world', () => {
  it('is generated from the world seed and survives snapshot and restore', () => {
    const w = createWorld({ seed: 31, map: { width: 256, height: 256 }, playerCount: 4, mapGen: MAP_GEN });
    expect(w.terrain.starts).toHaveLength(4);
    const again = createWorld({ seed: 31, map: { width: 256, height: 256 }, playerCount: 4, mapGen: MAP_GEN });
    expect(hashState(again)).toBe(hashState(w));
    const restored = restoreWorld(snapshotWorld(w));
    expect(restored.terrain.tiles).toEqual(w.terrain.tiles);
    expect(restored.terrain.starts).toEqual(w.terrain.starts);
    expect(hashState(restored)).toBe(hashState(w));
  });

  it('changes the state hash when a tile changes', () => {
    const w = createWorld({ seed: 31, map: { width: 256, height: 256 }, playerCount: 4, mapGen: MAP_GEN });
    const base = hashState(w);
    w.terrain.tiles[12345] = w.terrain.tiles[12345]! ^ 1;
    expect(hashState(w)).not.toBe(base);
  });
});
