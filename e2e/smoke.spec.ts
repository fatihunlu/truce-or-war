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
  await page.goto('/?seed=1');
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

test('economy by hand: select idle citizens, place a farm, train a citizen', async ({ page }, info) => {
  await page.goto('/?seed=1');
  await expect(page.getByTestId('resource-bar')).toBeVisible({ timeout: 20_000 });
  const timber = async () => Number((await page.getByTestId('stock-timber').textContent())!.replace(/\D/g, ''));
  const before = await timber();

  // Shift-click the idle button selects every idle citizen; the build menu appears.
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await expect(page.getByTestId('selection-count')).toHaveText(/^\d+ units? selected$/);
  await page.getByTestId('build-farm').click();
  await expect(page.getByTestId('placement-status')).toBeVisible();

  // Sweep the cursor around the capital (screen centre) until the Worker says the spot is valid.
  let placed: { x: number; y: number } | null = null;
  outer: for (const dy of [90, -90, 140, -140]) {
    for (const dx of [-160, 160, -240, 240, 0]) {
      await page.mouse.move(640 + dx, 360 + dy);
      try {
        await expect(page.getByTestId('placement-code')).toHaveText('Can build here', { timeout: 1500 });
      } catch {
        continue;
      }
      await page.mouse.down();
      await page.mouse.up();
      placed = { x: 640 + dx, y: 360 + dy };
      break outer;
    }
  }
  expect(placed).not.toBeNull();
  await expect(page.getByTestId('placement-status')).toBeHidden();
  await expect.poll(timber, { timeout: 15_000 }).toBeLessThan(before);
  // With the citizens still selected, the new foundation under the cursor offers them work.
  await page.mouse.move(placed!.x + 1, placed!.y);
  await expect(page.getByTestId('hover-hint')).toContainText('Right-click: help build', { timeout: 5_000 });
  await page.screenshot({ path: info.outputPath('farm.png') });

  // Select the capital and queue a citizen.
  await page.keyboard.press('Escape');
  await page.mouse.click(640, 352);
  await expect(page.getByTestId('building-panel')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('train-citizen').click();
  await expect(page.getByTestId('queue')).toBeVisible({ timeout: 15_000 });
});

test('ages and war HUD: tech tree, declaring war, score view, command palette', async ({ page }) => {
  await page.goto('/?noai');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('age')).toHaveText('Ancient Age');
  // Age advancement is one click from the main screen, disabled until the requirements are met.
  await expect(page.getByTestId('quick-advance-age')).toContainText('Classical');
  await expect(page.getByTestId('quick-advance-age')).toBeDisabled();

  // The tech tree lists every field and shows effects from content data.
  await page.keyboard.press('KeyT');
  await expect(page.getByTestId('tech-tree')).toBeVisible();
  await expect(page.getByTestId('tech-census')).toContainText('Population cap +10');
  await expect(page.getByTestId('advance-age')).toBeDisabled();
  await page.getByTestId('close-modal').click();
  await expect(page.getByTestId('tech-tree')).toBeHidden();

  // Matches start Neutral; declaring war takes a confirmation.
  await page.getByTestId('open-diplomacy').click();
  await page.getByTestId('propose-trade-2').click();
  await expect(page.getByTestId('side-2')).toContainText('waiting for an answer', { timeout: 10_000 });
  await page.getByTestId('declare-war-1').click();
  await page.getByTestId('confirm-war-1').click();
  await expect(page.getByTestId('diplomacy')).toContainText('At war', { timeout: 10_000 });
  await expect(page.getByTestId('relations')).toContainText('At war');
  await page.getByTestId('close-diplomacy').click();

  await page.getByTestId('open-score').click();
  await expect(page.getByTestId('score-table')).toBeVisible();
  await page.keyboard.press('Escape');

  // Selecting units shows the command palette.
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await expect(page.getByTestId('command-palette')).toBeVisible();
  await expect(page.getByTestId('cmd-attack-move')).toBeVisible();
});

