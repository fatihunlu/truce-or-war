import { describe, expect, it } from 'vitest';
import { CITY_WORKS, MAX_CITY_WORKS, MAX_WORK_LEVELS, WORKS_AGE, workLevels } from './city-works.js';
import { ECONOMY, RESOURCES } from './economy.js';
import { AGES, TECHS } from './research.js';

const total = (cost: object): number => Object.values(cost).reduce((a: number, b) => a + (b as number), 0);

// Decision 0073: cheap additions to a city that give a little, one level per age from the fourth.
describe('city works', () => {
  it('give every resource one addition, with one level per age from the fourth', () => {
    expect(AGES.findIndex((a) => a.id === WORKS_AGE)).toBe(3);
    // Faith has none yet: its great works come later (decision 0084).
    expect(CITY_WORKS.map((k) => k.resource)).toEqual(RESOURCES.filter((r) => r !== 'faith'));
    for (const k of CITY_WORKS) expect(k.levels).toHaveLength(AGES.length - 3);
    expect(CITY_WORKS.length).toBeLessThanOrEqual(MAX_CITY_WORKS);
  });

  it('stay cheap and small', () => {
    for (const k of CITY_WORKS) {
      const first = k.levels[0]!;
      expect(first.outputMilli, k.id).toBeGreaterThanOrEqual(100);
      expect(first.outputMilli, k.id).toBeLessThanOrEqual(200);
      expect(total(first.cost), k.id).toBeLessThanOrEqual(110);
    }
  });

  it('raise the limit of a side with four cities by about what they raise its output', () => {
    // The limit a side has in the age that opens them, with every technology up to it.
    const opens = AGES.findIndex((a) => a.id === WORKS_AGE);
    const upTo = (age: string): boolean => AGES.findIndex((a) => a.id === age) <= opens;
    for (const k of CITY_WORKS) {
      const effects = [...AGES.slice(0, opens + 1).flatMap((a) => a.effects), ...TECHS.filter((x) => upTo(x.age)).flatMap((x) => x.effects)];
      const limit = effects.reduce((sum, e) => sum + (e.kind === 'commerceAll' || (e.kind === 'commerce' && e.resource === k.resource) ? e.add : 0), ECONOMY.commerceLimitPerMin[k.resource]);
      const raised = (4 * k.levels[0]!.commerce * 1000) / limit;
      expect(raised / k.levels[0]!.outputMilli, k.id).toBeGreaterThan(0.75);
      expect(raised / k.levels[0]!.outputMilli, k.id).toBeLessThan(1.25);
    }
  });

  it('never run away: kept up through twelve ages, a work gives at most 70%', () => {
    for (const k of CITY_WORKS) {
      const levels = workLevels(k.levels[0]!, 9);
      const sum = levels.reduce((a, l) => a + l.outputMilli, 0);
      expect(sum, k.id).toBeGreaterThanOrEqual(300);
      expect(sum, k.id).toBeLessThanOrEqual(700);
    }
  });

  it('grow with new ages: each later level adds a third of the first, from half its price', () => {
    // Nine levels: what twelve ages would give.
    const levels = workLevels(CITY_WORKS[0]!.levels[0]!, 9);
    expect(levels).toHaveLength(9);
    expect(total(levels[1]!.cost) / total(levels[0]!.cost)).toBeCloseTo(0.5, 1);
    expect(9).toBeLessThanOrEqual(MAX_WORK_LEVELS);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i]!.outputMilli).toBe(30);
      if (i > 1) expect(total(levels[i]!.cost)).toBeGreaterThan(total(levels[i - 1]!.cost));
      expect(levels[i]!.ticks).toBeGreaterThan(levels[i - 1]!.ticks);
    }
  });
});
