import { describe, expect, it } from 'vitest';
import { BUILDING_KINDS, MATCH_FORMATS, NATIONS, UNIT_KINDS } from '@truce-or-war/content';
import en from './i18n/en.json';
import { BUILD_CATEGORIES, buildSeconds, buildingFacts, categoryOfTarget, descriptionKey, kindsInCategory, strongAgainst, unitDescriptionKey, unitFacts } from './build-facts.js';

function has(key: string): boolean {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) return false;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string';
}

describe('build bar facts', () => {
  it('every building has a description and every fact a translation', () => {
    for (const k of BUILDING_KINDS) {
      expect(has(descriptionKey(k)), k.id).toBe(true);
      for (const f of buildingFacts(k)) expect(has(f.key), `${k.id} ${f.key}`).toBe(true);
    }
  });

  it('build time is whole seconds at 20 Hz', () => {
    const farm = BUILDING_KINDS.find((k) => k.id === 'farm')!;
    expect(buildSeconds(farm)).toBe(15);
  });

  it('facts follow the content data', () => {
    const keys = (id: string) => buildingFacts(BUILDING_KINDS.find((k) => k.id === id)!).map((f) => f.key);
    expect(keys('mine')).toContain('build.fact.mineSite');
    expect(keys('woodcutter_camp')).toContain('build.fact.forest');
    expect(keys('university')).toContain('build.fact.workersInside');
    expect(keys('market')).toContain('build.fact.income');
    expect(keys('tower')).toContain('build.fact.anywhere');
    expect(keys('barracks')).toContain('build.fact.trains');
    expect(keys('library')).toContain('build.fact.onePerCity');
  });

  it('a tutorial target maps to the tab that holds it', () => {
    expect(categoryOfTarget('build-farm')).toBe('economy');
    expect(categoryOfTarget('build-police_station')).toBe('civic');
    expect(categoryOfTarget('build-nothing')).toBeNull();
    expect(categoryOfTarget('idle-citizens')).toBeNull();
    expect(categoryOfTarget(undefined)).toBeNull();
  });

  it('every unit has a description and every unit fact a translation', () => {
    for (const u of UNIT_KINDS) {
      expect(has(unitDescriptionKey(u)), u.id).toBe(true);
      for (const f of unitFacts(u)) {
        expect(has(f.key), `${u.id} ${f.key}`).toBe(true);
        for (const v of Object.values(f.params ?? {})) {
          if (typeof v === 'string') for (const key of v.split('|')) expect(has(key), `${u.id} ${key}`).toBe(true);
        }
      }
    }
  });

  it('unit facts follow the content data', () => {
    const by = (id: string) => UNIT_KINDS.find((u) => u.id === id)!;
    expect(unitFacts(by('scout')).map((f) => f.key)).toContain('unit.fact.noAttack');
    expect(unitFacts(by('archer')).map((f) => f.key)).toContain('unit.fact.range');
    expect(unitFacts(by('spearman')).map((f) => f.key)).not.toContain('unit.fact.range');
    expect(strongAgainst(by('spearman'))).toEqual(['cavalry']);
    expect(strongAgainst(by('scout'))).toEqual([]);
  });

  it('siege engines say what they strike, how close, how long they set up and how slow the shot is (decision 0072)', () => {
    const by = (id: string) => UNIT_KINDS.find((u) => u.id === id)!;
    const keys = (id: string) => unitFacts(by(id)).map((f) => f.key);
    expect(keys('ram')).toContain('unit.fact.buildingsOnly');
    expect(keys('ram')).not.toContain('unit.fact.minRange');
    expect(keys('catapult')).toEqual(expect.arrayContaining(['unit.fact.minRange', 'unit.fact.flight']));
    expect(keys('catapult')).not.toContain('unit.fact.buildingsOnly');
    expect(keys('trebuchet')).toEqual(expect.arrayContaining(['unit.fact.buildingsOnly', 'unit.fact.setUp', 'unit.fact.minRange']));
    expect(keys('siege_cannon')).not.toContain('unit.fact.setUp');
    expect(strongAgainst(by('trebuchet'))).toContain('building');
    expect(strongAgainst(by('light_cavalry'))).toContain('siege');
  });

  it('every nation has a name, a description and a flag', () => {
    expect(NATIONS.length).toBe(8);
    for (const n of NATIONS) {
      expect(has(n.nameKey), n.id).toBe(true);
      expect(has(`nation.${n.id}.desc`), n.id).toBe(true);
      expect(n.flag.length, n.id).toBeGreaterThan(0);
    }
  });

  it('every match format has a name and a description', () => {
    for (const f of MATCH_FORMATS) {
      expect(has(f.nameKey), f.id).toBe(true);
      expect(has(f.descKey), f.id).toBe(true);
    }
  });

  it('the categories cover every building once', () => {
    const all = BUILD_CATEGORIES.flatMap((c) => kindsInCategory(c)).sort((a, b) => a - b);
    expect(all).toEqual(BUILDING_KINDS.map((_, i) => i));
  });
});
