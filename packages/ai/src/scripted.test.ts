import { describe, expect, it } from 'vitest';
import { TECHS } from '@truce-or-war/content';
import { atWar, buildingKindIndex, countBuildings, createMatch, hashState, matchWinner, step, submitCommand, victoryReason, type World } from '@truce-or-war/sim';
import { DEFAULT_SCRIPTED, ScriptedOpponent, WAR_STAGGER_TICKS, createOpponents, type ScriptedOptions } from './scripted.js';

const MIN = 20 * 60;

function run(seed: number, minutes: number, options: Partial<ScriptedOptions> = {}): { w: World; log: string[] } {
  const { world: w } = createMatch({ seed, playerCount: 4, unitsPerSide: 0 });
  const ais = [1, 2, 3].map((p) => new ScriptedOpponent(p, { ...DEFAULT_SCRIPTED, ...options }));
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
    const ais = createOpponents([1, 2, 3], 4, { ...DEFAULT_SCRIPTED, warAtTick: MIN });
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
