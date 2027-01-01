/** The AI and the counts to victory: its own Great Work, and what it does about another side's (decision 0092). */
import { describe, expect, it } from 'vitest';
import { AGES, BUILDING_KINDS, GREAT_WORK_CHOICES, GREAT_WORK_KIND, RESOURCES, RESOURCE_COUNT, VICTORY, unitKindIndex, type ResourceId } from '@truce-or-war/content';
import {
  C_COMPLETE, FX_ONE, ORDER_ATTACK_MOVE, RELATION_ALLIANCE, RELATION_WAR, RELATION_WIDTH, allied, assignWork, atWar, buildingKindIndex, capitalSlot, captureCity, countBuildings, createMatch, entityAlive, handleOf, idleCitizens, matchWinner, removeBuilding, slotOf, spawnBuilding, spawnUnit, step, submitCommand, unitSpeed, victoryReason, type World,
} from '@truce-or-war/sim';
import type { Command } from '@truce-or-war/protocol';
import { AiPlayer, DEFAULT_AI } from './ai.js';
import type { Ctx } from './context.js';
import { laborManager } from './economy.js';
import { SITE_WAIT_TICKS, STORM_TICKS, countdowns, greatWorkPick, greatWorkReserve, hostileCounts, readyForGreatWork, rivalWorkUnderWay, wantsGreatWork } from './great-work.js';
import { MIN } from './testing.js';

const MILLI = 1000;
const LAST = AGES.length - 1;
const SECOND = 20;
const SIDES = RELATION_WIDTH;

interface Options {
  readonly players?: number;
  readonly victories?: readonly string[];
  readonly seed?: number;
}
function match({ players = 2, victories, seed = 3 }: Options = {}): World {
  const { world: w } = createMatch({ seed, playerCount: players, unitsPerSide: 0, ...(victories ? { victories } : {}) });
  for (let p = 0; p < players; p++) {
    w.sides.age[p] = LAST;
    w.sides.popCap[p] = 120;
  }
  return w;
}
const stock = (w: World, p: number, amount: number, over: Partial<Record<ResourceId, number>> = {}): void => {
  RESOURCES.forEach((id, r) => (w.sides.stock[p * RESOURCE_COUNT + r] = (over[id] ?? amount) * MILLI));
};
const relate = (w: World, a: number, b: number, state: number): void => {
  w.sides.relation[a * SIDES + b] = state;
  w.sides.relation[b * SIDES + a] = state;
};
/** A finished Great Work beside the capital of `p`, which has stood for `run` ticks. */
function finished(w: World, p: number, run = 0, complete = true): number {
  const city = capitalSlot(w, p);
  const below = w.cols.tileY[city]! * 2 < w.map.height;
  const h = spawnBuilding(w, p, GREAT_WORK_KIND, w.cols.tileX[city]!, w.cols.tileY[city]! + (below ? 7 : -7), { complete, city: handleOf(w.entities, city) });
  w.cols.greatWork[slotOf(h)] = 1;
  w.cols.holdTicks[slotOf(h)] = run;
  return h;
}
/** Soldiers of `p` beside its capital. */
function army(w: World, p: number, kinds: Readonly<Record<string, number>>): number[] {
  const city = capitalSlot(w, p);
  const out: number[] = [];
  const side = w.cols.tileY[city]! * 2 < w.map.height ? 1 : -1;
  for (const [id, n] of Object.entries(kinds)) {
    for (let i = 0; i < n; i++, out.length) {
      const k = out.length;
      out.push(spawnUnit(w, { owner: p, kind: unitKindIndex(id), speed: unitSpeed(w, p, unitKindIndex(id)), x: (w.cols.tileX[city]! - 3 + (k % 10)) * FX_ONE, y: (w.cols.tileY[city]! + 2 + side * (12 + Math.floor(k / 10))) * FX_ONE }));
    }
  }
  return out;
}
/** Lets the AI of side 1 play alone for up to `ticks`, or until `done`. Its orders, with their ticks. */
function play(w: World, ticks: number, done: () => boolean = () => false, warAtTick = 200 * MIN): string[] {
  const ai = new AiPlayer(1, { ...DEFAULT_AI, enemies: Array.from({ length: w.playerCount }, (_, q) => q).filter((q) => q !== 1), warAtTick });
  const log: string[] = [];
  for (let i = 0; i < ticks && matchWinner(w) < 0 && !done(); i++) {
    for (const cmd of ai.think(w)) {
      submitCommand(w, 1, cmd);
      log.push(cmd.kind);
    }
    step(w);
  }
  return log;
}
const tilesFrom = (w: World, unit: number, building: number): number => {
  const [u, b] = [slotOf(unit), slotOf(building)];
  return Math.hypot(w.cols.posX[u]! - w.cols.posX[b]!, w.cols.posY[u]! - w.cols.posY[b]!) / FX_ONE;
};