test('stability and police: the conquered-city scenario shows a city under pressure', async ({ page }) => {
  await page.goto('/?scenario=unrest&noai');
  await expect(page.getByTestId('city-list')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('city-1')).toContainText(/Unrest|Revolt/);
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-civic').click();
  await expect(page.getByTestId('build-police_station')).toBeVisible();
  await expect(page.getByTestId('build-culture_center')).toBeVisible();
});

test('alerts: an attack on the conquered city shows a located event and a minimap ping', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await collectErrors(page);
  await page.goto('/?scenario=unrest&noai');
  await expect(page.getByTestId('city-list')).toBeVisible({ timeout: 20_000 });
  // The enemy soldiers march on the city; their first blows raise an alert there.
  const located = page.getByTestId('event-feed-located').first();
  await expect(located).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId('minimap-ping').first()).toBeAttached();
  await located.click();
  await page.keyboard.press('Backspace');
  expect(errors).toEqual([]);
});

test('save and load: a saved match continues from where it was', async ({ page }) => {
  await page.goto('/?noai&seed=4');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await expect(page.getByTestId('clock')).not.toHaveText('0:00', { timeout: 20_000 });
  await page.waitForTimeout(3000);
  await page.getByTestId('open-saves').click();
  await page.getByTestId('save-game').click();
  await expect(page.getByTestId('save-notice')).toContainText('Game saved', { timeout: 10_000 });
  const row = page.locator('[data-testid^="save-manual-"]');
  await expect(row).toHaveCount(1);
  const load = page.locator('[data-testid^="load-manual-"]');
  await load.click();
  // The load URL turns into a resume URL once the first resume save is stored.
  await page.waitForURL(/load=|resume=/);
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  const [minutes, seconds] = (await page.getByTestId('clock').textContent())!.split(':').map(Number);
  expect(minutes! * 60 + seconds!).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('population')).toBeVisible();
});

test('main menu: choose a nation and difficulty, start, and return', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu-screen')).toBeVisible();
  await page.getByTestId('menu-nation').click();
  await page.getByTestId('menu-nation-england').click();
  await expect(page.getByTestId('menu-nation')).toContainText('England');
  await page.getByTestId('menu-difficulty-hard').click();
  await page.getByTestId('menu-format-duel').click();
  await page.getByTestId('menu-side-1-nation').click();
  await page.getByTestId('menu-side-1-nation-france').click();
  await expect(page.getByTestId('menu-side-1-nation')).toContainText('France');
  // Saved games open from the settings card.
  await page.getByTestId('menu-saves-open').click();
  await expect(page.getByTestId('menu-saves')).toContainText('No saved games yet');
  await page.getByTestId('menu-saves-close').click();
  await expect(page.getByTestId('menu-saves')).toBeHidden();
  await page.getByTestId('menu-start').click();
  await page.waitForURL(/play.*nation=england.*difficulty=hard.*format=duel.*ai=france/);
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('debug-overlay')).toBeHidden();
  // A duel: one other side in the relations list.
  await expect(page.getByTestId('relations').locator('.tow-side')).toHaveCount(1);
  await expect(page.getByTestId('relations')).toContainText('France');

  await page.getByTestId('open-saves').click();
  await page.getByTestId('main-menu').click();
  await page.getByTestId('confirm-main-menu').click();
  await expect(page.getByTestId('main-menu-screen')).toBeVisible({ timeout: 10_000 });
});

test('main menu: settings are remembered, and a bad save comes back with a reason', async ({ page }) => {
  await page.goto('/?saveError=save.corrupt');
  // The saves dialog opens by itself with the reason, over the menu.
  await expect(page.getByTestId('save-notice')).toContainText('damaged');
  await page.getByTestId('menu-saves-close').click();
  await expect(page.getByTestId('menu-saves')).toBeHidden();
  await page.getByTestId('setting-edge').uncheck();
  await page.goto('/');
  await expect(page.getByTestId('setting-edge')).not.toBeChecked();
});

