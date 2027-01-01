import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGES, currentLanguage, dateLocale, formatNumber, formatPercent, showLanguage, t } from './index.js';
import tr from './tr.json';

afterEach(async () => {
  vi.restoreAllMocks();
  await showLanguage('en');
});

describe('the game language (decision 0082)', () => {
  it('starts in English', () => {
    expect(currentLanguage()).toBe('en');
    expect(t('menu.settingsHint')).toBe('Language, sound, camera, keys, graphics and helpers.');
  });

  it('changes text, numbers and percentages at once, and back', async () => {
    expect([formatNumber(1234.5, 1), formatPercent(250), formatPercent(5, 1)]).toEqual(['1,234.5', '25%', '0.5%']);
    expect(await showLanguage('tr')).toBe(true);
    expect(t('settings.title')).toBe('Ayarlar');
    expect([formatNumber(1234.5, 1), formatPercent(250), formatPercent(5, 1)]).toEqual(['1.234,5', '%25', '%0,5']);
    expect(await showLanguage('en')).toBe(true);
    expect(t('settings.title')).toBe('Settings');
    expect(formatPercent(250)).toBe('25%');
  });

  it('puts values and counts into Turkish text', async () => {
    await showLanguage('tr');
    expect(t('hud.idleCitizens', { count: 1, value: '1' })).toBe('1 boşta vatandaş');
    expect(t('hud.idleCitizens', { count: 3, value: '3' })).toBe('3 boşta vatandaş');
    expect(t('age.advancing', { percent: formatPercent(400) })).toBe('Çağ atlanıyor: %40');
  });

  it('stays in the language on screen when the one asked for is unknown', async () => {
    await showLanguage('tr');
    expect(await showLanguage('xx')).toBe(false);
    expect(currentLanguage()).toBe('tr');
  });

  it('goes by the last choice when two are made quickly', async () => {
    const first = showLanguage('tr');
    const second = showLanguage('en');
    await Promise.all([first, second]);
    expect(currentLanguage()).toBe('en');
  });

  it('writes dates the way of the player\'s region when it speaks the language', () => {
    expect(dateLocale('en', ['tr-TR', 'en-GB', 'en-US'])).toBe('en-GB');
    expect(dateLocale('tr', ['tr-TR'])).toBe('tr-TR');
    expect(dateLocale('tr', ['en-US'])).toBe('tr');
  });

  it('lists every language once, by a tag the browser knows', () => {
    const ids = LANGUAGES.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Intl.PluralRules.supportedLocalesOf(ids)).toEqual(ids);
    expect(Object.keys(tr).length).toBeGreaterThan(0);
  });
});
