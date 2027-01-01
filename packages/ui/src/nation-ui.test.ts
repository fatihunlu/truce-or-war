import { describe, expect, it } from 'vitest';
import { AGES, NATIONS, UNIT_KINDS, unitKindIndex } from '@truce-or-war/content';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { unitFacts } from './build-facts.js';
import { factText } from './dock-tip.js';
import { ownForm, ownTitleKey, unitTitleKey } from './hero-ui.js';
import { t } from './i18n/index.js';
import { SideUnit } from './Diplomacy.js';
import { NationPowers, arrivalText, formsText, powerText, specialText } from './nation-ui.js';

const nation = (id: string): number => NATIONS.findIndex((n) => n.id === id);
const age = (id: string): number => AGES.findIndex((a) => a.id === id);
const own = (n: number, a: number) => ({ player: 0, sides: [{ player: 0, nation: n, age: a }] }) as unknown as Parameters<typeof ownForm>[0];

describe('nation powers on screen (decision 0083)', () => {
  it('tells every power and special unit in words, with its numbers', () => {
    expect(powerText({ kind: 'shipCost', milli: 200 })).toBe('Ships cost 20% less.');
    expect(specialText(nation('turkiye'))).toBe('Special unit. Takes the place of the Musketeer from the Gunpowder Age.');
    for (const [i, n] of NATIONS.entries()) {
      const html = renderToStaticMarkup(createElement(NationPowers, { nation: i }));
      for (const p of n.powers ?? []) expect(html).toContain(t(`power.${p.kind}.name`));
      if (n.special) expect(html).toContain(t(n.special.nameKey));
      if (!n.powers) expect(html).toBe('');
      expect(html).not.toContain('power.');
    }
  });

  it('names a unit as its side fields it, by nation and age', () => {
    const archer = unitKindIndex('archer');
    expect(t(unitTitleKey(archer, nation('england'), age('ancient')))).toBe('Archer');
    expect(t(unitTitleKey(archer, nation('england'), age('classical')))).toBe('Master Archer');
    expect(t(unitTitleKey(archer, nation('england'), age('medieval')))).toBe('Longbowman');
    expect(t(ownTitleKey(own(nation('mongolia'), 1), unitKindIndex('light_cavalry')))).toBe('Horse Archer');
    expect(ownForm(own(nation('japan'), 3), archer)).toMatchObject({ id: 'archer', form: 'heavy_crossbowman' });
  });

  it('announces the special unit only for its own age', () => {
    expect(arrivalText(nation('england'), age('medieval'), 'event.special')).toBe('Special unit: your Master Archer units are now Longbowman units.');
    expect(arrivalText(nation('england'), age('gunpowder'))).toBe('');
  });

  it("names a clicked unit of another side as that side fields it", () => {
    const card = (n: string, a: string, kind: string): string => renderToStaticMarkup(createElement(SideUnit, { kind: unitKindIndex(kind), side: { player: 1, nation: nation(n), age: age(a) } }));
    expect(card('russia', 'gunpowder', 'musketeer')).toContain('Strelets');
    expect(card('russia', 'discovery', 'musketeer')).toContain('Preobrazhensky Guard');
    expect(card('england', 'medieval', 'spearman')).toContain('Halberdier');
  });

  it('lists the soldiers that change with an age, by their names before and after (decision 0086)', () => {
    const text = formsText(nation('england'), age('medieval'));
    expect(text).toContain('Shield Bearer → Halberdier');
    expect(text).toContain('Swordsman → Man-at-Arms');
    // The special unit's arrival has its own line.
    expect(text).not.toContain('Longbowman');
    expect(formsText(nation('england'), age('discovery'))).toContain('Longbowman → Ranger');
    expect(formsText(nation('england'), 0)).toBe('');
  });

  it('shows the blade of the Janissary among its facts', () => {
    const janissary = ownForm(own(nation('turkiye'), 3), unitKindIndex('musketeer'))!;
    expect(unitFacts(janissary).map(factText)).toContain('Up close it draws a blade: +60% damage');
    expect(unitFacts(UNIT_KINDS[unitKindIndex('musketeer')]!).some((f) => f.key === 'unit.fact.close')).toBe(false);
  });
});
