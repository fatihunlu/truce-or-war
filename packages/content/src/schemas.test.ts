import { describe, expect, it } from 'vitest';
import { MAP_GEN, MAP_TYPES, mapGenFor, mapTraits, mapType } from './map.js';
import { AGES, RESEARCH_FIELDS, TECHS } from './research.js';
import { MapGenSchema, TechKindSchema, UnitKindSchema, validateContent } from './schemas.js';

describe('content validation', () => {
  it('accepts the shipped content', () => {
    expect(() => validateContent()).not.toThrow();
  });

  it('rejects bad unit data', () => {
    const unit = { id: 'spearman', nameKey: 'unit.spearman.name', role: 'military', speedMilli: 1000, sightTiles: 5, cost: { food: 10 }, trainTicks: 100, pop: 1, terraceMilli: 0, unitClass: 'infantry', hp: 100, attack: 5, attackTicks: 20, rangeMilli: 600, bonus: { cavalry: 2000 }, age: 'ancient' };
    expect(() => UnitKindSchema.parse(unit)).not.toThrow();
    expect(() => UnitKindSchema.parse({ ...unit, id: 'Spear Man' })).toThrow();
    expect(() => UnitKindSchema.parse({ ...unit, cost: { gold: 5 } })).toThrow();
    expect(() => UnitKindSchema.parse({ ...unit, nameKey: 'Spearman' })).toThrow();
    expect(() => UnitKindSchema.parse({ ...unit, speedMilli: 1.5 })).toThrow();
  });

  it('rejects inconsistent map settings', () => {
    expect(() => MapGenSchema.parse({ ...MAP_GEN, hillsAbove: MAP_GEN.mountainAbove + 1 })).toThrow(/thresholds/);
    expect(() => MapGenSchema.parse({ ...MAP_GEN, forestMin: 500 })).toThrow(/forestMin/);
    expect(() => MapGenSchema.parse({ ...MAP_GEN, width: 250 })).toThrow();
    // A forest range wider than the fairness ratio could never pass validation.
    expect(() => MapGenSchema.parse({ ...MAP_GEN, forestMin: 50, forestMax: 80 })).toThrow(/fairness/);
  });

  it('ships six lands that scale with the side count (decisions 0068, 0069)', () => {
    expect(MAP_TYPES.map((m) => m.id)).toEqual(['heartland', 'wildwood', 'silver_sea', 'iron_ridges', 'sapphire_isles', 'sundered_realms']);
    expect([2, 3, 4].map((n) => mapGenFor('wildwood', n).width)).toEqual([192, 224, 256]);
    expect(mapGenFor('wildwood', 3).starts).toBe(3);
    expect(mapType('unknown').id).toBe('heartland');
    // Traits read from the tuning: forest, water, metal against Heartland.
    const traits = Object.fromEntries(MAP_TYPES.map((m) => [m.id, mapTraits(m)]));
    expect(traits.heartland).toEqual({ forest: 2, water: 2, metal: 2, minesPerStart: 3, naval: false });
    expect(traits.wildwood).toMatchObject({ forest: 3, water: 1, metal: 1, minesPerStart: 2 });
    expect(traits.silver_sea).toMatchObject({ forest: 1, water: 3, metal: 2 });
    expect(traits.iron_ridges).toMatchObject({ forest: 1, water: 1, metal: 3, minesPerStart: 4 });
    // The sea lands: the most water, and the sea between every pair of sides.
    expect(traits.sapphire_isles).toMatchObject({ water: 3, naval: true });
    expect(traits.sundered_realms).toMatchObject({ water: 3, naval: true });
    expect(MAP_TYPES.filter((m) => mapTraits(m).naval).map((m) => m.id)).toEqual(['sapphire_isles', 'sundered_realms']);
  });

  it('ships four ages and a 20-25 tech tree with 4-5 techs per field', () => {
    expect(AGES.map((a) => a.id)).toEqual(['ancient', 'classical', 'medieval', 'gunpowder']);
    expect(TECHS.length).toBeGreaterThanOrEqual(20);
    expect(TECHS.length).toBeLessThanOrEqual(25);
    for (const f of RESEARCH_FIELDS) {
      const n = TECHS.filter((t) => t.field === f).length;
      expect(n, f).toBeGreaterThanOrEqual(4);
      expect(n, f).toBeLessThanOrEqual(5);
    }
  });

  it('rejects bad tech data', () => {
    const t = TECHS[0]!;
    expect(() => TechKindSchema.parse(t)).not.toThrow();
    expect(() => TechKindSchema.parse({ ...t, field: 'magic' })).toThrow();
    expect(() => TechKindSchema.parse({ ...t, effects: [] })).toThrow();
    expect(() => TechKindSchema.parse({ ...t, effects: [{ kind: 'popCap', add: -5 }] })).toThrow();
    expect(() => TechKindSchema.parse({ ...t, effects: [{ kind: 'unitStat', unitClass: 'dragons', stat: 'hp', addMilli: 10 }] })).toThrow();
  });
});