describe('counts to victory as the AI reads them', () => {
  it('lists those that can still end the match, the soonest first', () => {
    const w = match({ players: 4 });
    finished(w, 2, 100);
    finished(w, 3, 900);
    expect(countdowns(w).map((x) => [x.holder, x.left])).toEqual([[3, VICTORY.greatWorkHoldTicks - 900], [2, VICTORY.greatWorkHoldTicks - 100]]);
    // Its own does not have to be stopped, nor that of a side it may not fight.
    const seen = (p: number, enemies: number[]): number[] => hostileCounts({ w, p, options: { ...DEFAULT_AI, enemies } }).map((x) => x.holder);
    expect(seen(3, [0, 1, 2])).toEqual([2]);
    expect(seen(1, [0, 2])).toEqual([2]);
    w.tick = VICTORY.timeLimitTicks - VICTORY.greatWorkHoldTicks + 500;
    expect(countdowns(w).map((x) => x.holder)).toEqual([3]);
  });

  it('counts a Great Work only in a match played for Culture, a captured capital only in one played for Conquest', () => {
    for (const victories of [['conquest'], ['culture']]) {
      const w = match({ players: 3, victories });
      finished(w, 2);
      captureCity(w, capitalSlot(w, 0), 1);
      expect(countdowns(w).map((x) => (x.work ? 'culture' : 'conquest'))).toEqual(victories);
    }
  });
});

