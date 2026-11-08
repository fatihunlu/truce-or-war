import { describe, expect, it } from 'vitest';
import { TECHS } from '@truce-or-war/content';
import { allied, atWar, buildingKindIndex, capitalSlot, citySlots, countBuildings, createMatch, hashState, restoreWorld, snapshotWorld, stationOf, matchWinner, step, submitCommand, victoryReason, type World } from '@truce-or-war/sim';
import { lastAnswer, pendingProposal, trading } from '@truce-or-war/sim';
import { DEFAULT_AI, AiPlayer, WAR_STAGGER_TICKS, createOpponents } from './ai.js';
import type { AiOptions } from './context.js';

const MIN = 20 * 60;

function run(seed: number, minutes: number, options: Partial<AiOptions> = {}): { w: World; log: string[] } {
  const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
  const ais = [1, 2, 3].map((p) => new AiPlayer(p, { ...DEFAULT_AI, ...options }));
  const log: string[] = [];
  while (w.tick < minutes * MIN && matchWinner(w) < 0) {
    for (const ai of ais) {
      for (const cmd of ai.think(w)) {
        submitCommand(w, ai.player, cmd);
        log.push(`${w.tick}:${ai.player}:${cmd.kind}`);
      }
    }
    step(w);
  }
  return { w, log };
}

describe('scripted opponent', () => {
  it('builds an economy, researches and reaches the Classical age within 8 minutes', () => {
    const { w } = run(1, 8);
    for (const p of [1, 2, 3]) {
      expect(w.sides.age[p], `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(countBuildings(w, p, buildingKindIndex('library')), `side ${p}`).toBeGreaterThanOrEqual(1);
      let techs = 0;
      for (let t = 0; t < TECHS.length; t++) techs += w.sides.techs[p * TECHS.length + t]!;
      expect(techs, `side ${p}`).toBeGreaterThanOrEqual(2);
      expect(w.sides.smartCitizens[p]).toBe(0); // it assigns its own citizens
    }
  });

  it('declares no war before its war time, and chooses one when strong enough', () => {
    const early = run(1, 3, { warAtTick: 4 * MIN });
    expect(early.log.some((l) => l.endsWith('declareWar'))).toBe(false);
    const { w, log } = run(1, 12, { warAtTick: 4 * MIN });
    expect(log.some((l) => l.endsWith('declareWar'))).toBe(true);
    for (const p of [1, 2, 3]) for (const q of [1, 2, 3]) if (q !== p) expect(atWar(w.sides, p, q)).toBe(false);
  }, 60_000);

  it('sets up match opponents who may fight every other side, one war time after another', () => {
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: MIN });
    expect(ais.map((a) => a.options.warAtTick)).toEqual([MIN, MIN + WAR_STAGGER_TICKS, MIN + 2 * WAR_STAGGER_TICKS]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[0, 2, 3], [0, 1, 3], [0, 1, 2]]);
  });

  it('builds a Culture Center with artists and a Police Station', () => {
    const { w } = run(1, 16, { warAtTick: 40 * MIN });
    for (const p of [1, 2, 3]) {
      expect(countBuildings(w, p, buildingKindIndex('culture_center')), `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(countBuildings(w, p, buildingKindIndex('police_station')), `side ${p}`).toBeGreaterThanOrEqual(1);
    }
  }, 60_000);

  it('expands to a second city when it can', () => {
    const { w } = run(1, 20, { warAtTick: 40 * MIN });
    expect(Math.max(...[1, 2, 3].map((p) => citySlots(w, p).length))).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it('answers an unsettled city with police upgrades or artists', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 40 * MIN });
    const play = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
        step(w);
      }
    };
    play(16 * MIN);
    const city = capitalSlot(w, 1);
    const station = stationOf(w, w.cols.city[city]!);
    expect(station).toBeGreaterThanOrEqual(0);
    expect(w.cols.policeLevel[station]).toBe(0);
    w.sides.stock.fill(3000 * 1000, 6, 12);
    w.cols.stability[city] = 40;
    w.cols.conquest[city] = 3000;
    play(MIN);
    expect(w.cols.policeLevel[station]! + w.cols.policeTimer[station]!).toBeGreaterThan(0);
  }, 60_000);

  it('continues identically after its memory and the world are saved and restored', () => {
    const { world: w } = createMatch({ seed: 4, playerCount: 4, unitsPerSide: 0 });
    const make = (): AiPlayer[] => [1, 2, 3].map((p) => new AiPlayer(p, { ...DEFAULT_AI, warAtTick: MIN }));
    const a = make();
    const play = (world: typeof w, ais: AiPlayer[], ticks: number): string[] => {
      const log: string[] = [];
      for (let i = 0; i < ticks; i++) {
        for (const ai of ais) {
          for (const cmd of ai.think(world)) {
            submitCommand(world, ai.player, cmd);
            log.push(`${world.tick}:${ai.player}:${cmd.kind}`);
          }
        }
        step(world);
      }
      return log;
    };
    play(w, a, 3 * MIN);
    const r = restoreWorld(snapshotWorld(w));
    const b = make();
    b.forEach((ai, i) => ai.loadMemory(a[i]!.saveMemory()));
    expect(b.map((ai) => ai.saveMemory())).toEqual(a.map((ai) => ai.saveMemory()));
    expect(play(r, b, 2 * MIN)).toEqual(play(w, a, 2 * MIN));
    expect(hashState(r)).toBe(hashState(w));
  }, 60_000);

  it('is deterministic: the same match gives the same commands and hash', () => {
    const a = run(3, 4);
    const b = run(3, 4);
    expect(b.log).toEqual(a.log);
    expect(hashState(b.w)).toBe(hashState(a.w));
  });

  it('ends a match against a passive side by taking its capital', () => {
    const { w } = run(2, 30);
    const winner = matchWinner(w);
    expect(winner).toBeGreaterThan(0);
    expect(victoryReason(w, winner)).toBe('capital');
  }, 60_000);
});

