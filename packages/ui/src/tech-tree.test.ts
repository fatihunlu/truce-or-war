import { describe, expect, it } from 'vitest';
import { AGES, RESEARCH_FIELDS, TECHS } from '@truce-or-war/content';
import { ageFolds, ageIndices, ageProgress, ageState, cardState, centredScrollTop, fieldProgress, readyTechs, techIndex, techsAt } from './tech-tree.js';

describe('tech tree layout', () => {
  it('places every tech in exactly one age band and field column', () => {
    const placed = AGES.flatMap((a) => RESEARCH_FIELDS.flatMap((f) => techsAt(a.id, f)));
    expect(placed.slice().sort((x, y) => x - y)).toEqual(TECHS.map((_, i) => i));
  });

  it('draws one band per content age, so new ages show without UI changes', () => {
    expect(ageIndices()).toEqual(AGES.map((_, i) => i));
  });

  it('finds tech indices by id', () => {
    expect(techIndex(TECHS[3]!.id)).toBe(3);
    expect(techIndex('no_such_tech')).toBe(-1);
  });
});

describe('field progress', () => {
  it('counts researched techs per field out of all ages', () => {
    const status = TECHS.map((x) => (x.id === 'drill' || x.id === 'census' ? 'research.done' : 'ok'));
    const p = fieldProgress(status);
    expect(p.military.done).toBe(1);
    expect(p.civic.done).toBe(1);
    expect(p.science.done).toBe(0);
    expect(RESEARCH_FIELDS.reduce((n, f) => n + p[f].total, 0)).toBe(TECHS.length);
  });
});

describe('age progress', () => {
  it('counts the researched, total and ready techs of one age, overall and per field', () => {
    const ancient = TECHS.filter((x) => x.age === 'ancient');
    const status = TECHS.map((x) => (x.id === 'drill' ? 'research.done' : x.id === 'census' ? 'ok' : 'research.requires'));
    const p = ageProgress('ancient', status);
    expect(p.total).toBe(ancient.length);
    expect(p.done).toBe(1);
    expect(p.open).toBe(1);
    expect(p.fields.military).toEqual({ done: 1, total: ancient.filter((x) => x.field === 'military').length, open: 0 });
    expect(p.fields.civic.open).toBe(1);
    expect(RESEARCH_FIELDS.reduce((n, f) => n + p.fields[f].total, 0)).toBe(ancient.length);
  });

  it('counts nothing for an age with no techs', () => {
    expect(ageProgress('no_such_age', []).total).toBe(0);
  });
});

describe('folding an age', () => {
  const statusWith = (done: (id: string, age: string) => boolean): string[] => TECHS.map((x) => (done(x.id, x.age) ? 'research.done' : 'ok'));

  it('keeps an age left behind open while any of its techs is still to research', () => {
    const last = TECHS.filter((x) => x.age === 'ancient').at(-1)!.id;
    const p = ageProgress('ancient', statusWith((id, age) => age === 'ancient' && id !== last));
    expect(p.done).toBe(p.total - 1);
    expect(ageFolds(0, 1, p)).toBe(false);
    expect(ageFolds(0, 3, p)).toBe(false);
  });

  it('folds an age left behind once all of it is researched, never the current one', () => {
    const p = ageProgress('ancient', statusWith((_, age) => age === 'ancient'));
    expect(ageFolds(0, 1, p)).toBe(true);
    expect(ageFolds(0, 0, p)).toBe(false);
  });
});

describe('states', () => {
  it('names ages relative to the current one', () => {
    expect([0, 1, 2, 3, 4].map((i) => ageState(i, 1))).toEqual(['past', 'now', 'next', 'future', 'future']);
  });

  it('maps research codes to card states, with research under way first', () => {
    expect(cardState('research.done', false)).toBe('done');
    expect(cardState('research.underway', true)).toBe('researching');
    expect(cardState('ok', false)).toBe('available');
    expect(cardState('research.age', false)).toBe('locked');
    expect(cardState('research.requires', false)).toBe('waiting');
    expect(cardState('research.cannotAfford', false)).toBe('waiting');
  });
});

describe('centring an age', () => {
  it('puts a short block in the middle of the space under the sticky header', () => {
    // View 600, header 40: 560 free; a 160 block at 1000 leaves 200 above and below.
    expect(centredScrollTop({ top: 1000, height: 160, view: 600, header: 40, max: 5000 })).toBe(760);
  });

  it('shows a block taller than the view from its top', () => {
    expect(centredScrollTop({ top: 1000, height: 900, view: 600, header: 40, max: 5000 })).toBe(960);
  });

  it('stays within the scroll range', () => {
    expect(centredScrollTop({ top: 40, height: 100, view: 600, header: 40, max: 5000 })).toBe(0);
    expect(centredScrollTop({ top: 4000, height: 100, view: 600, header: 40, max: 800 })).toBe(800);
  });
});

describe('tech tree button count', () => {
  it('counts only techs the side can start now', () => {
    expect(readyTechs([])).toBe(0);
    expect(readyTechs(['ok', 'research.cannotAfford', 'ok', 'research.done', 'research.busy', 'research.requires', 'research.age', 'research.underway'])).toBe(2);
  });

  it('shows nothing while every Library is busy, even when techs are affordable', () => {
    expect(readyTechs(['research.busy', 'research.busy'])).toBe(0);
  });
});
