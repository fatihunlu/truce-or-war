/**
 * The CI browser job runs in the Playwright Docker image, whose browsers only
 * work with the matching Playwright version. Fail fast when they drift apart.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

describe('CI Playwright image', () => {
  it('matches the installed @playwright/test version', () => {
    const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
    const tag = /mcr\.microsoft\.com\/playwright:v([\d.]+)-/.exec(ci)?.[1];
    const installed = (require('@playwright/test/package.json') as { version: string }).version;
    expect(tag).toBe(installed);
  });
});
