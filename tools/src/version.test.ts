/**
 * The version at the foot of the main menu comes from apps/web/package.json. A new release starts with
 * its note, so this reminds whoever writes one to raise the version too.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const order = (v: string): number => v.split('.').reduce((n, part) => n * 1000 + Number(part), 0);

describe('the game\'s version', () => {
  it('is that of the newest release note', () => {
    const { version } = JSON.parse(readFileSync(new URL('../../apps/web/package.json', import.meta.url), 'utf8')) as { version: string };
    const notes = readdirSync(new URL('../../docs/releases/', import.meta.url)).flatMap((f) => /^v(\d+\.\d+\.\d+)\.md$/.exec(f)?.[1] ?? []);
    expect(version).toBe(notes.sort((a, b) => order(a) - order(b)).pop());
  });
});
