import { describe, expect, it } from 'vitest';
import { UNIT_KINDS } from '@truce-or-war/content';
import { C_UNIT, buildingKindIndex, countBuildings, createMatch, matchWinner, step, submitCommand, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI, createOpponents } from './ai.js';
import { MIN, playUntil } from './testing.js';

describe('AI siege (decision 0072)', () => {
  const WORKSHOP = buildingKindIndex('siege_workshop');
  const ENGINES = UNIT_KINDS.flatMap((k, i) => (k.unitClass === 'siege' ? [i] : []));
  function match(minutes: number, warAt: number): World {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
    const [ai] = createOpponents([1], 2, { ...DEFAULT_AI, warAtTick: warAt * MIN }, 'normal');
    playUntil(w, [ai!], minutes);
    return w;
  }
  const engines = (w: World, p: number): number => {
    let n = 0;
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === p && ENGINES.includes(w.cols.kind[s]!)) n++;
    return n;
  };

  it('trains no engines at peace', () => {
    const w = match(14, 40);
    expect(engines(w, 1)).toBe(0);
  }, 120_000);

  it('at war, builds a Siege Workshop from the Classical age and trains engines for its wars', () => {
    // Every side an AI, so wars last and cities hold out: where engines earn their place.
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    const ais = [0, 1, 2, 3].map((p) => new AiPlayer(p, { ...DEFAULT_AI, warAtTick: 6 * MIN }));
    let trained = 0;
    let shopAge = -1;
    const shops = (): number => [0, 1, 2, 3].filter((p) => countBuildings(w, p, WORKSHOP) > 0).length;
    while (w.tick < 22 * MIN && matchWinner(w) < 0 && (trained === 0 || shops() === 0)) {
      for (const ai of ais) {
        for (const cmd of ai.think(w)) {
          if (cmd.kind === 'train' && ENGINES.includes(cmd.unit)) trained++;
          if (cmd.kind === 'build' && cmd.building === WORKSHOP && shopAge < 0) shopAge = w.sides.age[ai.player]!;
          submitCommand(w, ai.player, cmd);
        }
      }
      step(w);
    }
    expect(shopAge).toBeGreaterThanOrEqual(1);
    expect(shops()).toBeGreaterThanOrEqual(1);
    expect(trained).toBeGreaterThanOrEqual(1);
  }, 180_000);
});
