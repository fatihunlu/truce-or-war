import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { C_UNIT, buildingKindIndex, countBuildings, createMatch, matchWinner, victoryReason, type World } from '@truce-or-war/sim';
import { DEFAULT_AI, createOpponents } from './ai.js';
import { siteRegion, takeBuilders, type Ctx } from './context.js';
import { MIN, playUntil } from './testing.js';

describe('AI at sea (decision 0069)', () => {
  const HARBOR = buildingKindIndex('harbor');
  const kind = (id: string): number => UNIT_KINDS.findIndex((k) => k.id === id);
  function sea(seed: number, minutes: number, done?: (w: World) => boolean): World {
    const { world: w } = createMatch({ seed, playerCount: 2, unitsPerSide: 0, map: 'sapphire_isles' });
    const [ai] = createOpponents([1], 2, { ...DEFAULT_AI, warAtTick: 8 * MIN }, 'normal');
    playUntil(w, [ai!], minutes, done && (() => done(w)));
    return w;
  }
  const count = (w: World, p: number, k: number): number => {
    let n = 0;
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && w.cols.kind[s] === k) n++;
    return n;
  };

  it('sends to a site only builders who can walk there', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, map: 'sapphire_isles' });
    const c = { w, p: 1, used: new Set<number>() } as unknown as Ctx;
    const [own, other] = [w.terrain.starts[1]!, w.terrain.starts[0]!];
    // A site on another island (or a pocket walled in by buildings) gets no one.
    expect(takeBuilders(c, 2, siteRegion(w, other.x + 4, other.y, 2))).toEqual([]);
    expect(takeBuilders(c, 2, siteRegion(w, own.x + 4, own.y, 2))).toHaveLength(2);
  });

  it('builds a Harbor on its island and sets fishing boats to work', () => {
    const w = sea(1, 12, (m) => countBuildings(m, 1, HARBOR) >= 1 && count(m, 1, kind('fishing_boat')) >= 2);
    expect(countBuildings(w, 1, HARBOR)).toBeGreaterThanOrEqual(1);
    expect(count(w, 1, kind('fishing_boat'))).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it('ferries an army over the sea and takes the capital of a passive side', () => {
    const w = sea(1, 30);
    expect(count(w, 1, kind('transport_ship'))).toBeGreaterThanOrEqual(1);
    expect(matchWinner(w)).toBe(1);
    expect(victoryReason(w, 1)).toBe('capital');
  }, 120_000);
});
