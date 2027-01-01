import { describe, expect, it } from 'vitest';
import { AGES, NATIONS, UNIT_FORMS, UNIT_KINDS, UNIT_UPGRADES, commonForm, isSpecialForm, newForms, specialUnitAt, unitForm, unitKindIndex } from './index.js';

const age = (id: string): number => AGES.findIndex((a) => a.id === id);
const LAND = ['spearman', 'archer', 'light_cavalry', 'swordsman', 'heavy_cavalry', 'musketeer'];

describe('soldiers take a new form with every age (decision 0086)', () => {
  it('every foot soldier and rider changes in every age after its first', () => {
    for (const id of LAND) {
      const k = UNIT_KINDS[unitKindIndex(id)]!;
      const later = AGES.map((a) => a.id).slice(age(k.age) + 1);
      expect(UNIT_FORMS[id]!.map((f) => f.age), id).toEqual(later);
      const names = AGES.map((_, a) => commonForm(a, unitKindIndex(id))!.nameKey).slice(age(k.age));
      expect(new Set(names).size, id).toBe(names.length);
    }
  });

  it('gains a little with each age: always some health, and less than half of what the bought levels give', () => {
    for (const [id, forms] of Object.entries(UNIT_FORMS)) {
      const k = UNIT_KINDS[unitKindIndex(id)]!;
      const levels = UNIT_UPGRADES[id]!;
      let hp = 0;
      for (const f of forms) {
        expect(f.hp, f.id).toBeGreaterThan(hp);
        hp = f.hp;
        // One level is for sale per age; the free gain up to this age stays well under the levels sold so far.
        const sold = levels.slice(0, age(f.age) - age(k.age) + 1);
        expect(f.hp * 2, f.id).toBeLessThan(sold.reduce((n, l) => n + l.hp, 0));
        expect(f.attack * 2, f.id).toBeLessThanOrEqual(sold.reduce((n, l) => n + l.attack, 0));
      }
    }
  });

  it('keeps everything else: price, training, reach, speed, counters', () => {
    UNIT_KINDS.forEach((k, i) => {
      for (let a = 0; a < AGES.length; a++) {
        const f = { ...commonForm(a, i)!, hp: k.hp, attack: k.attack, nameKey: k.nameKey };
        delete (f as { form?: string }).form;
        expect(f).toEqual(k);
      }
    });
  });

  it('a special unit stays as far ahead of the common one in every age, and takes its own last name', () => {
    NATIONS.forEach((n, i) => {
      const sp = n.special!;
      const kind = unitKindIndex(sp.replaces);
      const base = UNIT_KINDS[kind]!;
      for (let a = 0; a < AGES.length; a++) {
        const special = a >= age(sp.age);
        expect(isSpecialForm(i, a, kind), `${sp.id} ${a}`).toBe(special);
        if (!special) {
          expect(unitForm(i, a, kind)).toBe(commonForm(a, kind));
          continue;
        }
        const own = unitForm(i, a, kind)!;
        expect(own.id).toBe(sp.id);
        expect(own.hp - commonForm(a, kind)!.hp).toBe((sp.stats.hp ?? base.hp) - base.hp);
        expect(own.attack - commonForm(a, kind)!.attack).toBe((sp.stats.attack ?? base.attack) - base.attack);
        expect(own.nameKey).toBe(a === AGES.length - 1 ? `form.${sp.last}.name` : sp.nameKey);
      }
    });
  });

  it('lists the kinds that change on entering an age, never one that is only now unlocked', () => {
    const kinds = (a: number): string[] => newForms(-1, a).map((k) => UNIT_KINDS[k]!.id);
    expect(newForms(0, 0)).toEqual([]);
    // A side of no nation fields the common forms.
    expect(kinds(1)).toEqual(['spearman', 'archer']);
    const england = NATIONS.findIndex((n) => n.id === 'england');
    expect(newForms(england, age('classical')).map((k) => UNIT_KINDS[k]!.id)).toEqual(['spearman', 'archer']);
    expect(newForms(england, age('medieval'))).toContain(specialUnitAt(england, age('medieval')));
  });
});
