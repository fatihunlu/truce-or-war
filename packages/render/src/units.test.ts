import { describe, expect, it } from 'vitest';
import { NATIONS, RELIGIONS, UNIT_KINDS } from '@truce-or-war/content';
import { soldierModel } from './unit-looks.js';
import { unitShapes } from './units.js';

describe('unit shapes', () => {
  it('every unit kind has a shape to draw, siege engines (decision 0072) and special units (decision 0083) and the clergy and missionaries of every religion (decision 0084) included', () => {
    expect(unitShapes()).toHaveLength(UNIT_KINDS.length + NATIONS.filter((n) => n.special).length + 2 * RELIGIONS.length);
  });
});

describe('the model a soldier wears (decision 0085)', () => {
  const china = NATIONS.findIndex((n) => n.id === 'china');
  const models = new Set(['archer_china@0', 'archer_china@1', 'archer_england@0', 'longbowman@0', 'longbowman@2', 'clergy_tao']);
  const has = (id: string): boolean => models.has(id);

  it('follows its nation and bought level, or the best level there is a model of', () => {
    expect(soldierModel('archer', china, 1, has)).toBe('archer_china@1');
    expect(soldierModel('archer', china, 4, has)).toBe('archer_china@1');
  });

  it('is the look\'s one model when it has no dress per nation, and any nation\'s before the nation is known', () => {
    expect(soldierModel('clergy_tao', china, 3, has)).toBe('clergy_tao');
    // A special unit has one nation, so its models are named by level alone.
    expect(soldierModel('longbowman', NATIONS.findIndex((n) => n.id === 'england'), 3, has)).toBe('longbowman@2');
    expect(soldierModel('archer', undefined, 0, has)).toMatch(/^archer_/);
    expect(soldierModel('ram', china, 0, has)).toBeNull();
  });
});