describe('the AI and its own Great Work', () => {
  it('saves Culture and Faith for one in the last age, and the materials once it has them', () => {
    const w = match();
    const price = RESOURCES.map((id) => BUILDING_KINDS[GREAT_WORK_KIND]!.cost[id] ?? 0);
    const only = RESOURCES.map((id, r) => (id === 'culture' || id === 'faith' ? price[r]! : 0));
    stock(w, 1, 100);
    expect(greatWorkReserve(w, 1)).toEqual(only);
    stock(w, 1, 100, { culture: BUILDING_KINDS[GREAT_WORK_KIND]!.cost.culture!, faith: BUILDING_KINDS[GREAT_WORK_KIND]!.cost.faith! });
    expect(readyForGreatWork(w, 1)).toBe(true);
    expect(greatWorkReserve(w, 1)).toEqual(price);
    w.sides.age[1] = LAST - 1;
    expect(greatWorkReserve(w, 1)).toBeNull();
    w.sides.age[1] = LAST;
    finished(w, 1);
    expect(greatWorkReserve(w, 1)).toBeNull();
  });

  it('wants none when the match is not played for Culture, or too little of it is left', () => {
    expect(wantsGreatWork(match({ victories: ['conquest'] }), 1)).toBe(false);
    const w = match();
    expect(wantsGreatWork(w, 1)).toBe(true);
    w.tick = VICTORY.timeLimitTicks - VICTORY.greatWorkHoldTicks - MIN;
    expect(wantsGreatWork(w, 1)).toBe(false);
  });

  it("takes one of its nation's three by the match's seed", () => {
    const picks = Array.from({ length: 60 }, (_, seed) => greatWorkPick({ seed } as World, 1));
    expect(new Set(picks).size).toBe(GREAT_WORK_CHOICES);
    expect(picks).toEqual(Array.from({ length: 60 }, (_, seed) => greatWorkPick({ seed } as World, 1)));
  });

  it('builds it, keeps its soldiers by it, and wins with it when nobody comes', () => {
    const w = match();
    stock(w, 1, 5000);
    const men = army(w, 1, { musketeer: 12 });
    const log = play(w, 9 * MIN);
    expect(log.filter((k) => k === 'build').length).toBeGreaterThan(0);
    expect(matchWinner(w)).toBe(1);
    expect(victoryReason(w, 1)).toBe('culture');
    let work = 0;
    for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.greatWork[s] !== 0) work = handleOf(w.entities, s);
    expect(w.cols.mask[slotOf(work)]! & C_COMPLETE).not.toBe(0);
    expect(w.cols.greatWork[slotOf(work)]).toBe(greatWorkPick(w, 1) + 1);
    const near = men.filter((h) => entityAlive(w, h) && tilesFrom(w, h, work) < 18);
    expect(near.length).toBeGreaterThan(8);
  }, 60_000);

  it("waits with its own while another side's is under way, but not for ever for one that is never finished", () => {
    const w = match();
    const memory = { rivalSites: new Map<number, number>() };
    expect(rivalWorkUnderWay(w, 1, memory)).toBe(false);
    const site = finished(w, 0, 0, false);
    expect(rivalWorkUnderWay(w, 1, memory)).toBe(true);
    expect(rivalWorkUnderWay(w, 0, { rivalSites: new Map() })).toBe(false);
    w.tick += SITE_WAIT_TICKS;
    expect(rivalWorkUnderWay(w, 1, memory)).toBe(false);
    w.cols.mask[slotOf(site)] = w.cols.mask[slotOf(site)]! | C_COMPLETE;
    expect(rivalWorkUnderWay(w, 1, memory)).toBe(true);
    // The materials are free for the army meanwhile.
    stock(w, 1, 5000);
    expect(greatWorkReserve(w, 1, true)).toEqual(RESOURCES.map((id) => (id === 'culture' || id === 'faith' ? BUILDING_KINDS[GREAT_WORK_KIND]!.cost[id]! : 0)));
  });

  it('sends workers to the material it still lacks', () => {
    const w = match();
    const city = capitalSlot(w, 1);
    const near = (id: string, dx: number): number => spawnBuilding(w, 1, buildingKindIndex(id), w.cols.tileX[city]! + dx, w.cols.tileY[city]! - 6, { complete: true, city: handleOf(w.entities, city) });
    const others = idleCitizens(w, 1);
    const mine = near('mine', -4);
    const camp = near('woodcutter_camp', 3);
    const men = Array.from({ length: 3 }, (_, i) => spawnUnit(w, { owner: 1, kind: unitKindIndex('citizen'), speed: unitSpeed(w, 1, unitKindIndex('citizen')), x: (w.cols.tileX[city]! - 4 + i) * FX_ONE, y: (w.cols.tileY[city]! - 8) * FX_ONE }));
    assignWork(w, men.map(slotOf), mine);
    const orders = (reserve: readonly number[]): Command[] => {
      const out: Command[] = [];
      laborManager({ w, p: 1, options: DEFAULT_AI, out, used: new Set(others), unsettled: [], saving: true, reserve } as unknown as Ctx);
      return out.filter((o) => o.kind === 'work' && o.target === camp && o.units.some((h) => men.includes(h)));
    };
    // Every citizen has work, there is Metal to spare, and Timber is a little short of the price.
    const cost = BUILDING_KINDS[GREAT_WORK_KIND]!.cost;
    stock(w, 1, 2000, { timber: cost.timber! - 50 });
    expect(orders(greatWorkReserve(w, 1)!)).toHaveLength(1);
    stock(w, 1, 2000, { timber: cost.timber! });
    expect(orders(greatWorkReserve(w, 1)!)).toHaveLength(0);
  });

  it('begins its own once the other one is gone', () => {
    const w = match();
    stock(w, 1, 5000);
    const other = finished(w, 0);
    play(w, 40 * SECOND);
    expect(countBuildings(w, 1, GREAT_WORK_KIND)).toBe(0);
    removeBuilding(w, other);
    play(w, 40 * SECOND, () => countBuildings(w, 1, GREAT_WORK_KIND) > 0);
    expect(countBuildings(w, 1, GREAT_WORK_KIND)).toBe(1);
  }, 60_000);

  it('builds none in a match without Culture', () => {
    const w = match({ victories: ['conquest'] });
    stock(w, 1, 5000);
    play(w, 3 * MIN);
    expect(countBuildings(w, 1, GREAT_WORK_KIND)).toBe(0);
  }, 60_000);
});

