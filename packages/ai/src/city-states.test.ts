import { describe, expect, it } from 'vitest';
import { CITY_STATE, RESOURCE_COUNT, STABILITY, UNIT_KINDS, cityStateIndex, resourceIndex } from '@truce-or-war/content';
import { TICK_RATE, type Command, type MatchSetup } from '@truce-or-war/protocol';
import { C_UNIT, MILLI, RELATION_WIDTH, atWar, captureCity, checkAdvance, createMatch, despawn, handleOf, limitedCities, isFreeState, standingWith, stateCitySlot, stateTie, step, stepN, submitCommand, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';
import type { AiOptions } from './context.js';
import { MIN, playUntil } from './testing.js';

/** The showcase: an army with engines before the nearest city-state, the others found, everyone in the Medieval Age. */
const SETUP: MatchSetup = { seed: 1, playerCount: 4, unitsPerSide: 0, map: 'heartland', scenario: 'citystates', cityStates: 1 };
const FIRST = 5;

function showcase(options: Partial<AiOptions> = {}): { w: World; ai: AiPlayer; near: number } {
  const { world: w } = createMatch(SETUP);
  step(w);
  const start = w.terrain.starts[0]!;
  const d = (i: number): number => (w.stateSites[i]!.x - start.x) ** 2 + (w.stateSites[i]!.y - start.y) ** 2;
  const near = FIRST + w.stateSites.map((_, i) => i).sort((a, b) => d(a) - d(b))[0]!;
  return { w, ai: new AiPlayer(0, { ...DEFAULT_AI, enemies: [1, 2, 3], warAtTick: 60 * MIN, stateFromTicks: 0, stateFriends: 0, ...options }), near };
}

/** One think, whatever tick it falls on. */
function think(w: World, ai: AiPlayer): Command[] {
  for (;;) {
    const out = ai.think(w);
    if (out.length > 0 || w.tick % DEFAULT_AI.thinkEveryTicks === 0) return out;
    step(w);
  }
}

const storms = (out: readonly Command[]): Command[] => out.filter((c) => (c.kind === 'declareWar' && c.target >= FIRST) || c.kind === 'attackMove');

function soldiers(w: World, unitClass?: string): number[] {
  const out: number[] = [];
  for (let s = 0; s < w.entities.highWater; s++) {
    const k = UNIT_KINDS[w.cols.kind[s]!];
    if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === 0 && k?.role === 'military' && (!unitClass || k.unitClass === unitClass)) out.push(handleOf(w.entities, s));
  }
  return out;
}

describe('AI: a city-state by storm (decision 0093)', () => {
  it('declares war on the one near it and marches at once, when its army is a match for the guards', () => {
    const { w, ai, near } = showcase();
    const [war, march] = storms(think(w, ai));
    expect(war).toMatchObject({ kind: 'declareWar', target: near });
    const city = stateCitySlot(w, near);
    expect(march).toMatchObject({ kind: 'attackMove', x: w.cols.posX[city], y: w.cols.posY[city] });
    expect(march!.units).toHaveLength(soldiers(w).length);
  });

  it('waits for its level\'s time, for enough soldiers and for engines', () => {
    const early = showcase({ stateFromTicks: 10 * MIN });
    expect(storms(think(early.w, early.ai))).toEqual([]);
    const few = showcase();
    for (const h of soldiers(few.w, 'infantry').slice(0, 10)) despawn(few.w, h);
    expect(storms(think(few.w, few.ai))).toEqual([]);
    const bare = showcase();
    for (const h of soldiers(bare.w, 'siege').slice(0, 2)) despawn(bare.w, h);
    expect(storms(think(bare.w, bare.ai))).toEqual([]);
  });

  it('asks for a larger army after a storm that failed, and remembers it in a saved game', () => {
    const { w, ai } = showcase();
    const next = new AiPlayer(0, ai.options);
    // As many soldiers as the guards ask for once, but not a second time.
    for (const h of soldiers(w, 'infantry').slice(0, 3)) despawn(w, h);
    expect(storms(think(w, ai)).length).toBeGreaterThan(0);
    next.loadMemory(ai.saveMemory());
    expect(next.saveMemory()).toEqual(ai.saveMemory());
    // The orders were never given, so the army still stands there; only the memory of the wave is cleared.
    const later = new AiPlayer(0, ai.options);
    later.loadMemory([-1, ...ai.saveMemory().slice(1)]);
    expect(storms(think(w, later))).toEqual([]);
  });

  it('leaves one alone that lies nearer to another side', () => {
    const { w, ai, near } = showcase();
    // The only free one left is far away: the others are held by side 1.
    for (let side = FIRST; side < FIRST + w.stateCount; side++) if (side === near) w.cols.owner[stateCitySlot(w, side)] = 1;
    expect(storms(think(w, ai)).filter((c) => c.kind === 'declareWar')).toEqual([]);
  });

  it('takes it, and the city does not count toward its city limit', () => {
    const { w, ai, near } = showcase();
    playUntil(w, [ai], 6, () => !isFreeState(w, near));
    expect(w.cols.owner[stateCitySlot(w, near)]).toBe(0);
    expect(limitedCities(w, 0)).toBe(1);
  }, 60_000);
});