test('pause stops the clock', async ({ page }) => {
  await page.goto('/?noai&seed=2');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('toggle-pause').click();
  await expect(page.getByTestId('paused')).toBeVisible();
  // The stats readout refreshes four times a second: let it catch up with the pause.
  await page.waitForTimeout(600);
  const before = await page.getByTestId('debug-tick').textContent();
  await page.waitForTimeout(1500);
  expect(await page.getByTestId('debug-tick').textContent()).toBe(before);
  await page.getByTestId('toggle-pause').click();
  await expect(page.getByTestId('paused')).toBeHidden();
  await expect(page.getByTestId('debug-tick')).not.toHaveText(before!, { timeout: 5000 });
});

test('guided match: steps advance, highlight controls and can be skipped', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-tutorial').click();
  await expect(page.getByTestId('tutorial-step-welcome')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('tutorial-next').click();
  await expect(page.getByTestId('tutorial-step-selectCitizens')).toBeVisible();
  await expect(page.getByTestId('idle-citizens')).toHaveClass(/tow-highlight/);
  await page.getByTestId('tutorial-citizens').click();
  await expect(page.getByTestId('tutorial-step-farm')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('build-farm')).toHaveClass(/tow-highlight/, { timeout: 5000 });
  await page.getByTestId('tutorial-skip').click();
  await expect(page.getByTestId('tutorial-step-camp')).toBeVisible();
  await page.getByTestId('tutorial-close').click();
  await expect(page.getByTestId('tutorial')).toBeHidden();
});

test('failures: no model file falls back to plain shapes, a broken start shows a way out', async ({ page }) => {
  await page.route('**/models.json', (r) => r.abort());
  await page.goto('/?noai&seed=5');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('loading-screen')).toBeHidden({ timeout: 20_000 });
  await expect(page.getByTestId('fatal-screen')).toBeHidden();

  await page.addInitScript(() => {
    (window as unknown as { Worker: unknown }).Worker = class {
      constructor() {
        throw new Error('no workers here');
      }
    };
  });
  await page.goto('/?noai&seed=6');
  await expect(page.getByTestId('fatal-screen')).toContainText('no workers here', { timeout: 10_000 });
  await page.getByTestId('fatal-menu').click();
  await expect(page.getByTestId('main-menu-screen')).toBeVisible({ timeout: 10_000 });
});

test('a save that no longer exists returns to the menu with the reason', async ({ page }) => {
  await page.goto('/?load=gone');
  await expect(page.getByTestId('save-notice')).toContainText('no longer exists', { timeout: 10_000 });
});

/** Seconds on the HUD clock. */
async function clockSeconds(page: Page): Promise<number> {
  const [minutes, seconds] = (await page.getByTestId('clock').textContent())!.split(':').map(Number);
  return minutes! * 60 + seconds!;
}

/** Waits until the match has run past its first regular resume save (every 10 seconds). */
async function pastResumeSave(page: Page): Promise<void> {
  await expect.poll(() => clockSeconds(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(12);
}

test('reload: the match goes on where it was, and the menu offers to continue it', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('menu-start').click();
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.waitForURL(/\?resume=/);
  await pastResumeSave(page);
  await page.reload();
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  expect(page.url()).toMatch(/\?resume=/);
  expect(await clockSeconds(page)).toBeGreaterThanOrEqual(10);
  await expect(page.getByTestId('debug-overlay')).toBeHidden();

  await page.getByTestId('open-saves').click();
  await page.getByTestId('main-menu').click();
  await page.getByTestId('confirm-main-menu').click();
  await expect(page.getByTestId('menu-continue')).toBeVisible({ timeout: 10_000 });
  await page.getByTestId('menu-continue-start').click();
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  expect(await clockSeconds(page)).toBeGreaterThanOrEqual(10);
});

test('reload: the guided match comes back at the same step', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('menu-tutorial').click();
  await expect(page.getByTestId('tutorial-step-welcome')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('tutorial-next').click();
  await expect(page.getByTestId('tutorial-step-selectCitizens')).toBeVisible();
  await pastResumeSave(page);
  await page.reload();
  await expect(page.getByTestId('tutorial-step-selectCitizens')).toBeVisible({ timeout: 20_000 });
  expect(await clockSeconds(page)).toBeGreaterThanOrEqual(10);
});
