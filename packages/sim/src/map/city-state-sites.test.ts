import { describe, expect, it } from 'vitest';
import { CITY_STATE_SITES as RULES, MAP_TYPES, START_NEIGHBOURS, TILE, TILE_TYPE_MASK, cityStatesPerPlayer, mapGenFor } from '@truce-or-war/content';
import type { MatchSetup } from '@truce-or-war/protocol';
import { createRng } from '../math/rng.js';
import { createMatch } from '../replay.js';
import { firstStateSide } from '../world.js';
import { walkField } from './city-state-sites.js';
import { generateMap, type GeneratedMap } from './generate.js';
import { isPassableByte } from './terrain.js';

const LANDS = MAP_TYPES.filter((m) => m.cityStates.max > 0);
const made = (map: string, players: number, perPlayer: number, seed: number): GeneratedMap =>
  generateMap(mapGenFor(map, players), createRng(seed), { perPlayer, second: MAP_TYPES.find((m) => m.id === map)!.cityStates.second });

/** Walks from every start to every place, in tiles. */
function walks(m: GeneratedMap): number[][] {
  const t = m.terrain;
  const fields = t.starts.map((s) => walkField(t, s.x, s.y));
  return m.cityStates.map((p) => fields.map((f) => f[p.y * t.width + p.x]! / 10));
}

describe('places of city-states', () => {
  it.each(LANDS.map((m) => m.id))('stand near each player, as far as for the others and nearest to its own: %s', (map) => {
    for (const players of [2, 4]) {
      for (const seed of [3, 11]) {
        const m = made(map, players, 1, seed);
        expect(m.cityStates).toHaveLength(players);
        const w = walks(m);
        const own = w.map((row, p) => row[p]!);
        expect(Math.max(...own) / Math.min(...own)).toBeLessThan(1.3);
        w.forEach((row, p) => row.forEach((v, q) => q === p || expect(v).toBeGreaterThan(row[p]!)));
      }
    }
  });

  it('put the second between two neighbours, as far from one as from the other', () => {
    const m = made('heartland', 4, 2, 3);
    expect(m.cityStates).toHaveLength(8);
    const w = walks(m);
    START_NEIGHBOURS[4]!.forEach(([a, b], i) => {
      const row = w[4 + i]!;
      expect(Math.max(row[a]!, row[b]!) / Math.min(row[a]!, row[b]!)).toBeLessThan(1.2);
    });
  });

  it('are clear of trees and hills, on firm ground, away from starts and each other', () => {
    const m = made('wildwood', 4, 1, 5);
    const t = m.terrain;
    m.cityStates.forEach((p, i) => {
      for (let dy = -RULES.solidTiles + 1; dy < RULES.solidTiles; dy++) {
        for (let dx = -RULES.solidTiles + 1; dx < RULES.solidTiles; dx++) {
          if (dx * dx + dy * dy > RULES.solidTiles * RULES.solidTiles) continue;
          const b = t.tiles[(p.y + dy) * t.width + p.x + dx]!;
          expect(isPassableByte(b)).toBe(true);
          expect(b & TILE_TYPE_MASK).not.toBe(TILE.forest);
        }
      }
      for (const s of t.starts) expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeGreaterThanOrEqual(RULES.startTiles);
      m.cityStates.forEach((o, j) => j === i || expect(Math.hypot(o.x - p.x, o.y - p.y)).toBeGreaterThanOrEqual(RULES.apartTiles));
    });
  });

  it('leave the land of a seed as it is when there are none', () => {
    for (const m of MAP_TYPES) {
      const gen = mapGenFor(m.id, 4);
      const plain = generateMap(gen, createRng(9)).terrain.tiles;
      expect(generateMap(gen, createRng(9), { perPlayer: 0, second: 'own' }).terrain.tiles).toEqual(plain);
    }
  });

  it('are as many per player as asked for, up to what the land holds', () => {
    expect(cityStatesPerPlayer('heartland', 2)).toBe(2);
    expect(cityStatesPerPlayer('wildwood', 2)).toBe(1);
    expect(cityStatesPerPlayer('sapphire_isles', 2)).toBe(0);
    expect(cityStatesPerPlayer('heartland', undefined)).toBe(0);
    expect(cityStatesPerPlayer('heartland', 99)).toBe(2);
    const setup: MatchSetup = { seed: 3, playerCount: 2, unitsPerSide: 0 };
    expect(createMatch(setup).world.stateCount).toBe(0);
    const { world } = createMatch({ ...setup, map: 'wildwood', cityStates: 2 });
    expect(world.stateCount).toBe(2);
    expect(world.cols.owner.includes(firstStateSide(world) + 1)).toBe(true);
  });
});
