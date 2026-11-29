/**
 * Catalog completeness: every literal t('key') in UI code and every
 * translation key referenced by content exists in the English catalog.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AGES, TECHS, UNIT_CLASSES, VICTORY_REASONS, contentTranslationKeys } from '@truce-or-war/content';
import { ADVANCE_CODES, RESEARCH_CODES, TRAIN_CODES, UPGRADE_CODES } from '@truce-or-war/sim';
import en from '../../packages/ui/src/i18n/en.json';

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

  it('contains the keys built at run time: sim codes, effects, unit classes, stats and victory reasons', () => {
    const effects = [...TECHS.flatMap((x) => x.effects), ...AGES.flatMap((a) => a.effects)].map((e) => `effect.${e.kind}`);
    const keys = [
      ...[...RESEARCH_CODES, ...ADVANCE_CODES, ...TRAIN_CODES, ...UPGRADE_CODES].filter((c) => c !== 'ok'),
      ...effects,
      ...[...UNIT_CLASSES, 'all'].map((c) => `unitClass.${c}`),
      ...['hp', 'attack', 'speed'].map((s) => `stat.${s}`),
      ...VICTORY_REASONS.map((r) => `end.reason.${r}`),
    ];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
});