describe("the AI and another side's count", () => {
  const COLUMN = { musketeer: 14, heavy_cavalry: 8, siege_cannon: 3 };

  it('ends the alliance, declares war and brings the Great Work down in time', () => {
    const w = match();
    relate(w, 0, 1, RELATION_ALLIANCE);
    expect(allied(w.sides, 0, 1)).toBe(true);
    army(w, 1, COLUMN);
    const work = finished(w, 0);
    const log = play(w, VICTORY.greatWorkHoldTicks + 100, () => !entityAlive(w, work));
    expect(log).toContain('breakAlliance');
    expect(log).toContain('declareWar');
    expect(entityAlive(w, work)).toBe(false);
    expect(matchWinner(w)).toBe(-1);
  }, 60_000);

  it('ends the alliance as soon as one is begun, and goes to war only once it stands', () => {
    const w = match();
    relate(w, 0, 1, RELATION_ALLIANCE);
    army(w, 1, COLUMN);
    finished(w, 0, 0, false);
    const log = play(w, 90 * SECOND);
    expect(log.filter((k) => k === 'breakAlliance')).toHaveLength(1);
    expect(log).not.toContain('declareWar');
    expect(allied(w.sides, 0, 1)).toBe(false);
    // Nobody allies with a side that means to win alone.
    submitCommand(w, 0, { kind: 'propose', units: [], target: 1, proposal: 'alliance' });
    play(w, 10 * SECOND);
    expect(allied(w.sides, 0, 1)).toBe(false);
  }, 60_000);

  it('stays at peace without an army to send', () => {
    const w = match();
    finished(w, 0);
    expect(play(w, MIN)).not.toContain('declareWar');
  }, 60_000);

  it('gathers at the edge of its land, then leaves in time to arrive together, engines and riders alike', () => {
    const w = match();
    relate(w, 0, 1, RELATION_WAR);
    const men = army(w, 1, COLUMN);
    const work = finished(w, 0);
    const nearest = (units: readonly number[]): number => Math.min(...units.filter((h) => entityAlive(w, h)).map((h) => tilesFrom(w, h, work)));
    const from = nearest(men);
    // The foot, the riders, the engines, in the order of the column: when the first of each comes within 20 tiles.
    const kinds = [men.slice(0, 14), men.slice(14, 22), men.slice(22)];
    const came = [0, 0, 0];
    let closest = from;
    play(w, VICTORY.greatWorkHoldTicks, () => {
      const left = VICTORY.greatWorkHoldTicks - w.cols.holdTicks[slotOf(work)]!;
      if (left > STORM_TICKS + 100 * SECOND) closest = Math.min(closest, nearest(men));
      kinds.forEach((units, k) => (came[k] ||= nearest(units) <= 20 ? left : 0));
      return !entityAlive(w, work);
    });
    expect(closest).toBeLessThan(from);
    expect(closest).toBeGreaterThan(30);
    expect(Math.max(...came) - Math.min(...came)).toBeLessThan(15 * SECOND);
    expect(entityAlive(w, work)).toBe(false);
  }, 60_000);

  it('marches on a captured capital as well', () => {
    const w = match({ players: 3, seed: 5 });
    const capital = capitalSlot(w, 2);
    captureCity(w, capital, 0);
    army(w, 1, COLUMN);
    const goal = [w.cols.posX[capital]!, w.cols.posY[capital]!];
    const marching = (): boolean => {
      for (let s = 0; s < w.entities.highWater; s++) {
        if (w.entities.alive[s] === 1 && w.cols.owner[s] === 1 && w.cols.order[s] === ORDER_ATTACK_MOVE && Math.abs(w.cols.destX[s]! - goal[0]!) < 12 * FX_ONE && Math.abs(w.cols.destY[s]! - goal[1]!) < 12 * FX_ONE) return true;
      }
      return false;
    };
    const log = play(w, VICTORY.capitalHoldTicks, marching);
    expect(log).toContain('declareWar');
    expect(atWar(w.sides, 0, 1)).toBe(true);
    expect(marching()).toBe(true);
  }, 60_000);

  it('turns on the first to win alone, and makes peace with everyone else until then', () => {
    // Sides 0 and 2 both count, 0 first; side 1 is at war with 2 and with 3, who has no count.
    const w = match({ players: 4 });
    relate(w, 1, 2, RELATION_WAR);
    relate(w, 1, 3, RELATION_WAR);
    army(w, 1, COLUMN);
    finished(w, 0, MIN);
    finished(w, 2);
    const offers = new Set<number>();
    const ai = new AiPlayer(1, { ...DEFAULT_AI, enemies: [0, 2, 3], warAtTick: 0 });
    for (let i = 0; i < MIN; i++) {
      for (const cmd of ai.think(w)) {
        expect(cmd.kind === 'declareWar' && cmd.target !== 0).toBe(false);
        if (cmd.kind === 'propose' && cmd.proposal === 'peace') {
          offers.add(cmd.target!);
          submitCommand(w, cmd.target!, { kind: 'respondProposal', units: [], target: 1, accept: true });
        }
        submitCommand(w, 1, cmd);
      }
      step(w);
    }
    expect([...offers].sort()).toEqual([2, 3]);
    expect([0, 2, 3].map((q) => atWar(w.sides, 1, q))).toEqual([true, false, false]);
  }, 60_000);

  it('makes peace when asked while another side is about to win, but not with that side', () => {
    for (const [asker, count, accepted] of [[2, 0, true], [0, 0, false], [2, 1, false]] as const) {
      const w = match({ players: 3 });
      relate(w, 1, asker, RELATION_WAR);
      // Far ahead of the others, it would refuse at any other time.
      w.sides.killValue[1] = 50_000;
      finished(w, count);
      submitCommand(w, asker, { kind: 'propose', units: [], target: 1, proposal: 'peace' });
      play(w, 10 * SECOND);
      expect(atWar(w.sides, 1, asker), `${asker} asks while ${count} counts`).toBe(!accepted);
    }
  }, 60_000);
});
