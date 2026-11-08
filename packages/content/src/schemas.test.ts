import { describe, expect, it } from 'vitest';
import { MAP_GEN } from './map.js';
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
