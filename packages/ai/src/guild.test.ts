import { describe, expect, it } from 'vitest';
import { AGES, EXPEDITION_GOALS, GUILD_KIND, RESOURCES, RESOURCE_COUNT, TECHS, unitKindIndex } from '@truce-or-war/content';
import type { Command } from '@truce-or-war/protocol';
import { capitalSlot, countBuildings, createMatch, handleOf, spawnBuilding, step, submitCommand, type World } from '@truce-or-war/sim';
import { AiPlayer, DEFAULT_AI } from './ai.js';

const MIN = 20 * 60;
const MILLI = 1000;
const LAST = AGES.length - 1;
const GUN = unitKindIndex('field_gun');

function match(age = LAST): World {
  // Without Culture: with stock without end the AI would win by a Great Work before it gets to what is asked here.
  const { world: w } = createMatch({ seed: 3, playerCount: 2, unitsPerSide: 0, victories: ['conquest'] });
  w.sides.age[1] = age;
  w.sides.popCap[1] = 120;
  return w;
}
const stock = (w: World, amount: number, over: Partial<Record<(typeof RESOURCES)[number], number>> = {}): void => {
  RESOURCES.forEach((id, r) => (w.sides.stock[RESOURCE_COUNT + r] = (over[id] ?? amount) * MILLI));
};
/** A match in which side 1 has a finished Guild beside its capital. */
function withGuild(): World {
  const w = match();
  const city = capitalSlot(w, 1);
  spawnBuilding(w, 1, GUILD_KIND, w.cols.tileX[city]! + 7, w.cols.tileY[city]!, { complete: true, city: handleOf(w.entities, city) });
  return w;
}
/** The first expedition the AI orders in a minute, its stock held as it is. */
function firstParty(w: World, warAtTick: number, amount: number, over: Parameters<typeof stock>[2] = {}): Command | undefined {
  const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick });
  for (let i = 0; i < MIN; i++) {
    stock(w, amount, over);
    const cmds = ai.think(w);
    const sent = cmds.find((c) => c.kind === 'sendExpedition');
    if (sent) return sent;
    step(w);
  }
  return undefined;
}

describe("AI and the Explorers' Guild (decision 0086)", () => {
  it('builds a Guild in the Age of Discovery, not before, and sends it out', () => {
    // The last age first: the age before it then has twice as long as that took.
    let end = 12 * MIN;
    for (const age of [LAST, LAST - 1]) {
      const w = match(age);
      const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 200 * MIN });
      let sent = 0;
      while (w.tick < end && sent === 0) {
        if (w.tick % 20 === 0) stock(w, 5000);
        // It stays in its age: what is asked here is what it does there.
        for (const cmd of ai.think(w)) {
          if (cmd.kind === 'sendExpedition') sent++;
          if (cmd.kind !== 'advanceAge') submitCommand(w, 1, cmd);
        }
        step(w);
      }
      expect(countBuildings(w, 1, GUILD_KIND) > 0, `age ${age}`).toBe(age === LAST);
      expect(sent > 0).toBe(age === LAST);
      end = Math.min(end, 2 * w.tick);
    }
  }, 60_000);

  it('goes for Knowledge while there is something to research, for goods when it runs short, for soldiers at war', () => {
    const goal = (id: (typeof EXPEDITION_GOALS)[number]): number => EXPEDITION_GOALS.indexOf(id);
    expect(firstParty(withGuild(), 200 * MIN, 1000, { knowledge: 50 })).toMatchObject({ goal: goal('knowledge') });
    const learned = withGuild();
    learned.sides.techs.fill(1, TECHS.length, 2 * TECHS.length);
    expect(firstParty(learned, 200 * MIN, 1000, { metal: 20 })).toMatchObject({ goal: goal('materials') });
    expect(firstParty(withGuild(), 0, 1000)).toMatchObject({ goal: goal('soldiers') });
  }, 60_000);

  it('keeps some Wealth back rather than spend its last on a party', () => {
    expect(firstParty(withGuild(), 200 * MIN, 1000, { wealth: 150 })).toBeUndefined();
  }, 60_000);
});

describe('AI and the Field Gun (decision 0086)', () => {
  it('orders Field Guns and wall engines in turn', () => {
    const w = match();
    const ai = new AiPlayer(1, { ...DEFAULT_AI, warAtTick: 0 });
    let guns = 0;
    let others = 0;
    while (w.tick < 20 * MIN && (guns < 2 || others < 1)) {
      if (w.tick % 20 === 0) stock(w, 5000);
      for (const cmd of ai.think(w)) {
        if (cmd.kind === 'train' && cmd.unit === GUN) guns++;
        else if (cmd.kind === 'train' && ['siege_cannon', 'trebuchet', 'catapult', 'ram'].some((id) => unitKindIndex(id) === cmd.unit)) others++;
        submitCommand(w, 1, cmd);
      }
      step(w);
    }
    expect(guns).toBeGreaterThanOrEqual(2);
    expect(others).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
