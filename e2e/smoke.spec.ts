import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __towBench?: { entities: number; frames: number; ticks: number; backend: string };
  }
}

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Counts distinct colours in a screenshot sample to prove the scene drew something. */
async function distinctColours(page: Page): Promise<number> {
  const png = await page.locator('#scene').screenshot();
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    const set = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) set.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return set.size;
  }, png.toString('base64'));
}

for (const [name, query, expected] of [
  ['forced WebGL2', '?webgl2&reveal&units=125', 'WebGL2'],
  ['default backend', '?reveal&units=125', null],
] as const) {
  test(`renders with ${name}`, async ({ page }, info) => {
    const errors = await collectErrors(page);
    await page.goto(`/${query}`); // ?reveal: every unit is drawn, so the count is exact
    const backend = page.getByTestId('debug-backend');
    await expect(backend).toHaveText(/WebGPU|WebGL2/, { timeout: 20_000 });
    const want = expected ?? (info.project.name === 'webgpu-chrome' ? 'WebGPU' : null);
    if (want) await expect(backend).toHaveText(want);
    // 500 stress units plus each side's starting units (buildings are not counted).
    await expect(page.getByTestId('debug-entities')).toHaveText(/^5[0-9]{2}$/);
    await expect.poll(async () => Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, '')), { timeout: 10_000 }).toBeGreaterThan(20);
    expect(await distinctColours(page)).toBeGreaterThan(20);
    info.annotations.push({ type: 'backend', description: (await backend.textContent()) ?? '' });
    await page.locator('#scene').screenshot({ path: info.outputPath('scene.png') });
    expect(errors).toEqual([]);
  });
}

test('benchmark mode produces a JSON result', async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto('/?webgl2&bench=3');
  await expect(page.getByTestId('bench-done')).toBeVisible({ timeout: 30_000 });
  const result = await page.evaluate(() => window.__towBench);
  expect(result?.entities).toBeGreaterThanOrEqual(500);
  expect(result?.frames).toBeGreaterThan(0);
  expect(result?.ticks).toBeGreaterThan(30);
});

test('box selection, move order and clearing', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByTestId('debug-backend')).toHaveText(/WebGPU|WebGL2/, { timeout: 20_000 });
  await expect(page.getByTestId('selection-count')).toHaveText('No units selected');
  await expect(page.getByTestId('minimap')).toBeVisible();
  // The camera starts over the home area, so a large central box catches own units.
  await page.mouse.move(340, 160);
  await page.mouse.down();
  await page.mouse.move(940, 560, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('selection-count')).toHaveText(/^\d+ units? selected$/);
  const selected = Number((await page.getByTestId('selection-count').textContent())!.split(' ')[0]);
  expect(selected).toBeGreaterThan(5);
  await page.locator('#scene').screenshot({ path: info.outputPath('selection.png') });
  // Double-click narrows to one kind.
  await page.mouse.dblclick(640, 360);
  // Right-click issues a move; the app must stay healthy.
  await page.mouse.click(700, 420, { button: 'right' });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('selection-count')).toHaveText('No units selected');
});
