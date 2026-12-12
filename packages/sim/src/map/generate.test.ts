import { describe, expect, it } from 'vitest';
import { CRAG, MAP_GEN, MAP_SIZE_BY_PLAYERS, MAP_TYPES, TILE, TILE_FISH, TILE_MINE_SITE, TILE_TYPE_MASK, cragDirection, inCragCore, mapGenFor } from '@truce-or-war/content';
import { createRng } from '../math/rng.js';
import { createMatch } from '../replay.js';
import { hashState, restoreWorld, snapshotWorld } from '../state.js';
import { createWorld } from '../world.js';
import { generateMap } from './generate.js';
import { floodPassable, forEachInRadius, isPassableByte } from './terrain.js';
import { validateMap } from './validate.js';
import { mainSea, shoalsNear } from './sea.js';
import { checkPlacement } from '../buildings/placement.js';
import { HARBOR_KIND } from '../systems/harbor.js';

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
        "hash": 3812567360,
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

  it('produces every tile type, with mine sites only on hills and shoals only on water', () => {
    const { terrain } = generateMap(MAP_GEN, createRng(5));
    const seen = new Set<number>();
    for (const b of terrain.tiles) {
      seen.add(b & TILE_TYPE_MASK);
      if (b & TILE_MINE_SITE) expect(b & TILE_TYPE_MASK).toBe(TILE.hills);
      if (b & TILE_FISH) expect(b & TILE_TYPE_MASK).toBe(TILE.lake);
      expect(b & ~(TILE_TYPE_MASK | TILE_MINE_SITE | TILE_FISH)).toBe(0);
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

/** Share (per mille) of all tiles of one type, and mine sites, over a few seeds. */
function landMix(id: string, players: number, seeds: readonly number[]): { forest: number; lake: number; mountain: number; sites: number; reach: number } {
  let forest = 0;
  let lake = 0;
  let mountain = 0;
  let sites = 0;
  let total = 0;
  let reach = 0;
  for (const seed of seeds) {
    const { terrain: t } = generateMap(mapGenFor(id, players), createRng(seed));
    let walkable = 0;
    for (const b of t.tiles) {
      const type = b & TILE_TYPE_MASK;
      if (type === TILE.forest) forest++;
      else if (type === TILE.lake) lake++;
      else if (type === TILE.mountain) mountain++;
      if (b & TILE_MINE_SITE) sites++;
      if (isPassableByte(b)) walkable++;
    }
    total += t.tiles.length;
    let reached = 0;
    for (const r of floodPassable(t, t.starts[0]!.x, t.starts[0]!.y)) reached += r;
    reach += Math.floor((reached * 1000) / walkable);
  }
  return { forest: Math.floor((forest * 1000) / total), lake: Math.floor((lake * 1000) / total), mountain: Math.floor((mountain * 1000) / total), sites: sites / seeds.length, reach: Math.floor(reach / seeds.length) };
}

describe('map types and side counts (decision 0068)', () => {
  const players = [2, 3, 4];
  for (const m of MAP_TYPES) {
    it.each(players)(`${m.id} for %i sides: the side count's size, one fair start per side`, (n) => {
      const cfg = mapGenFor(m.id, n);
      expect(cfg.width).toBe(MAP_SIZE_BY_PLAYERS[n]);
      for (const seed of SEEDS.slice(0, 5)) {
        const { terrain, report } = generateMap(cfg, createRng(seed));
        expect(terrain.width).toBe(MAP_SIZE_BY_PLAYERS[n]);
        expect(terrain.starts).toHaveLength(n);
        expect(validateMap(terrain, cfg).issues).toEqual([]);
        expect(report.starts.every((r) => r.mines === cfg.minesPerStart)).toBe(true);
      }
    });
  }

  it('makes Heartland for four sides the standard map, unchanged', () => {
    expect(mapGenFor('heartland', 4)).toEqual(MAP_GEN);
    expect(mapGenFor('no-such-map', 4)).toEqual(MAP_GEN);
  });

  it('gives each land its character against Heartland', () => {
    const seeds = SEEDS.slice(0, 4);
    const heart = landMix('heartland', 4, seeds);
    const wood = landMix('wildwood', 4, seeds);
    const sea = landMix('silver_sea', 4, seeds);
    const ridge = landMix('iron_ridges', 4, seeds);
    // Wildwood: far more forest, fewer mine sites.
    expect(wood.forest).toBeGreaterThan(heart.forest * 2);
    expect(wood.sites).toBeLessThan(heart.sites);
    // Silver Sea: far more water.
    expect(sea.lake).toBeGreaterThan(heart.lake * 2);
    // Iron Ridges: more mountain and mine sites, less forest, almost no lakes.
    expect(ridge.mountain).toBeGreaterThan(heart.mountain);
    expect(ridge.sites).toBeGreaterThan(heart.sites * 1.5);
    expect(ridge.forest).toBeLessThan(heart.forest / 2);
    expect(ridge.lake).toBeLessThan(5);
    // Passes keep nearly all the walkable land within reach.
    expect(ridge.reach).toBeGreaterThan(950);
  });

  it('puts the sea of Silver Sea in the middle of the map', () => {
    for (const n of players) {
      const { terrain: t } = generateMap(mapGenFor('silver_sea', n), createRng(SEEDS[1]!));
      const c = (t.width >> 1) * (t.width + 1);
      expect(t.tiles[c]! & TILE_TYPE_MASK).toBe(TILE.lake);
    }
  });

  it('builds the match on the chosen land and size, and the same land again from the same seed', () => {
    const setup = { seed: 5, playerCount: 2, unitsPerSide: 0, map: 'iron_ridges' };
    const a = createMatch(setup).world;
    expect(a.map.width).toBe(MAP_SIZE_BY_PLAYERS[2]);
    expect(a.terrain.starts).toHaveLength(2);
    expect(hashState(createMatch(setup).world)).toBe(hashState(a));
    expect(hashState(createMatch({ ...setup, map: 'wildwood' }).world)).not.toBe(hashState(a));
  });
});

describe('sea lands (decision 0069)', () => {
  const NAVAL = ['sapphire_isles', 'sundered_realms'] as const;

  it.each(NAVAL)('%s puts every side on land of its own, reachable from the others only by sea', (id) => {
    for (const n of [2, 3, 4]) {
      for (const seed of SEEDS.slice(0, 3)) {
        const { terrain: t } = generateMap(mapGenFor(id, n), createRng(seed));
        for (const s of t.starts) {
          const reach = floodPassable(t, s.x, s.y);
          for (const o of t.starts) if (o !== s) expect(reach[o.y * t.width + o.x]).toBe(0);
        }
      }
    }
  });

  it.each(NAVAL)('%s gives every side the same shoals on one shared sea', (id) => {
    for (const n of [2, 4]) {
      const cfg = mapGenFor(id, n);
      const { terrain: t } = generateMap(cfg, createRng(SEEDS[2]!));
      const sea = mainSea(t);
      for (const s of t.starts) expect(shoalsNear(t, sea, s, cfg.fishReach)).toHaveLength(cfg.fishPerStart);
    }
  });

  // Regression: the shore once lay beyond the city's territory on most island starts.
  it.each(NAVAL)('%s lets every side place a Harbor from the first minute', (id) => {
    for (const n of [2, 3, 4]) {
      for (const seed of SEEDS.slice(0, 4)) {
        const w = createMatch({ seed, playerCount: n, unitsPerSide: 0, map: id }).world;
        w.terrain.starts.forEach((s, p) => {
          let fits = false;
          for (let y = s.y - 18; y <= s.y + 18 && !fits; y++) for (let x = s.x - 18; x <= s.x + 18 && !fits; x++) fits = checkPlacement(w, p, HARBOR_KIND, x, y).code === 'ok';
          expect(fits, `${id} ${n} sides, seed ${seed}, side ${p}`).toBe(true);
        });
      }
    }
  });

  it('Sapphire Isles is mostly sea; Sundered Realms is mostly land split by straits', () => {
    const seeds = SEEDS.slice(0, 4);
    const isles = landMix('sapphire_isles', 4, seeds);
    const realms = landMix('sundered_realms', 4, seeds);
    const heart = landMix('heartland', 4, seeds);
    expect(isles.lake).toBeGreaterThan(realms.lake);
    expect(realms.lake).toBeGreaterThan(heart.lake * 2);
    // The straits of Sundered Realms meet in the middle of the map.
    const { terrain: t } = generateMap(mapGenFor('sundered_realms', 4), createRng(SEEDS[1]!));
    const c = (t.width >> 1) * (t.width + 1);
    expect(t.tiles[c]! & TILE_TYPE_MASK).toBe(TILE.lake);
  });
});
