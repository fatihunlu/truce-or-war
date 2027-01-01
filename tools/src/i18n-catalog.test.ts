/**
 * Catalog completeness: every literal t('key') in UI code and every
 * translation key referenced by content exists in the English catalog, and
 * every other language has all of the English texts (decision 0082).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AGES, TECHS, UNIT_CLASSES, VICTORY_REASONS, contentTranslationKeys } from '@truce-or-war/content';
import { ADVANCE_CODES, RESEARCH_CODES, TRAIN_CODES, UPGRADE_CODES } from '@truce-or-war/sim';
import en from '../../packages/ui/src/i18n/en.json';
import { KEY_ACTIONS, KEY_GROUPS, KEY_LAYOUTS, NAMED_KEYS } from '../../packages/ui/src/keys.js';
import { LANGUAGES, type Catalog } from '../../packages/ui/src/i18n/languages.js';

const root = fileURLToPath(new URL('../..', import.meta.url));

/** True when the key resolves to a string, directly or via plural forms (key_one, key_other). */
function has(key: string): boolean {
  return resolves(key) || (resolves(`${key}_one`) && resolves(`${key}_other`));
}

function resolves(key: string): boolean {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) return false;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string';
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [p] : [];
  });
}

describe('English catalog', () => {
  it('contains every literal key used with t()', () => {
    const missing: string[] = [];
    for (const dir of ['packages/ui/src', 'apps/web/src']) {
      for (const file of sourceFiles(join(root, dir))) {
        for (const m of readFileSync(file, 'utf8').matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
          if (!has(m[1]!)) missing.push(`${m[1]} (${file.slice(root.length)})`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('contains every content translation key and the dynamic backend keys', () => {
    const keys = [...contentTranslationKeys(), 'backend.webgpu', 'backend.webgl2'];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });

  it('contains the keys built at run time: sim codes, effects, unit classes, stats, victory reasons and the key settings', () => {
    const effects = [...TECHS.flatMap((x) => x.effects), ...AGES.flatMap((a) => a.effects)].map((e) => `effect.${e.kind}`);
    const keys = [
      ...[...RESEARCH_CODES, ...ADVANCE_CODES, ...TRAIN_CODES, ...UPGRADE_CODES].filter((c) => c !== 'ok'),
      ...effects,
      ...[...UNIT_CLASSES, 'all'].map((c) => `unitClass.${c}`),
      ...['hp', 'attack', 'speed'].map((s) => `stat.${s}`),
      ...VICTORY_REASONS.map((r) => `end.reason.${r}`),
      ...KEY_LAYOUTS.flatMap((l) => [`keys.layoutName.${l}`, `keys.layoutHint.${l}`]),
      ...Object.keys(KEY_GROUPS).map((g) => `keys.group.${g}`),
      ...KEY_ACTIONS.map((a) => `keys.action.${a}`),
      ...NAMED_KEYS.map((k) => `keys.name.${k}`),
    ];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
});

/** Every text of a catalog by its full key. */
function texts(catalog: Catalog, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(catalog)) {
    if (typeof value === 'string') out.set(prefix + key, value);
    else for (const [k, v] of texts(value, `${prefix}${key}.`)) out.set(k, v);
  }
  return out;
}

const PLURAL = /_(zero|one|two|few|many|other)$/;

/** The plural forms a language needs, such as one and other in English. */
function forms(id: string): string[] {
  return new Intl.PluralRules(id).resolvedOptions().pluralCategories;
}

function placeholders(text: string): string[] {
  return [...new Set([...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!))].sort();
}

describe.each(LANGUAGES.flatMap((l) => ('load' in l ? [l] : [])))('$name catalog', ({ id, load }) => {
  const english = texts(en);
  // A text with English plural forms needs the forms of this language instead.
  const expected = new Map(
    [...english].flatMap(([key, text]) => {
      if (!PLURAL.test(key)) return [[key, text] as const];
      return key.endsWith('_other') ? forms(id).map((f) => [key.replace(PLURAL, `_${f}`), text] as const) : [];
    }),
  );

  it('has every English text and no others', async () => {
    const own = texts((await load()).default);
    expect([...expected.keys()].filter((k) => !own.has(k)), 'missing').toEqual([]);
    expect([...own.keys()].filter((k) => !expected.has(k)), 'not in English').toEqual([]);
  });

  it('uses the same values in every text, and leaves none empty', async () => {
    const own = texts((await load()).default);
    const wrong = [...expected].filter(([key, text]) => {
      const mine = own.get(key) ?? '';
      return placeholders(mine).join() !== placeholders(text).join() || (mine === '') !== (text === '');
    });
    expect(wrong.map(([key]) => key)).toEqual([]);
  });
});
