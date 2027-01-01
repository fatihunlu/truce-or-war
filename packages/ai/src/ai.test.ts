import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, DIPLOMACY, RESOURCES, TECHS, UNIT_KINDS, resourceIndex, type DifficultyId } from '@truce-or-war/content';
import { C_UNIT, ReplayRecorder, ageOf, allied, handleOf, popCap, atWar, buildingKindIndex, checkAdvance, spawnBuilding, verifyReplay, capitalSlot, countBuildings, createMatch, hashState, restoreWorld, snapshotWorld, stationOf, step, submitCommand, type World } from '@truce-or-war/sim';
import { RELATION_WIDTH, lastAnswer, pendingProposal, regionAt, regionSize, trading } from '@truce-or-war/sim';
import { DEFAULT_AI, AiPlayer, WAR_STAGGER_TICKS, createOpponents, withDifficulty } from './ai.js';
import { OFFER_TURN_TICKS, firstTradeOffer } from './diplomacy.js';
import { overseas } from './naval.js';
import type { Ctx } from './context.js';
import { MIN, run } from './testing.js';

describe('scripted opponent', () => {
  it('sets up match opponents who may fight every other side, one war time after another', () => {
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: MIN });
    expect(ais.map((a) => a.options.warAtTick)).toEqual([MIN, MIN + WAR_STAGGER_TICKS, MIN + 2 * WAR_STAGGER_TICKS]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[0, 2, 3], [0, 1, 3], [0, 1, 2]]);
  });

  it('never picks a teammate as an enemy', () => {
    const ais = createOpponents([1, 2, 3], 4, DEFAULT_AI, 'normal', [0, 0, 1, 1]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[2, 3], [0, 1], [0, 1]]);
  });

  it('goes on with its opening when a building of it has nowhere to stand (regression: idle all match)', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
    const camp = buildingKindIndex('woodcutter_camp');
    // No forest anywhere, so no Woodcutter Camp, the opening's second building; Timber enough for the rest.
    w.terrain.tiles.fill(0);
    w.sides.stock[RESOURCES.length + resourceIndex('timber')] = 5_000_000;
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 40 * MIN });
    while (w.tick < 5 * MIN && countBuildings(w, 1, buildingKindIndex('library')) === 0) {
      for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
      step(w);
    }
    expect(countBuildings(w, 1, camp)).toBe(0);
    expect(countBuildings(w, 1, buildingKindIndex('library'))).toBe(1);
  }, 60_000);

  it('does not take a gap between its own buildings for an island (regression)', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
    const home = capitalSlot(w, 1);
    const ctx = { w, p: 1, home, options: { ...DEFAULT_AI, enemies: [0] } } as unknown as Ctx;
    expect(overseas(ctx)).toBe(false);
    // Towers all along the city centre, one tile off: the ring between them is a pocket of its own.
    const [x0, y0] = [w.cols.tileX[home]! - 3, w.cols.tileY[home]! - 3];
    const tower = buildingKindIndex('tower');
    const spots = [0, 2, 4, 6, 8].flatMap((i) => [[x0 + i, y0], [x0 + 9, y0 + i], [x0 + 1 + i, y0 + 9], [x0, y0 + 1 + i]] as const);
    for (const [x, y] of spots) spawnBuilding(w, 1, tower, x, y, { complete: true });
    step(w);
    expect(regionSize(w.nav.grid, regionAt(w.nav.grid, x0 + 2, y0 + 2))).toBeLessThan(30);
    expect(overseas(ctx)).toBe(false);
  });

  it('does not wait for an age whose price it cannot earn: without a University it builds one', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    const cap = capitalSlot(w, 1);
    const university = buildingKindIndex('university');
    // The Medieval age is open to it and only Knowledge is missing, with nobody making any.
    w.sides.age[1] = 1;
    for (const id of ['drill', 'census', 'irrigation', 'lumber_trade', 'horse_breeding']) w.sides.techs[TECHS.length + TECHS.findIndex((k) => k.id === id)] = 1;
    for (let r = 0; r < 6; r++) w.sides.stock[6 + r] = r === resourceIndex('knowledge') ? 0 : 5_000_000;
    expect(ageOf(w, 1)).toBe(1);
    expect(checkAdvance(w, 1)).toBe('age.cannotAfford');
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 40 * MIN });
    while (w.tick < 8 * MIN && countBuildings(w, 1, university) === 0) {
      for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
      step(w);
    }
    expect(cap).toBeGreaterThanOrEqual(0);
    expect(countBuildings(w, 1, university)).toBe(1);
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

});

