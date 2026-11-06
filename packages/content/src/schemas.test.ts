import { describe, expect, it } from 'vitest';
import { MAP_GEN } from './map.js';
import { MapGenSchema, UnitKindSchema, validateContent } from './schemas.js';

describe('content validation', () => {
  it('accepts the shipped content', () => {
    expect(() => validateContent()).not.toThrow();
  });

  it('rejects bad unit data', () => {
    expect(() => UnitKindSchema.parse({ id: 'Spear Man', nameKey: 'unit.x.name', speedMilli: 1000, sightTiles: 5 })).toThrow();
    expect(() => UnitKindSchema.parse({ id: 'spearman', nameKey: 'Spearman', speedMilli: 1000, sightTiles: 5 })).toThrow();
    expect(() => UnitKindSchema.parse({ id: 'spearman', nameKey: 'unit.spearman.name', speedMilli: 1.5, sightTiles: 5 })).toThrow();
  });

  it('rejects inconsistent map settings', () => {
    expect(() => MapGenSchema.parse({ ...MAP_GEN, hillsAbove: MAP_GEN.mountainAbove + 1 })).toThrow(/thresholds/);
    expect(() => MapGenSchema.parse({ ...MAP_GEN, forestMin: 500 })).toThrow(/forestMin/);
    expect(() => MapGenSchema.parse({ ...MAP_GEN, width: 250 })).toThrow();
  });
});
