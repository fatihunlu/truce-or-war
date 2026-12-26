/**
 * Single translation entry point. Every user-facing string goes through t(),
 * and every number, percentage and date through the formatters here, so all of
 * them follow the language chosen in the settings (decision 0082).
 */
import { useSyncExternalStore } from 'react';
import i18next from 'i18next';
import en from './en.json';
import { DEFAULT_LANGUAGE, languageOf, type LanguageId } from './languages.js';

export { LANGUAGES, type LanguageId } from './languages.js';

void i18next.init({
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  resources: { en: { translation: en } },
  initAsync: false,
  interpolation: { escapeValue: false },
});

export function t(key: string, params?: Record<string, unknown>): string {
  return params ? i18next.t(key, params) : i18next.t(key);
}

/** The language on screen now. */
export function currentLanguage(): LanguageId {
  return i18next.language as LanguageId;
}

/** The last language asked for: a slow catalog must not undo a later choice. */
let wanted: string = DEFAULT_LANGUAGE;

/**
 * Shows the game in a language, fetching its catalog the first time. False
 * when it cannot be shown (unknown, or the catalog did not arrive) or another
 * was chosen meanwhile; the language on screen then stays.
 */
export async function showLanguage(id: string): Promise<boolean> {
  wanted = id;
  const language = languageOf(id);
  if (!language) return false;
  if (language.load && !i18next.hasResourceBundle(id, 'translation')) {
    try {
      i18next.addResourceBundle(id, 'translation', (await language.load()).default);
    } catch {
      return false;
    }
  }
  if (wanted !== id) return false;
  await i18next.changeLanguage(id);
  // Upper case in CSS follows this (a Turkish i has its dot: İ), and so do screen readers.
  if (typeof document !== 'undefined') document.documentElement.lang = id;
  return true;
}

function onLanguage(changed: () => void): () => void {
  i18next.on('languageChanged', changed);
  return () => i18next.off('languageChanged', changed);
}

/** The language on screen; the component draws again when it changes. */
export function useLanguage(): LanguageId {
  return useSyncExternalStore(onLanguage, currentLanguage);
}

const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(style: 'decimal' | 'percent', minDigits: number, maxDigits: number): Intl.NumberFormat {
  const key = `${i18next.language} ${style} ${minDigits} ${maxDigits}`;
  let f = numberFormats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(i18next.language, { style, minimumFractionDigits: minDigits, maximumFractionDigits: maxDigits });
    numberFormats.set(key, f);
  }
  return f;
}

/** Number in the game's language with a fixed number of fraction digits. */
export function formatNumber(value: number, fractionDigits = 0): string {
  return numberFormat('decimal', fractionDigits, fractionDigits).format(value);
}

/** Thousandths as a percentage in the game's language: 250 is "25%", in Turkish "%25". */
export function formatPercent(milli: number, maxFractionDigits = 0): string {
  return numberFormat('percent', 0, maxFractionDigits).format(milli / 1000);
}

/** The tag dates are written with: the player's own region when the browser knows one for this language. */
export function dateLocale(language: string, preferred: readonly string[]): string {
  return preferred.find((p) => p === language || p.startsWith(`${language}-`)) ?? language;
}

/** Short date and time in the game's language. */
export function formatDateTime(at: number): string {
  return new Intl.DateTimeFormat(dateLocale(i18next.language, navigator.languages), { dateStyle: 'short', timeStyle: 'short' }).format(at);
}