describe('AI diplomacy', () => {
  const W = RELATION_WIDTH;
  function setup(tick = 0, playerCount = 4): { w: World; ai: AiPlayer; play: (ticks: number) => void; offer: (proposal: 'peace' | 'alliance' | 'trade') => void; trust: (v: number) => void } {
    const { world: w } = createMatch({ seed: 1, playerCount, unitsPerSide: 0 });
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

  /** By now the slowest nation offers trade on Normal. */
  const LATE = 7 * MIN;
  /** Plays up to `ticks`, until side 1 has a trade offer out to the player. */
  const pendingIn = (s: ReturnType<typeof setup>, ticks: number): boolean => {
    for (let i = 0; i < ticks; i += 20) {
      s.play(20);
      if (pendingProposal(s.w.sides, 1, 0) === 'trade') return true;
    }
    return false;
  };

  it('offers trade once its time has come, not before', () => {
    const early = setup(0, 2);
    const first = firstTradeOffer(early.w, 1, DEFAULT_AI.tradeFromTicks);
    expect(pendingIn(early, first - 20)).toBe(false);
    expect(pendingIn(early, 2 * 2 * OFFER_TURN_TICKS)).toBe(true);
  }, 60_000);

  describe('after a refused offer', () => {
    const decline = (s: ReturnType<typeof setup>): void => {
      submitCommand(s.w, 0, { kind: 'respondProposal', units: [], target: 1, accept: false });
      s.play(25);
    };

    it('does not ask again when the cooldown ends, only after a longer wait', () => {
      const s = setup(LATE, 2);
      expect(pendingIn(s, 2 * OFFER_TURN_TICKS)).toBe(true);
      decline(s);
      expect(pendingIn(s, 2 * MIN)).toBe(false); // well past the 60 s cooldown
      expect(pendingIn(s, 4 * MIN)).toBe(true);
    }, 60_000);

    it('waits longer after each refusal in a row', () => {
      const s = setup(LATE, 2);
      expect(pendingIn(s, 2 * OFFER_TURN_TICKS)).toBe(true);
      decline(s);
      expect(pendingIn(s, 6 * MIN)).toBe(true);
      decline(s);
      expect(pendingIn(s, 5 * MIN)).toBe(false); // the second wait is at least 6 minutes
    }, 60_000);

    it('takes silence as a refusal', () => {
      const s = setup(LATE, 2);
      expect(pendingIn(s, 2 * OFFER_TURN_TICKS)).toBe(true);
      s.play(DIPLOMACY.proposalTicks + 40);
      expect(pendingIn(s, 2 * MIN)).toBe(false);
    }, 60_000);

    it('carries what it learned through a saved game', () => {
      const s = setup(LATE, 2);
      expect(pendingIn(s, 2 * OFFER_TURN_TICKS)).toBe(true);
      decline(s);
      const copy = new AiPlayer(1, s.ai.options);
      copy.loadMemory(s.ai.saveMemory());
      expect(copy.saveMemory()).toEqual(s.ai.saveMemory());
    }, 60_000);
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

describe('difficulty', () => {
  const LEVELS = Object.keys(DIFFICULTIES) as DifficultyId[];

  it('uses one AI, differing only in decision frequency, scouts, army size, income and what it does about city-states', () => {
    const [easy, normal, hard, expert] = LEVELS.map((d) => withDifficulty(DEFAULT_AI, d));
    // Weakest first, and every level is a step up from the one before (decision 0089).
    expect(LEVELS).toEqual(['easy', 'normal', 'hard', 'expert']);
    for (let i = 1; i < LEVELS.length; i++) {
      const [below, level] = [DIFFICULTIES[LEVELS[i - 1]!], DIFFICULTIES[LEVELS[i]!]];
      expect(level.incomeMilli).toBeGreaterThan(below.incomeMilli);
      expect(level.thinkEveryTicks).toBeLessThan(below.thinkEveryTicks);
      expect(level.scouts).toBeGreaterThanOrEqual(below.scouts);
      expect(level.siegeShareMilli).toBeGreaterThan(below.siegeShareMilli);
      // It goes for city-states sooner, and keeps more of them as friends (decision 0093).
      expect(level.stateFromTicks).toBeLessThan(below.stateFromTicks);
      expect(level.stateFriends).toBeGreaterThanOrEqual(below.stateFriends);
    }
    expect(hard!.scouts).toBeGreaterThan(normal!.scouts);
    // Easy keeps a much smaller army (decision 0071).
    expect(easy!.armyWarMilli).toBeLessThan(normal!.armyWarMilli);
    expect(easy!.armyPeaceMilli).toBeLessThan(normal!.armyPeaceMilli);
    const rest = { thinkEveryTicks: 0, scouts: 0, armyPeaceMilli: 0, armyWarMilli: 0, siegeFromAge: 0, siegeWorkshops: 0, siegeShareMilli: 0, tradeFromTicks: 0, tradeGapTicks: 0, stateFromTicks: 0, stateFriends: 0 };
    for (const level of [normal!, hard!, expert!]) expect({ ...level, ...rest }).toEqual({ ...easy!, ...rest });
  });

  it('keeps a smaller army on Easy (decision 0071)', () => {
    const soldiers = (d: 'easy' | 'normal'): { n: number; cap: number } => {
      const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
      const cap = capitalSlot(w, 1);
      spawnBuilding(w, 1, buildingKindIndex('barracks'), (w.cols.tileX[cap]! + 6), w.cols.tileY[cap]!, { complete: true, city: handleOf(w.entities, cap) });
      for (let r = 0; r < 6; r++) w.sides.stock[6 + r] = 1_000_000_000;
      const ai = new AiPlayer(1, { ...withDifficulty(DEFAULT_AI, d), warAtTick: 0 });
      while (w.tick < 6 * MIN) {
        for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
        step(w);
      }
      let n = 0;
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && (w.cols.mask[s]! & C_UNIT) !== 0 && w.cols.owner[s] === 1 && UNIT_KINDS[w.cols.kind[s]!]?.role === 'military') n++;
      return { n, cap: popCap(w, 1) };
    };
    const easy = soldiers('easy');
    const normal = soldiers('normal');
    expect(easy.n).toBeGreaterThan(0);
    expect(easy.n).toBeLessThanOrEqual(Math.floor((easy.cap * DIFFICULTIES.easy.armyWarMilli) / 1000));
    expect(normal.n).toBeGreaterThan(easy.n);
  }, 60_000);

  it('thinks only on its own schedule', () => {
    const count = (d: 'easy' | 'hard'): number => {
      const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
      const ai = new AiPlayer(1, withDifficulty(DEFAULT_AI, d));
      let n = 0;
      for (let i = 0; i < 400; i++) {
        if (ai.think(w).length > 0) n++;
        w.tick++;
      }
      return n;
    };
    expect(count('hard')).toBeGreaterThan(count('easy'));
  });

  it('gives Hard more scouts, which still only see what they see', () => {
    const scouts = (d: DifficultyId): number => {
      const { world: w } = createMatch({ seed: 2, playerCount: 4, unitsPerSide: 0 });
      const ai = new AiPlayer(1, { ...withDifficulty(DEFAULT_AI, d), warAtTick: 200 * MIN });
      for (let i = 0; i < 6 * MIN; i++) {
        for (const cmd of ai.think(w)) submitCommand(w, 1, cmd);
        step(w);
      }
      let n = 0;
      const kind = UNIT_KINDS.findIndex((k) => k.id === 'scout');
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === 1 && w.cols.kind[s] === kind && (w.cols.mask[s]! & C_UNIT) !== 0) n++;
      return n;
    };
    expect(scouts('normal')).toBe(1);
    expect(scouts('hard')).toBe(2);
    expect(scouts('expert')).toBe(3);
  }, 60_000);

  it('scales income from the match setup, and replays it exactly', () => {
    const income = (d: DifficultyId): number => {
      const setup = { seed: 3, playerCount: 2, unitsPerSide: 0, difficulties: [d, 'normal'] as const };
      const { world: w } = createMatch(setup);
      w.sides.nation[0] = 255; // no nation, so no trade power (decision 0083)
      w.sides.smartCitizens[0] = 0;
      w.sides.smartCitizens[1] = 0;
      const city = capitalSlot(w, 0);
      const market = spawnBuilding(w, 0, buildingKindIndex('market'), w.cols.tileX[city]! + 6, w.cols.tileY[city]!, { complete: true, city: w.cols.city[city]! });
      expect(market).toBeGreaterThan(0);
      const before = w.sides.stock[resourceIndex('wealth')]!;
      for (let i = 0; i < MIN; i++) step(w);
      return Math.round((w.sides.stock[resourceIndex('wealth')]! - before) / 1000);
    };
    expect(income('normal')).toBe(60);
    expect(income('easy')).toBe(Math.floor((60 * DIFFICULTIES.easy.incomeMilli) / 1000));
    expect(income('hard')).toBe(Math.floor((60 * DIFFICULTIES.hard.incomeMilli) / 1000));
    expect(income('expert')).toBe(Math.floor((60 * DIFFICULTIES.expert.incomeMilli) / 1000));
  });

  it('verifies a recorded match played at a difficulty', () => {
    const setup = { seed: 5, playerCount: 4, unitsPerSide: 0, difficulties: ['normal', 'hard', 'hard', 'hard'] as const };
    const { world: w } = createMatch(setup);
    const rec = new ReplayRecorder(setup);
    const ais = createOpponents([1, 2, 3], 4, DEFAULT_AI, 'hard');
    for (let i = 0; i < 600; i++) {
      for (const ai of ais) for (const cmd of ai.think(w)) rec.record(w.tick, submitCommand(w, ai.player, cmd));
      if (w.tick % 100 === 0) rec.checkpoint(w);
      step(w);
    }
    expect(verifyReplay(rec.finish(w)).ok).toBe(true);
  }, 60_000);
});
