/**
 * Single translation entry point. Every user-facing string goes through t().
 */
import i18next from 'i18next';
import en from './en.json';

void i18next.init({
  lng: 'en',
  fallbackLng: 'en',
  resources: { en: { translation: en } },
  initAsync: false,
  interpolation: { escapeValue: false },
});

export function t(key: string, params?: Record<string, unknown>): string {
  return params ? i18next.t(key, params) : i18next.t(key);
}

const numberFormats = new Map<number, Intl.NumberFormat>();

/** Locale-aware number with a fixed number of fraction digits. */
export function formatNumber(value: number, fractionDigits = 0): string {
  let f = numberFormats.get(fractionDigits);
  if (!f) {
    f = new Intl.NumberFormat(i18next.language, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });
    numberFormats.set(fractionDigits, f);
  }
  return f.format(value);
}
