import { describe, expect, it } from 'vitest';
import { AGES, NATIONS, RELIGIONS, UNIT_KINDS } from '@truce-or-war/content';
import { layersOf } from './soldiers.js';
import { crewLook, machineModel, soldierModel } from './unit-looks.js';
import { unitShapes } from './units.js';

describe('unit shapes', () => {
  it('every unit kind has a shape to draw, siege engines (decision 0072) and special units (decision 0083) and the clergy and missionaries of every religion (decision 0084) included', () => {
    expect(unitShapes()).toHaveLength(UNIT_KINDS.length + NATIONS.filter((n) => n.special).length + 2 * RELIGIONS.length);
  });
});

describe('the model a soldier wears (decision 0085)', () => {
  const [china, england] = ['china', 'england'].map((id) => NATIONS.findIndex((n) => n.id === id)) as [number, number];
  const models = new Set(['archer_china@0', 'archer_china@1', 'archer_england@0', 'longbowman@2', 'longbowman@4', 'clergy_tao', 'ram@0', 'ram@1', 'archer_ship_china@0']);
  const has = (id: string): boolean => models.has(id);

  it('is dressed for its side\'s age and nation, and geared for the levels bought (decision 0086)', () => {
    expect(soldierModel('archer', china, 1, 0, has)).toBe('archer_china@1');
    expect(soldierModel('archer', china, 1, 2, has)).toBe('archer_china@1.2');
    // The dress of the age, then what every level up to its own has added.
    expect(layersOf('archer_china@1.2', 'head')).toEqual(['unit:archer_china@1:head', 'unit:archer_china@1:head+', 'unit:archer_china@1:head++', 'unit:archer_china@1.1:head', 'unit:archer_china@1.2:head']);
    expect(layersOf('clergy_tao', 'head')[0]).toBe('unit:clergy_tao:head');
  });

  it('is dressed for the nearest age there is a model of', () => {
    expect(soldierModel('archer', china, 4, 0, has)).toBe('archer_china@1');
    // A special unit has one nation, so its models are named by age alone.
    expect(soldierModel('longbowman', england, 3, 1, has)).toBe('longbowman@2.1');
    expect(soldierModel('longbowman', england, 0, 0, has)).toBe('longbowman@2');
  });

  it('is the look\'s one model when it has no dress per nation, and any nation\'s before the nation is known', () => {
    expect(soldierModel('clergy_tao', china, 3, 0, has)).toBe('clergy_tao');
    expect(soldierModel('archer', undefined, 0, 0, has)).toMatch(/^archer_/);
    expect(soldierModel('catapult', china, 0, 0, has)).toBeNull();
  });

  it('gives an engine or a ship the model of its level, or the best there is', () => {
    expect(machineModel('ram', china, 3, 3, has)).toBe('ram@1');
    expect(machineModel('archer_ship', china, 0, 0, has)).toBe('archer_ship_china@0');
    expect(machineModel('catapult', china, 0, 0, has)).toBeNull();
  });

  it('turns a ship or a gun into its new form with the age, at the level it had (decision 0086)', () => {
    const drawn = new Set(['archer_ship_china@0', 'archer_ship_china@1', 'sloop_china@0', 'sloop_china@1']);
    const model = (age: number, level: number) => machineModel('archer_ship', china, age, level, (m) => drawn.has(m));
    expect(model(AGES.length - 2, 1)).toBe('archer_ship_china@1');
    expect(model(AGES.length - 1, 1)).toBe('sloop_china@1');
    expect(model(AGES.length - 1, 5)).toBe('sloop_china@1');
    // Without a model of the form it stays as it was.
    expect(machineModel('siege_cannon', china, AGES.length - 1, 2, (m) => m === 'siege_cannon@1')).toBe('siege_cannon@1');
  });

  it('puts a nation\'s own archers aboard its ships from their age on', () => {
    expect(crewLook('archer', england, 0)).toBe('archer');
    expect(crewLook('archer', england, AGES.length - 1)).toBe('longbowman');
    expect(crewLook('gunner', england, 0)).toBe('gunner');
  });
});
