import { describe, expect, it } from 'vitest';
import { TECHS } from '@truce-or-war/content';
import { atWar, buildingKindIndex, capitalSlot, citySlots, countBuildings, createMatch, hashState, restoreWorld, snapshotWorld, stationOf, matchWinner, step, submitCommand, victoryReason, type World } from '@truce-or-war/sim';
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

  it('stays Neutral until its war time, then declares war on its enemies only', () => {
    const { w, log } = run(1, 3, { warAtTick: 2 * MIN });
    expect(log.some((l) => l.endsWith('declareWar'))).toBe(true);
    for (const p of [1, 2, 3]) {
      expect(atWar(w.sides, p, 0)).toBe(true);
      for (const q of [1, 2, 3]) if (q !== p) expect(atWar(w.sides, p, q)).toBe(false);
    }
    const early = run(1, 1, { warAtTick: 2 * MIN });
    expect(early.log.some((l) => l.endsWith('declareWar'))).toBe(false);
  });

  it('sets up match opponents against every other side, declaring war one after another', () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0 });
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_AI, warAtTick: MIN });
    expect(ais.map((a) => a.options.warAtTick)).toEqual([MIN, MIN + WAR_STAGGER_TICKS, MIN + 2 * WAR_STAGGER_TICKS]);
    expect(ais.map((a) => a.options.enemies)).toEqual([[0, 2, 3], [0, 1, 3], [0, 1, 2]]);
    const declared = (until: number): void => {
      while (w.tick < until) {
        for (const ai of ais) for (const cmd of ai.think(w)) submitCommand(w, ai.player, cmd);
        step(w);
      }
    };
    declared(MIN + 60);
    // Only side 1 has declared so far: it is at war with everyone, the others only with it.
    for (const q of [0, 2, 3]) expect(atWar(w.sides, 1, q)).toBe(true);
    expect(atWar(w.sides, 2, 0)).toBe(false);
    expect(atWar(w.sides, 3, 0)).toBe(false);
    declared(MIN + WAR_STAGGER_TICKS + 60);
    expect(atWar(w.sides, 2, 0)).toBe(true);
    expect(atWar(w.sides, 3, 0)).toBe(false);
  }, 60_000);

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
