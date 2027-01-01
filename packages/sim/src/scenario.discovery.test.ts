import { describe, expect, it } from 'vitest';
import { AGES, EXPEDITION_SOLDIER, GUILD_KIND, unitForm, unitKindIndex } from '@truce-or-war/content';
import { TICK_RATE } from '@truce-or-war/protocol';
import { C_BUILDING } from './ecs/columns.js';
import { handleOf } from './ecs/entities.js';
import { createMatch } from './replay.js';
import { DISCOVERY_TURN_SECONDS } from './scenario.js';
import { stepN } from './step.js';
import { checkExpedition } from './systems/expeditions.js';
import { formOf } from './units/stats.js';

describe('the Age of Discovery showcase (decision 0086)', () => {
  it("changes the player's soldiers and opens its Guild a few seconds in, while its Field Guns fire on side 1's lines", () => {
    const { world: w } = createMatch({ seed: 1, playerCount: 4, unitsPerSide: 0, scenario: 'discovery' });
    const slots = (p: number, building: boolean, kind: number): number[] => {
      const out: number[] = [];
      for (let s = 0; s < w.entities.highWater; s++) if (w.entities.alive[s] === 1 && ((w.cols.mask[s]! & C_BUILDING) !== 0) === building && w.cols.owner[s] === p && w.cols.kind[s] === kind) out.push(s);
      return out;
    };
    const musket = unitKindIndex('musketeer');
    for (let p = 0; p < 4; p++) {
      expect(slots(p, true, GUILD_KIND), `side ${p}`).toHaveLength(1);
      expect(w.cols.partyGoal[slots(p, true, GUILD_KIND)[0]!] !== 0).toBe(p !== 0);
    }
    const guild = handleOf(w.entities, slots(0, true, GUILD_KIND)[0]!);
    expect(checkExpedition(w, 0, guild, 0, 0)).toBe('expedition.age');
    const before = slots(1, false, musket).length;
    expect(formOf(w, 0, EXPEDITION_SOLDIER)).toEqual(unitForm(w.sides.nation[0]!, AGES.length - 2, EXPEDITION_SOLDIER));
    stepN(w, (DISCOVERY_TURN_SECONDS + 2) * TICK_RATE);
    expect(w.sides.age[0]).toBe(AGES.length - 1);
    expect(checkExpedition(w, 0, guild, 0, 0)).toBe('ok');
    expect(slots(1, false, musket).length).toBeLessThan(before);
    expect(slots(0, false, unitKindIndex('field_gun')).length).toBeGreaterThan(0);
  });
});