describe('AI: after a storm (decision 0093)', () => {
  it('goes on saving for the next age while the city it took settles, but not in a revolt', () => {
    const { w, ai, near } = showcase({ stateFriends: 3, stateFromTicks: 60 * MIN });
    const city = stateCitySlot(w, near);
    captureCity(w, city, 0);
    // Only Knowledge is missing for the next age, and a friend in Samarkand brings some.
    w.sides.techs.fill(1);
    w.sides.stock.fill(5000 * MILLI);
    w.sides.stock[resourceIndex('knowledge')] = 0;
    const learned = near === FIRST ? FIRST + 1 : FIRST;
    w.sides.cityState[learned] = cityStateIndex('samarkand') + 1;
    w.sides.relationScore[learned] = 100;
    expect(checkAdvance(w, 0)).toBe('age.cannotAfford');
    // While it saves it sends no gifts.
    const gives = (conquest: number, stability: number): boolean => {
      w.cols.conquest[city] = conquest;
      w.cols.stability[city] = stability;
      return new AiPlayer(0, ai.options).think(w).some((c) => c.kind === 'sendGift');
    };
    while (w.tick % DEFAULT_AI.thinkEveryTicks !== 0) step(w);
    w.sides.stock[resourceIndex('knowledge')] = 0;
    expect(gives(STABILITY.conquestTicks, STABILITY.capturedStart)).toBe(false);
    expect(gives(STABILITY.conquestTicks, STABILITY.revoltBelow - 1)).toBe(true);
    expect(gives(0, STABILITY.capturedStart)).toBe(true);
    expect(gives(0, STABILITY.calmAt)).toBe(false);
  });

  it('begins no war of its own choosing while it is at war with a city-state or settling one', () => {
    const { w, ai, near } = showcase({ warAtTick: 0, stateFromTicks: 60 * MIN });
    // Far stronger than anyone else, and trusted by none.
    for (let r = 0; r < RESOURCE_COUNT; r++) w.sides.earned[r] = 200_000 * MILLI;
    for (let q = 1; q < w.playerCount; q++) w.sides.relationScore[q] = w.sides.relationScore[q * RELATION_WIDTH] = -30;
    const city = stateCitySlot(w, near);
    const attacks = (): boolean => {
      for (let i = 0; i < 700; i++) {
        if (new AiPlayer(0, ai.options).think(w).some((c) => c.kind === 'declareWar' && c.target < w.playerCount)) return true;
        w.tick++;
      }
      return false;
    };
    expect(attacks()).toBe(true);
    submitCommand(w, 0, { kind: 'declareWar', units: [], target: near });
    stepN(w, 3);
    expect(atWar(w.sides, 0, near)).toBe(true);
    expect(attacks()).toBe(false);
    captureCity(w, city, 0);
    stepN(w, 2 * TICK_RATE);
    expect(atWar(w.sides, 0, near)).toBe(false); // the war is over, the city still uneasy
    expect(w.cols.conquest[city]).toBeGreaterThan(0);
    expect(attacks()).toBe(false);
    w.cols.conquest[city] = 0;
    expect(attacks()).toBe(true);
  });
});

describe('AI: friends among the city-states (decision 0093)', () => {
  it('makes as many as its level seeks, with gifts, and then stops', () => {
    const { w, ai } = showcase({ stateFriends: 2, stateFromTicks: 60 * MIN });
    w.sides.stock.fill(5000 * MILLI);
    const friends = (): number => Array.from({ length: w.stateCount }, (_, i) => stateTie(w, 0, FIRST + i)).filter((t) => t === 'friend').length;
    const log = playUntil(w, [ai], 3, () => friends() >= 2);
    expect(friends()).toBe(2);
    expect(log.filter((l) => l.endsWith('sendGift')).length).toBeLessThanOrEqual(8);
    for (let i = 0; i < w.stateCount; i++) expect(standingWith(w, 0, FIRST + i)).toBeLessThan(CITY_STATE.friendAt + 2 * CITY_STATE.giftStanding);
  }, 60_000);

  it('sends nothing it cannot spare, and nothing to the city it means to take', () => {
    const poor = showcase({ stateFriends: 3, stateFromTicks: 60 * MIN });
    poor.w.sides.stock.fill(200 * MILLI);
    expect(think(poor.w, poor.ai).filter((c) => c.kind === 'sendGift')).toEqual([]);

    const { w, ai, near } = showcase({ stateFriends: 4 });
    for (const h of soldiers(w, 'siege')) despawn(w, h); // it prepares, but cannot storm yet
    const given = new Set<number>();
    for (let i = 0; i < 40; i++) {
      for (const cmd of think(w, ai)) {
        if (cmd.kind === 'sendGift') given.add(cmd.target);
        submitCommand(w, 0, cmd);
      }
      step(w);
    }
    expect(given.size).toBeGreaterThan(0);
    expect(given.has(near)).toBe(false);
  });
});
