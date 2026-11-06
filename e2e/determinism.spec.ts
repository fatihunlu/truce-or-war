/**
 * Cross-browser determinism: the same replay must produce the same state
 * hashes in this browser as in Node (where the fixture was recorded).
 */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = JSON.parse(readFileSync(new URL('../tools/fixtures/determinism-replay.json', import.meta.url), 'utf8')) as {
  finalHash: string;
  checkpoints: { tick: number; hash: string }[];
};

declare global {
  interface Window {
    __towDeterminism?: { finalHash: string; checkpoints: { tick: number; hash: string }[]; ok: boolean; ms: number };
  }
}

test('replay hashes match the Node recording', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.goto('/determinism.html');
  await page.waitForFunction(() => window.__towDeterminism, null, { timeout: 110_000 });
  const r = (await page.evaluate(() => window.__towDeterminism))!;
  info.annotations.push({ type: 'replay ms', description: r.ms.toFixed(0) });
  expect(r.checkpoints).toEqual(fixture.checkpoints);
  expect(r.finalHash).toBe(fixture.finalHash);
  expect(r.ok).toBe(true);
});