describe('AI diplomacy', () => {
  const W = 9;
  function setup(tick = 0): { w: World; ai: AiPlayer; play: (ticks: number) => void; offer: (proposal: 'peace' | 'alliance' | 'trade') => void; trust: (v: number) => void } {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    w.tick = tick;
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 200 * MIN });
    const play = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
        step(w);
      }
    };
    return {
      w, ai, play,
      offer: (proposal) => { submitCommand(w, 0, { kind: 'propose', units: [], target: 1, proposal }); play(25); },
      trust: (v) => { w.sides.relationScore[0 * W + 1] = v; w.sides.relationScore[1 * W + 0] = v; },
    };
  }

  it('accepts trade, and refuses it from a side it does not trust, saying why', () => {
    const a = setup();
    a.offer('trade');
    expect(trading(a.w.sides, 0, 1)).toBe(true);
    const b = setup();
    b.trust(-50);
    b.offer('trade');
    expect(trading(b.w.sides, 0, 1)).toBe(false);
    expect(lastAnswer(b.w.sides, 0, 1)?.reason).toBe('lowTrust');
  });

  it('allies only with a side it has reason to trust, and not too early', () => {
    const early = setup();
    early.trust(30);
    early.offer('alliance');
    expect(lastAnswer(early.w.sides, 0, 1)?.reason).toBe('noBenefit');
    const a = setup(6 * MIN);
    a.trust(30);
    a.offer('alliance');
    expect(allied(a.w.sides, 0, 1)).toBe(true);
    const b = setup(6 * MIN);
    b.trust(-20);
    b.offer('alliance');
    expect(lastAnswer(b.w.sides, 0, 1)?.reason).toBe('lowTrust');
    const c = setup(6 * MIN);
    c.trust(30);
    c.w.sides.killValue[1] = 50000;
    c.offer('alliance');
    expect(lastAnswer(c.w.sides, 0, 1)?.reason).toBe('tooWeak');
  });

  it('makes peace by balance of power and past behaviour', () => {
    const atWarNow = (): ReturnType<typeof setup> => {
      const s = setup();
      s.w.sides.relation[0 * W + 1] = 1;
      s.w.sides.relation[1 * W + 0] = 1;
      return s;
    };
    const even = atWarNow();
    even.offer('peace');
    expect(atWar(even.w.sides, 0, 1)).toBe(false);
    const winning = atWarNow();
    winning.w.sides.killValue[1] = 50000;
    winning.offer('peace');
    expect(atWar(winning.w.sides, 0, 1)).toBe(true);
    expect(lastAnswer(winning.w.sides, 0, 1)?.reason).toBe('tooStrong');
    const betrayed = atWarNow();
    betrayed.trust(-90);
    betrayed.offer('peace');
    expect(lastAnswer(betrayed.w.sides, 0, 1)?.reason).toBe('lowTrust');
  });

  it('asks for peace when it is losing', () => {
    const s = setup();
    s.w.sides.relation[0 * W + 1] = 1;
    s.w.sides.relation[1 * W + 0] = 1;
    s.w.sides.killValue[0] = 50000;
    s.play(25);
    expect(pendingProposal(s.w.sides, 1, 0)).toBe('peace');
  });

  it('offers trade once the match is under way', () => {
    const s = setup(2 * MIN);
    s.play(25);
    expect(pendingProposal(s.w.sides, 1, 0)).toBe('trade');
  });

  it('does not declare war on an ally', () => {
    const s = setup(6 * MIN);
    s.trust(30);
    s.offer('alliance');
    const ai = new AiPlayer(1, { ...DEFAULT_AI, enemies: [0], warAtTick: 0, waveMin: 0 });
    for (let i = 0; i < 1300; i++) {
      for (const cmd of ai.think(s.w)) submitCommand(s.w, 1, cmd);
      step(s.w);
    }
    expect(atWar(s.w.sides, 0, 1)).toBe(false);
  }, 60_000);

  it('prefers not to attack a trade partner it trusts', () => {
    const declares = (trust: number): boolean => {
      const { world: w } = createMatch({ seed: 2, playerCount: 2, unitsPerSide: 0 });
      const ai = new AiPlayer(1, { ...DEFAULT_AI, enemies: [0], warAtTick: 0, waveMin: 0 });
      w.sides.relationScore[0 * W + 1] = trust;
      w.sides.relationScore[1 * W + 0] = trust;
      for (let i = 0; i < 700; i++) {
        for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
        step(w);
      }
      return atWar(w.sides, 0, 1);
    };
    expect(declares(0)).toBe(true);
    expect(declares(60)).toBe(false);
  }, 60_000);
});
