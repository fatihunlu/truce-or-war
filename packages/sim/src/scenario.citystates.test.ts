/** The city-state showcase (decision 0093): what the player is given there is enough to make one a friend and to take another. */
import { describe, expect, it } from 'vitest';
import { CITY_STATE, UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_UNIT } from './ecs/columns.js';
import { handleOf, slotOf } from './ecs/entities.js';
import { buildDigest, createMatch, firstStateSide, step, submitCommand } from './index.js';

const MINUTES = 6;

describe('the city-state showcase', () => {
  it.each([[1, 'heartland', 4, 1], [1, 'heartland', 4, 2], [3, 'iron_ridges', 3, 1]] as const)('seed %i of %s, %i sides with %i each: one gift wins a friend, the army takes a city', (seed, map, playerCount, cityStates) => {
    const { world: w } = createMatch({ seed, playerCount, unitsPerSide: 0, map, scenario: 'citystates', cityStates });
    expect(w.stateCount).toBe(playerCount * cityStates);
    for (let i = 0; i < 2 * TICK_RATE; i++) step(w);
    const states = buildDigest(w, 0, 0).cityStates;
    // A scout or the army stands by each.
    expect(states.every((s) => s.found && s.guards === CITY_STATE.guards[2])).toBe(true);

    const friend = states.find((s) => s.standing > 0)!;
    submitCommand(w, 0, { kind: 'sendGift', units: [], target: friend.side });
    for (let i = 0; i < TICK_RATE; i++) step(w);
    expect(buildDigest(w, 0, 0).cityStates.find((s) => s.side === friend.side)!.tie).toBe('friend');

    const army: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === 0 && UNIT_KINDS[w.cols.kind[s]!]!.role === 'military') army.push(handleOf(w.entities, s));
    }
    const near = (side: number): number => {
      const city = slotOf(w.sides.stateCity[side]!);
      return army.filter((h) => Math.abs(w.cols.posX[slotOf(h)]! - w.cols.posX[city]!) + Math.abs(w.cols.posY[slotOf(h)]! - w.cols.posY[city]!) < 40 * 65536).length;
    };
    const target = Array.from({ length: w.stateCount }, (_, i) => firstStateSide(w) + i).sort((a, b) => near(b) - near(a))[0]!;
    expect(near(target)).toBeGreaterThan(20);
    submitCommand(w, 0, { kind: 'declareWar', units: [], target });
    for (let i = 0; i < 2; i++) step(w);
    // As a player storms a city: the army fights its way in, the engines with it.
    const city = slotOf(w.sides.stateCity[target]!);
    submitCommand(w, 0, { kind: 'attackMove', units: army, x: w.cols.posX[city]!, y: w.cols.posY[city]! });
    while (w.cols.owner[city] !== 0 && w.tick < MINUTES * 60 * TICK_RATE) step(w);
    expect(w.cols.owner[city], `after ${w.tick} ticks`).toBe(0);
  });
});
