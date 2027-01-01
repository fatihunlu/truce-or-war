/** When AIs make friendly offers (decision 0074): by difficulty and nation, and never all at once. */
import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, NATIONS, PROPOSALS, type DifficultyId } from '@truce-or-war/content';
import { createMatch, step, submitCommand, type World } from '@truce-or-war/sim';
import { DEFAULT_AI, createOpponents } from './ai.js';
import { OFFER_TURN_TICKS, firstTradeOffer, warScore, type View } from './diplomacy.js';

const MIN = 20 * 60;

interface Offer { readonly tick: number; readonly from: number; readonly to: number; readonly kind: string }

/** A match where nobody answers; every trade and alliance offer made, until `done` holds or `minutes` have passed. */
function offers(seed: number, difficulty: DifficultyId, minutes: number, nations?: readonly number[], done: (made: readonly Offer[]) => boolean = () => false): { w: World; made: Offer[] } {
  const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
  nations?.forEach((n, p) => { w.sides.nation[p] = n; });
  const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: 200 * MIN }, difficulty);
  const made: Offer[] = [];
  while (w.tick < minutes * MIN && !done(made)) {
    for (const ai of ais) {
      for (const cmd of ai.think(w)) {
        // Only their diplomacy matters here, so the match stays small and quick.
        if (cmd.kind !== 'propose') continue;
        if (cmd.proposal !== 'peace') made.push({ tick: w.tick, from: ai.player, to: cmd.target, kind: cmd.proposal });
        submitCommand(w, ai.player, cmd);
      }
    }
    step(w);
  }
  return { w, made };
}

describe('AI trade offers', () => {
  it('never come from two sides at the same time, whatever the seed', () => {
    for (const seed of [1, 2, 3, 4]) {
      // Long enough for each to ask, and for the second round to begin.
      const { made } = offers(seed, 'normal', 7);
      expect(new Set(made.map((o) => o.from)), `seed ${seed}`).toEqual(new Set([1, 2, 3]));
      for (let i = 1; i < made.length; i++) {
        const [a, b] = [made[i - 1]!, made[i]!];
        if (a.from !== b.from) expect(b.tick - a.tick, `seed ${seed}`).toBeGreaterThan(OFFER_TURN_TICKS / 2);
      }
    }
  }, 120_000);

  it('spread the first offers to the player out, even among three AIs of one nation', () => {
    for (const seed of [1, 2, 3]) {
      const { w, made } = offers(seed, 'normal', 8, [0, 1, 1, 1], (m) => new Set(m.map((o) => o.from)).size === 3);
      const first = [1, 2, 3].map((p) => made.find((o) => o.from === p)!.tick);
      first.forEach((t, i) => expect(t).toBeGreaterThanOrEqual(firstTradeOffer(w, i + 1, DIFFICULTIES.normal.tradeFromTicks)));
      const sorted = [...first].sort((a, b) => a - b);
      expect(Math.min(sorted[1]! - sorted[0]!, sorted[2]! - sorted[1]!)).toBeGreaterThan(OFFER_TURN_TICKS / 2);
    }
  }, 120_000);

  it('come sooner from an eager nation and on a harder level', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    const at = (nation: number, d: DifficultyId): number => {
      w.sides.nation[1] = nation;
      return firstTradeOffer(w, 1, DIFFICULTIES[d].tradeFromTicks);
    };
    const pace = NATIONS.map((n, i) => [n.tradePaceMilli, i] as const).sort((a, b) => a[0] - b[0]);
    const eager = pace[0]![1];
    const slow = pace[pace.length - 1]![1];
    for (const d of ['easy', 'normal', 'hard'] as const) expect(at(slow, d) - at(eager, d), d).toBeGreaterThanOrEqual(MIN);
    for (const n of [eager, slow]) {
      expect(at(n, 'hard')).toBeLessThan(at(n, 'normal'));
      expect(at(n, 'normal')).toBeLessThan(at(n, 'easy'));
    }
    // No two nations keep the same time.
    expect(new Set(NATIONS.map((n) => n.tradePaceMilli)).size).toBe(NATIONS.length);
  });

  it('leave a while between two from the same side', () => {
    const { w, made } = offers(5, 'hard', 8);
    for (const p of [1, 2, 3]) {
      const mine = made.filter((o) => o.from === p && o.kind === PROPOSALS[2]);
      expect(mine.length).toBeGreaterThan(1);
      const gap = Math.floor((DIFFICULTIES.hard.tradeGapTicks * NATIONS[w.sides.nation[p]!]!.tradePaceMilli) / 1000);
      for (let i = 1; i < mine.length; i++) expect(mine[i]!.tick - mine[i - 1]!.tick).toBeGreaterThanOrEqual(gap);
    }
  }, 120_000);
});

describe('the wish for war', () => {
  it('grows slowly after the war time, and only so far', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
    const warAtTick = 10 * MIN;
    const at = (minute: number): number => {
      w.tick = minute * MIN;
      return warScore({ c: { w, p: 1, options: { ...DEFAULT_AI, warAtTick } }, power: [100, 100], others: [0], allies: 0, trades: 0 } as unknown as View, 0);
    };
    expect(at(10)).toBe(at(0));
    expect(at(12)).toBeGreaterThan(at(10));
    expect(at(40)).toBe(at(20));
    expect(at(40) - at(0)).toBeLessThanOrEqual(15);
  });
});
