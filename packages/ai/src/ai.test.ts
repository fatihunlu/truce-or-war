import { describe, expect, it } from 'vitest';
import { CLERGY_KIND, DIFFICULTIES, DIPLOMACY, RESOURCES, TECHS, UNIT_KINDS, resourceIndex } from '@truce-or-war/content';
import { C_UNIT, ReplayRecorder, ageOf, allied, handleOf, popCap, atWar, buildingKindIndex, checkAdvance, spawnBuilding, verifyReplay, capitalSlot, citySlots, countBuildings, createMatch, hashState, restoreWorld, snapshotWorld, stationOf, matchWinner, step, submitCommand, victoryReason, type World } from '@truce-or-war/sim';
import { lastAnswer, pendingProposal, regionAt, regionSize, trading } from '@truce-or-war/sim';
import { DEFAULT_AI, AiPlayer, WAR_STAGGER_TICKS, createOpponents, withDifficulty } from './ai.js';
import { OFFER_TURN_TICKS, firstTradeOffer } from './diplomacy.js';
import { overseas } from './naval.js';
import { siteRegion, takeBuilders, type AiOptions, type Ctx } from './context.js';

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
    // Seed 2 pairs two Germanies with a Russia: one side is clearly stronger by minute 12. Whether a war
    // is chosen depends on the balance of power, so an even seed may stay at peace (that is by design).
    const { w, log } = run(2, 12, { warAtTick: 4 * MIN });
    expect(log.some((l) => l.endsWith('declareWar'))).toBe(true);
    for (const p of [1, 2, 3]) for (const q of [1, 2, 3]) if (q !== p) expect(atWar(w.sides, p, q)).toBe(false);
  }, 60_000);

  it('sets up match opponents who may fight every other side, one war time after another', () => {
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: MIN });
    expect(ais.map((a) => a.options.warAtTick)).toEqual([MIN, MIN + WAR_STAGGER_TICKS, MIN + 2 * WAR_STAGGER_TICKS]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[0, 2, 3], [0, 1, 3], [0, 1, 2]]);
  });

  it('never picks a teammate as an enemy', () => {
    const ais = createOpponents([1, 2, 3], 4, DEFAULT_AI, 'normal', [0, 0, 1, 1]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[2, 3], [0, 1], [0, 1]]);
  });

  it('builds a Culture Center with artists, a Police Station and a temple with worshippers and clergy (decision 0084)', () => {
    const { w } = run(1, 16, { warAtTick: 40 * MIN });
    for (const p of [1, 2, 3]) {
      expect(countBuildings(w, p, buildingKindIndex('temple')), `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(w.sides.stock[p * RESOURCES.length + resourceIndex('faith')], `side ${p}`).toBeGreaterThan(0);
      let clergy = 0;
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && w.cols.owner[s] === p && w.cols.kind[s] === CLERGY_KIND) clergy++;
      expect(clergy, `side ${p} clergy`).toBeGreaterThanOrEqual(1);
      expect(countBuildings(w, p, buildingKindIndex('culture_center')), `side ${p}`).toBeGreaterThanOrEqual(1);
      expect(countBuildings(w, p, buildingKindIndex('police_station')), `side ${p}`).toBeGreaterThanOrEqual(1);
    }
  }, 60_000);

  it('founds a second city soon after the Classical age, even while it saves for the next one (decision 0081)', () => {
    const { w } = run(1, 12, { warAtTick: 40 * MIN });
    for (const p of [1, 2, 3]) expect(citySlots(w, p).length, `side ${p}`).toBeGreaterThanOrEqual(2);
  }, 60_000);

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

  it('ends a match against a passive side by taking its capital', () => {
    const { w } = run(2, 30);
    const winner = matchWinner(w);
    expect(winner).toBeGreaterThan(0);
    expect(victoryReason(w, winner)).toBe('capital');
  }, 60_000);
});

describe('AI diplomacy', () => {
  const W = 9;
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
  it('uses one AI, differing only in decision frequency, scouts, army size and income', () => {
    const [easy, normal, hard] = (['easy', 'normal', 'hard'] as const).map((d) => withDifficulty(DEFAULT_AI, d));
    expect(easy!.thinkEveryTicks).toBeGreaterThan(normal!.thinkEveryTicks);
    expect(hard!.thinkEveryTicks).toBeLessThan(normal!.thinkEveryTicks);
    expect(hard!.scouts).toBeGreaterThan(normal!.scouts);
    // Easy keeps a much smaller army (decision 0071).
    expect(easy!.armyWarMilli).toBeLessThan(normal!.armyWarMilli);
    expect(easy!.armyPeaceMilli).toBeLessThan(normal!.armyPeaceMilli);
    const rest = { thinkEveryTicks: 0, scouts: 0, armyPeaceMilli: 0, armyWarMilli: 0, siegeFromAge: 0, siegeWorkshops: 0, siegeShareMilli: 0, tradeFromTicks: 0, tradeGapTicks: 0 };
    expect({ ...hard!, ...rest }).toEqual({ ...easy!, ...rest });
    expect(DIFFICULTIES.easy.incomeMilli).toBeLessThan(DIFFICULTIES.normal.incomeMilli);
    expect(DIFFICULTIES.hard.incomeMilli).toBeGreaterThan(DIFFICULTIES.normal.incomeMilli);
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
    const scouts = (d: 'normal' | 'hard'): number => {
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
    expect(scouts('hard')).toBe(3);
  }, 60_000);

  it('scales income from the match setup, and replays it exactly', () => {
    const income = (d: 'easy' | 'normal' | 'hard'): number => {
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

describe('AI at sea (decision 0069)', () => {
  const HARBOR = buildingKindIndex('harbor');
  const kind = (id: string): number => UNIT_KINDS.findIndex((k) => k.id === id);
  function sea(seed: number, minutes: number): World {
    const { world: w } = createMatch({ seed, playerCount: 2, unitsPerSide: 0, map: 'sapphire_isles' });
    const [ai] = createOpponents([1], 2, { ...DEFAULT_AI, warAtTick: 8 * MIN }, 'normal');
    while (w.tick < minutes * MIN && matchWinner(w) < 0) {
      for (const cmd of ai!.think(w)) submitCommand(w, 1, cmd);
      step(w);
    }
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
    const w = sea(1, 12);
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

describe('AI siege (decision 0072)', () => {
  const WORKSHOP = buildingKindIndex('siege_workshop');
  const ENGINES = UNIT_KINDS.flatMap((k, i) => (k.unitClass === 'siege' ? [i] : []));
  function match(minutes: number, warAt: number): World {
    const { world: w } = createMatch({ seed: 1, playerCount: 2, unitsPerSide: 0 });
    const [ai] = createOpponents([1], 2, { ...DEFAULT_AI, warAtTick: warAt * MIN }, 'normal');
    while (w.tick < minutes * MIN && matchWinner(w) < 0) {
      for (const cmd of ai!.think(w)) submitCommand(w, 1, cmd);
      step(w);
    }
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
    while (w.tick < 22 * MIN && matchWinner(w) < 0) {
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
    expect([0, 1, 2, 3].filter((p) => countBuildings(w, p, WORKSHOP) > 0).length).toBeGreaterThanOrEqual(1);
    expect(trained).toBeGreaterThanOrEqual(1);
  }, 180_000);
});
