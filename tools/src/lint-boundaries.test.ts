/**
 * Proves that the ESLint rules reject banned APIs and boundary violations,
 * so a violation fails CI rather than relying on review.
 */
import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const eslint = new ESLint({ cwd: root });

async function ruleIds(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'fatal');
}

describe('lint boundaries', () => {
  for (const pkg of ['sim', 'ai']) {
    const file = `packages/${pkg}/src/__lint_probe__.ts`;

    it.each([
      ['Math.random', 'export const v = Math.random();', 'no-restricted-properties'],
      ['Math.sqrt', 'export const v = Math.sqrt(2);', 'no-restricted-properties'],
      ['Math.sin', 'export const v = Math.sin(1);', 'no-restricted-properties'],
      ['Date', 'export const v = Date.now();', 'no-restricted-globals'],
      ['performance', 'export const v = performance.now();', 'no-restricted-globals'],
      ['setTimeout', 'setTimeout(() => {}, 1);', 'no-restricted-globals'],
      ['** operator', 'export const f = (a: number) => a ** 2;', 'no-restricted-syntax'],
      ['three import', "import * as T from 'three';\nexport const v = T;", 'no-restricted-imports'],
      ['react import', "import * as R from 'react';\nexport const v = R;", 'no-restricted-imports'],
    ])(`${pkg}: rejects %s`, async (_name, code, rule) => {
      expect(await ruleIds(code, file)).toContain(rule);
    });

    it(`${pkg}: allows integer Math`, async () => {
      const code = 'export const v = Math.imul(Math.trunc(3.5), Math.max(1, Math.abs(-2)));';
      expect(await ruleIds(code, file)).toEqual([]);
    });
  }

  it('sim may not import ai', async () => {
    const code = "import * as A from '@truce-or-war/ai';\nexport const v = A;";
    expect(await ruleIds(code, 'packages/sim/src/__lint_probe__.ts')).toContain('no-restricted-imports');
  });

  it('render may not import sim', async () => {
    const code = "import * as S from '@truce-or-war/sim';\nexport const v = S;";
    expect(await ruleIds(code, 'packages/render/src/__lint_probe__.ts')).toContain('no-restricted-imports');
  });

  it('protocol may not import sim', async () => {
    const code = "import * as S from '@truce-or-war/sim';\nexport const v = S;";
    expect(await ruleIds(code, 'packages/protocol/src/__lint_probe__.ts')).toContain('no-restricted-imports');
  });

  it('ui and app JSX may not contain hardcoded text', async () => {
    for (const file of ['packages/ui/src/__lint_probe__.tsx', 'apps/web/src/__lint_probe__.tsx']) {
      expect(await ruleIds('export const A = () => <div>Hello</div>;', file)).toContain('no-restricted-syntax');
      expect(await ruleIds('export const A = () => <div title="Hi" />;', file)).toContain('no-restricted-syntax');
    }
    const ok = "declare const t: (k: string) => string;\nexport const A = () => <div title={t('a.b')}>{t('a.b')}</div>;";
    expect(await ruleIds(ok, 'packages/ui/src/__lint_probe__.tsx')).toEqual([]);
  });

  it('render may use Math.sin (cosmetic only)', async () => {
    expect(await ruleIds('export const v = Math.sin(1);', 'packages/render/src/__lint_probe__.ts')).toEqual([]);
  });
});
