import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { C_UNIT, createMatch, handleOf, step } from '@truce-or-war/sim';
import { revealOrder } from './reveal-orders.js';

describe('orders in reveal mode', () => {
  it('turn an attack on an enemy the side does not see into an attack-move there, and leave the rest alone', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0, scenario: 'march' });
    step(w);
    const soldier = (p: number): number => {
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && UNIT_KINDS[w.cols.kind[s]!]!.role === 'military') return s;
      return -1;
    };
    const mine = handleOf(w.entities, soldier(0));
    const t = soldier(1);
    const attack = { kind: 'attack', units: [mine], target: handleOf(w.entities, t) } as const;
    expect(revealOrder(w, 0, attack)).toEqual({ kind: 'attackMove', units: [mine], x: w.cols.posX[t], y: w.cols.posY[t] });
    // Its own side sees it.
    expect(revealOrder(w, 1, attack)).toBe(attack);
    const stop = { kind: 'stop', units: [mine] } as const;
    expect(revealOrder(w, 0, stop)).toBe(stop);
  });
});
