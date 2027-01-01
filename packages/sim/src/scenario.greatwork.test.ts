/** The Great Work showcase (decision 0092): the column can reach the Great Work it stands before, and bring it down in time. */
import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_UNIT } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { GREAT_WORK_LEFT } from './scenario.js';
import { createMatch, entityAlive, matchWinner, step, submitCommand } from './index.js';

describe('the Great Work showcase', () => {
  // On seed 1 the column once stood across a strait from the Great Work.
  it.each([[1, 'heartland'], [2, 'heartland'], [1, 'sapphire_isles']] as const)('seed %i of %s: the column brings the Great Work down before its count ends', (seed, map) => {
    const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0, map, scenario: 'greatwork' });
    let work = 0;
    const men: number[] = [];
    for (let s = 0; s < w.entities.highWater; s++) {
      if (w.entities.alive[s] !== 1) continue;
      if (w.cols.greatWork[s] !== 0 && w.cols.owner[s] === 1) work = handleOf(w.entities, s);
      if ((w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === 0 && UNIT_KINDS[w.cols.kind[s]!]!.role === 'military') men.push(handleOf(w.entities, s));
    }
    expect(work).not.toBe(0);
    expect(men).toHaveLength(19);
    submitCommand(w, 0, { kind: 'attack', units: men, target: work });
    while (entityAlive(w, work) && matchWinner(w) < 0 && w.tick < GREAT_WORK_LEFT * TICK_RATE) step(w);
    expect(entityAlive(w, work)).toBe(false);
    expect(matchWinner(w)).toBe(-1);
  });
});
