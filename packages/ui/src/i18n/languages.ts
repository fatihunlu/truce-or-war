/**
 * The languages of the game (decision 0082). To add one: write its catalog
 * next to en.json and add a line here. See docs/localization.md.
 */

/** A catalog: the same tree of keys in every language. */
export interface Catalog {
  readonly [key: string]: string | Catalog;
}

interface Language {
  /** BCP 47 tag: what the browser formats numbers and dates with, and the page's `lang`. */
  readonly id: string;
  /** The language's own name, the same in every language. */
  readonly name: string;
  /** Fetches the catalog when the language is chosen. English is always in the bundle. */
  readonly load?: () => Promise<{ readonly default: Catalog }>;
}

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'tr', name: 'Türkçe', load: () => import('./tr.json') },
] as const satisfies readonly Language[];

export type LanguageId = (typeof LANGUAGES)[number]['id'];

export const DEFAULT_LANGUAGE: LanguageId = 'en';

/** The language with this id, or undefined: a stored setting can name one that is gone. */
export function languageOf(id: string): (Language & { readonly id: LanguageId }) | undefined {
  return LANGUAGES.find((l) => l.id === id);
}
