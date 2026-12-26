import { describe, expect, it } from 'vitest';
import { bootPlan, keepsResume, playsAsFromMenu, resumeUrl } from './boot.js';

const plan = (query: string) => bootPlan(new URLSearchParams(query));

describe('boot plan', () => {
  it('opens the menu with no flags, or only a save error', () => {
    expect(plan('')).toEqual({ kind: 'menu' });
    expect(plan('?saveError=save.missing')).toEqual({ kind: 'menu' });
  });

  it('opens the menu under the version parameter itch.io adds', () => {
    expect(plan('?v=1766250000')).toEqual({ kind: 'menu' });
    expect(plan('?v=1766250000&seed=1')).toEqual({ kind: 'start', resume: false });
  });

  it('a match from the menu keeps a resume save; tests and benchmarks do not', () => {
    expect(plan('?play&nation=england&seed=5')).toEqual({ kind: 'start', resume: true });
    expect(plan('?play&tutorial&difficulty=easy&seed=3')).toEqual({ kind: 'start', resume: true });
    expect(plan('?seed=1')).toEqual({ kind: 'start', resume: false });
    expect(plan('?noai&reveal')).toEqual({ kind: 'start', resume: false });
    expect(plan('?play&bench=5')).toEqual({ kind: 'start', resume: false });
  });

  it('a resume id wins over everything else, then a save to load', () => {
    expect(plan('?resume=abc&load=manual-1')).toEqual({ kind: 'resume', id: 'abc' });
    expect(plan('?load=manual-1')).toEqual({ kind: 'load', id: 'manual-1' });
  });

  it('loaded and resumed matches keep resume saves and play as from the menu', () => {
    for (const q of ['?load=autosave', '?resume=abc', '?play']) {
      const p = new URLSearchParams(q);
      expect(keepsResume(bootPlan(p))).toBe(true);
      expect(playsAsFromMenu(bootPlan(p), p)).toBe(true);
    }
    const test = new URLSearchParams('?seed=1');
    expect(keepsResume(bootPlan(test))).toBe(false);
    expect(playsAsFromMenu(bootPlan(test), test)).toBe(false);
  });

  it('a reload of a resumed match opens its resume save', () => {
    const url = resumeUrl('/truce-or-war/', 'a b');
    expect(url).toBe('/truce-or-war/?resume=a%20b');
    expect(plan(url.slice(url.indexOf('?')))).toEqual({ kind: 'resume', id: 'a b' });
  });
});
