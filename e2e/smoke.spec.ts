import { expect, test, type Locator, type Page } from '@playwright/test';

declare global {
  interface Window {
    __towBench?: { entities: number; frames: number; ticks: number; backend: string };
  }
}

/**
 * Without a graphics card (`pnpm test:e2e` and CI) the browser draws in software: three frames a second, and every
 * click waits for a few of them. So only the tests tagged @draws, which look at the picture, draw there; for the
 * others the draw calls do nothing, while models, shaders and everything else load and run as always. Nor is the
 * empty picture copied to the screen buffer (`blitFramebuffer`): those copies pile up, and the next page load waited
 * 20 seconds for them. On a real graphics card (`pnpm test:e2e:webgpu`) every test draws (decision 0087).
 */
const DRAWS = { tag: '@draws' };
test.beforeEach(async ({ page }, info) => {
  if (info.project.name !== 'chromium' || info.tags.includes(DRAWS.tag)) return;
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = gl.drawRangeElements = gl.blitFramebuffer = () => undefined;
  });
});

/** Tests that draw in software do it in a small window, which is three times as fast. */
async function smallWithoutCard(page: Page, project: string): Promise<void> {
  if (project === 'chromium') await page.setViewportSize({ width: 640, height: 360 });
}

async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** As in VS Code's built-in browser: every Escape reaches the page's own scripts already prevented. */
async function preventEscape(page: Page): Promise<void> {
  await page.addInitScript(() => window.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); }));
}

/**
 * Clicks this far from the middle of the view and says whether the panel opened. The pause matters on a fast
 * machine: without it the next click takes the selection away before the panel is drawn.
 */
async function clickOpens(page: Page, panel: Locator, dx: number, dy: number): Promise<boolean> {
  await page.mouse.click(640 + dx, 360 + dy);
  await page.waitForTimeout(150);
  return panel.isVisible();
}

/** More colours than this and the scene has drawn something: an empty one has a single colour, a drawn one thousands. */
const DRAWN = 200;

/** Counts distinct colours in a sample of the scene. The panels over it are hidden first: they have hundreds of their own. */
async function distinctColours(page: Page): Promise<number> {
  const png = await page.locator('#scene').screenshot({ style: '#ui { visibility: hidden !important; }' });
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

// Without a graphics card both come to WebGL2, so only the first draws there.
for (const [name, query, expected, draws] of [
  ['forced WebGL2', '?webgl2&reveal&units=125', 'WebGL2', DRAWS],
  ['default backend', '?reveal&units=125', null, {}],
] as const) {
  test(`renders with ${name}`, draws, async ({ page }, info) => {
    await smallWithoutCard(page, info.project.name);
    const errors = await collectErrors(page);
    await page.goto(`/${query}`); // ?reveal: every unit is drawn, so the count is exact
    const backend = page.getByTestId('debug-backend');
    await expect(backend).toHaveText(/WebGPU|WebGL2/, { timeout: 20_000 });
    const want = expected ?? (info.project.name === 'webgpu-chrome' ? 'WebGPU' : null);
    if (want) await expect(backend).toHaveText(want);
    // 500 stress units plus each side's starting units (buildings are not counted).
    await expect(page.getByTestId('debug-entities')).toHaveText(/^5[0-9]{2}$/);
    await expect.poll(async () => Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, '')), { timeout: 10_000 }).toBeGreaterThan(20);
    if (draws === DRAWS || info.project.name !== 'chromium') expect(await distinctColours(page)).toBeGreaterThan(DRAWN);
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
  // The game draws its own cursors (decision 0077): a hammer while placing.
  const cursor = (selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).cursor);
  await expect(page.locator('#scene')).toHaveAttribute('data-cursor', 'work');
  expect(await cursor('#scene')).toMatch(/^url\(.+\) 7 6, pointer$/);
  expect(await cursor('body')).toMatch(/^url\(.+\) 3 2, default$/);
  expect(await cursor('[data-testid="idle-citizens"]')).toMatch(/^url\(.+\) 11 2, pointer$/);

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
  await expect(page.locator('#scene')).toHaveAttribute('data-cursor', '');
  await page.mouse.click(640, 352);
  await expect(page.getByTestId('building-panel')).toBeVisible({ timeout: 15_000 });
  await page.getByTestId('train-citizen').click();
  await expect(page.getByTestId('queue')).toBeVisible({ timeout: 15_000 });
});

test('ages and war HUD: tech tree, declaring war, score view, command palette', async ({ page }) => {
  await preventEscape(page);
  test.slow(); // slow without a graphics card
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
  // Field emblems head the lanes; every age has a band, later gates preview what they ask.
  await expect(page.getByTestId('field-military')).toBeVisible();
  await expect(page.getByTestId('age-band-gunpowder')).toContainText('Gunpowder Age');
  await expect(page.getByTestId('gate-medieval')).toContainText('Medieval Age');
  await page.getByTestId('close-modal').click();
  await expect(page.getByTestId('tech-tree')).toBeHidden();
  // Escape closes it too, even where the browser around the page has prevented the key.
  await page.getByTestId('open-tech-tree').click();
  await expect(page.getByTestId('tech-tree')).toBeVisible();
  await page.keyboard.press('Escape');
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
  // Citizens alone have no formation picker.
  await expect(page.getByTestId('formation-picker')).toHaveCount(0);
});

test('formations: soldiers get a picker; choosing one re-forms them and is kept for moves (decision 0063)', async ({ page }, info) => {
  await page.goto('/?seed=1&units=40&noai');
  await expect(page.getByTestId('debug-backend')).toHaveText(/WebGPU|WebGL2/, { timeout: 20_000 });
  await page.mouse.move(340, 160);
  await page.mouse.down();
  await page.mouse.move(940, 560, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('formation-picker')).toBeVisible();
  // Standard is the default.
  await expect(page.getByTestId('formation-standard')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('formation-current')).toHaveText('Standard');
  await page.getByTestId('formation-line').click();
  await expect(page.getByTestId('formation-line')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('formation-standard')).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('formation-current')).toHaveText('Line');
  await page.getByTestId('formation-picker').screenshot({ path: info.outputPath('formation-picker.png') });
  // A move in the chosen formation; the app must stay healthy.
  await page.mouse.click(700, 300, { button: 'right' });
  await page.waitForTimeout(3000);
  await page.locator('#scene').screenshot({ path: info.outputPath('formation-line.png') });
  await expect(page.getByTestId('formation-line')).toHaveAttribute('aria-checked', 'true');
});

test('stability and police: the conquered-city scenario shows a city under pressure', async ({ page }) => {
  await page.goto('/?scenario=unrest&noai');
  await expect(page.getByTestId('city-list')).toBeVisible({ timeout: 20_000 });
  // The list starts folded under the average, which says that a city is restless.
  await expect(page.getByTestId('average-calm')).toContainText('%');
  await expect(page.getByTestId('restless-cities')).toBeVisible();
  await expect(page.getByTestId('city-1')).toHaveCount(0);
  await page.getByTestId('toggle-cities').click();
  await expect(page.getByTestId('toggle-cities')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('city-1')).toContainText(/Unrest|Revolt/);
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-civic').click();
  await expect(page.getByTestId('build-police_station')).toBeVisible();
  await expect(page.getByTestId('build-culture_center')).toBeVisible();
});

test('city additions: the City Center shows them, and several can be queued and cancelled (decision 0073)', async ({ page }, info) => {
  test.slow(); // a full city, slow without a graphics card
  const errors = await collectErrors(page);
  await page.goto('/?scenario=works&noai');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  const panel = page.getByTestId('city-works');
  for (let dy = -15; dy <= 21; dy += 12) if (await clickOpens(page, panel, 2, dy)) break;
  await expect(panel).toBeVisible();
  // Each building of the city has its name on its own line of the list, not over the others.
  const rows = page.locator('[data-testid^="city-building-"]');
  expect(await rows.count()).toBeGreaterThan(3);
  for (const row of await rows.all()) {
    const line = (await row.boundingBox())!;
    const name = (await row.locator('.tow-city-name').boundingBox())!;
    const middle = name.y + name.height / 2;
    expect(middle).toBeGreaterThan(line.y);
    expect(middle).toBeLessThan(line.y + line.height);
  }
  // A full city with none built yet: every one is open.
  for (const id of ['bakery', 'sawmill', 'foundry', 'printing_house', 'mint', 'playhouse']) await expect(page.getByTestId(`city-work-${id}`)).toBeInViewport({ ratio: 1 });
  await page.getByTestId('city-work-bakery').hover();
  await expect(page.getByTestId('city-work-tooltip')).toContainText('+10%');
  // Orders are given and read with the clock stopped: a slow machine takes longer over a few clicks than a work takes.
  const pause = async (on: boolean): Promise<void> => {
    await page.getByTestId('toggle-pause').click();
    await expect(page.getByTestId('paused')).toBeVisible({ visible: on });
  };
  await pause(true);
  for (const id of ['bakery', 'mint', 'playhouse']) await page.getByTestId(`city-work-${id}`).click();
  await pause(false);
  await expect(page.getByTestId('city-work-playhouse')).toHaveAttribute('data-state', 'is-queued', { timeout: 10_000 });
  await pause(true);
  // One is under way; the others wait in the queue.
  await expect(page.getByTestId('city-work-bakery')).toHaveAttribute('data-state', 'is-working');
  await expect(page.getByTestId('city-work-mint')).toHaveAttribute('data-state', 'is-queued');
  await expect(page.getByTestId('city-work-playhouse')).toContainText('2');
  await page.screenshot({ path: info.outputPath('city-works.png') });
  // A click takes one off the queue; stopping the one under way starts the next.
  for (const id of ['playhouse', 'bakery']) await page.getByTestId(`city-work-${id}`).click();
  await pause(false);
  await expect(page.getByTestId('city-work-mint')).toHaveAttribute('data-state', 'is-working', { timeout: 10_000 });
  await expect(page.getByTestId('city-work-playhouse')).toHaveAttribute('data-state', 'is-ready', { timeout: 10_000 });
  await expect(page.getByTestId('city-work-bakery')).toHaveAttribute('data-state', 'is-ready', { timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('the sea: a Harbor at its top level with its towers, boats at work and the Sea Trade ladder', async ({ page }, info) => {
  test.slow(); // the harbor is found by clicking across the screen
  const errors = await collectErrors(page);
  await page.goto('/?scenario=harbor&noai&map=sapphire_isles&format=duel&seed=3');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  // The Harbor stands on the shore near the capital, which is in the middle of the view.
  const panel = page.getByTestId('harbor-panel');
  outer: for (let r = 1; r <= 9; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (await clickOpens(page, panel, dx * 40, dy * 32)) break outer;
      }
    }
  }
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('harbor-level')).toContainText('5');
  await expect(page.getByTestId('harbor-boats')).toBeVisible();
  await expect(page.getByTestId('harbor-trade')).toBeVisible();
  // The Harbor's works and the nation's Sea Trade share one column as two tabs.
  await expect(page.getByTestId('harbor-upgrades')).toBeVisible();
  await expect(page.getByTestId('harbor-tab-works')).toContainText('5/5');
  await page.screenshot({ path: info.outputPath('harbor.png') });
  await page.getByTestId('harbor-tab-trade').click();
  await expect(page.getByTestId('sea-trade')).toBeVisible();
  await expect(page.getByTestId('upgrade-sea-trade')).toHaveAttribute('aria-disabled', 'false');
  await page.getByTestId('upgrade-sea-trade').click();
  await expect(page.getByTestId('sea-trade-upgrading')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('harbor-tab-trade')).toBeInViewport();
  await page.screenshot({ path: info.outputPath('sea-trade.png') });
  expect(errors).toEqual([]);
});

test("the Age of Discovery: soldiers change with the age, and the Explorers' Guild sends a party out (decision 0086)", async ({ page }, info) => {
  test.slow(); // the Guild is found by clicking across the screen
  const errors = await collectErrors(page);
  // What the tech tree says of the next age: a normal match, as the showcase below turns an age seconds after its start.
  await page.goto('/?noai&nation=england');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('open-tech-tree').click();
  await expect(page.getByTestId('new-forms')).toContainText('Spearman → Shield Bearer');
  await page.goto('/?scenario=discovery&noai&nation=england');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('match-panel')).toContainText('Age of Discovery', { timeout: 60_000 });
  const panel = page.getByTestId('guild-panel');
  outer: for (let r = 1; r <= 6; r++) {
    for (let dy = -r; dy <= 0; dy++) {
      for (let dx = 0; dx <= r; dx++) {
        if (Math.max(dx, -dy) !== r) continue;
        if (await clickOpens(page, panel, dx * 32, dy * 24)) break outer;
      }
    }
  }
  await expect(panel).toBeVisible();
  await page.getByTestId('expedition-soldiers-short').click();
  await expect(page.getByTestId('guild-party')).toHaveText('Soldiers', { timeout: 10_000 });
  await expect(page.getByTestId('guild-back')).toBeVisible();
  await expect(page.getByTestId('expedition-knowledge-short')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByTestId('expeditions')).toBeInViewport();
  await page.screenshot({ path: info.outputPath('guild.png') });
  expect(errors).toEqual([]);
});

test('nations: the soldiers become the special unit when its age comes, under its own name (decision 0083)', async ({ page }, info) => {
  test.slow();
  const errors = await collectErrors(page);
  // The tech tree says what the next age brings: a normal match, as the showcase below turns an age seconds after its start.
  await page.goto('/?noai&nation=mongolia');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('open-tech-tree').click();
  await expect(page.getByTestId('special-arrives')).toContainText('Horse Archer');

  // The news shows for a few seconds only, which a slow machine can miss: the page itself notes that it was there.
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.body?.textContent?.includes('your Musketeer units are now Janissary units')) document.documentElement.dataset['turned'] = 'yes';
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.goto('/?scenario=nations&noai&nation=turkiye');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('age')).toHaveText('Gunpowder Age', { timeout: 60_000 });
  await expect(page.locator('html')).toHaveAttribute('data-turned', 'yes', { timeout: 20_000 });
  // The company stands below the capital: a drag over it selects soldiers, shown by their new name.
  await page.mouse.move(520, 400);
  await page.mouse.down();
  await page.mouse.move(760, 600, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('selection-panel')).toContainText('Janissary');
  await page.screenshot({ path: info.outputPath('nations.png') });
  expect(errors).toEqual([]);
});

test('heroes: the resource bar finds the hero, its Hall shows it, and only one can be had (decision 0076)', async ({ page }, info) => {
  test.slow(); // the Hall is found by clicking across the screen
  const errors = await collectErrors(page);
  // `play`: no stats overlay, which now covers the end of the wider resource bar at this width.
  await page.goto('/?scenario=heroes&noai&nation=turkiye&play');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  // The button selects the hero and moves the camera to it.
  await expect(page.getByTestId('hero-button')).toContainText('Alp');
  await page.getByTestId('hero-button').click();
  await expect(page.getByTestId('selection-panel')).toContainText('Alp');
  await expect(page.getByTestId('selection-hero')).toBeVisible();
  await page.screenshot({ path: info.outputPath('hero.png') });
  // The Hall stands up and to the left of the hero, which is in the middle of the view.
  const panel = page.getByTestId('hero-panel');
  for (const [dx, dy] of [[78, 16], [66, 16], [90, 16], [78, 28], [78, 4]] as const) {
    await page.mouse.click(640 - dx, 360 - dy);
    if (await panel.waitFor({ timeout: 3000 }).then(() => true, () => false)) break;
  }
  await expect(panel).toBeVisible();
  // The resource bar keeps clear of the match panel, the hero's button included.
  const bar = (await page.getByTestId('resource-bar').boundingBox())!;
  const side = (await page.getByTestId('match-panel').boundingBox())!;
  expect(bar.x).toBeGreaterThanOrEqual(side.x + side.width);
  await expect(page.getByTestId('train-hero')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('train-hero').hover();
  await expect(page.getByTestId('train-tooltip')).toContainText('You have a hero already');
  await page.screenshot({ path: info.outputPath('hero-hall.png') });
  // One Hall, and it stands already.
  await page.keyboard.press('Escape');
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-military').click();
  await expect(page.getByTestId('build-hero_hall')).toHaveAttribute('aria-disabled', 'true');
  expect(errors).toEqual([]);
});

test('victory types: the menu chooses them, one always stays, and the match plays by the choice (decision 0092)', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-skirmish').click();
  const conquest = page.getByTestId('menu-victory-conquest');
  const culture = page.getByTestId('menu-victory-culture');
  await expect(conquest).toHaveAttribute('aria-checked', 'true');
  await expect(culture).toHaveAttribute('aria-checked', 'true');
  await culture.click();
  await expect(culture).toHaveAttribute('aria-checked', 'false');
  // The last one stays: the control says so and does nothing.
  await expect(conquest).toHaveAttribute('aria-disabled', 'true');
  await conquest.click({ force: true });
  await expect(conquest).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('menu-start').click();
  await page.waitForURL(/play.*victory=conquest(&|$)/);
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('way-conquest')).toBeVisible();
  await expect(page.getByTestId('way-culture')).toBeHidden();
});

test("the Great Work: one of the nation's three is chosen, placed and built, and everyone's counts are shown (decision 0092)", async ({ page }, info) => {
  test.slow(); // a place for it is found by moving across the screen
  const errors = await collectErrors(page);
  await page.goto('/?scenario=greatwork&noai&nation=turkiye');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('great-work-1')).toContainText('stands');
  await expect(page.getByTestId('great-work-2')).toContainText('is building');
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-city').click();
  await page.getByTestId('build-great_work').click();
  const picker = page.getByTestId('great-work-picker');
  await expect(picker).toContainText('Topkapı Palace');
  await expect(picker).toContainText('Sultan Ahmed Mosque');
  await expect(picker).toContainText('Hagia Sophia');
  await expect.poll(() => picker.locator('img').evaluateAll((all) => all.filter((i) => (i as HTMLImageElement).naturalWidth > 0).length)).toBe(3);
  await page.screenshot({ path: info.outputPath('great-works.png') });
  await picker.getByTestId('great-work-2').click();
  await expect(picker).toBeHidden();
  await expect(page.getByTestId('placement-status')).toBeVisible();
  let placed = false;
  outer: for (const dy of [-170, 170, -110, 110]) {
    for (const dx of [0, -200, 200, -300, 300, -100, 100]) {
      await page.mouse.move(640 + dx, 360 + dy);
      try {
        await expect(page.getByTestId('placement-code')).toHaveText('Can build here', { timeout: 1500 });
      } catch {
        continue;
      }
      await page.mouse.down();
      await page.mouse.up();
      placed = true;
      break outer;
    }
  }
  expect(placed).toBe(true);
  await expect(page.getByTestId('great-work-0')).toContainText('Hagia Sophia', { timeout: 15_000 });
  await page.screenshot({ path: info.outputPath('great-work-begun.png') });
  expect(errors).toEqual([]);
});

test('city-states: the menu chooses how many, and a match shows their names, a window, gifts and war (decision 0093)', async ({ page }, info) => {
  const errors = await collectErrors(page);
  await page.goto('/');
  await page.getByTestId('menu-skirmish').click();
  await expect(page.getByTestId('menu-city-states-1')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('menu-city-states-2').click();
  await expect(page.getByTestId('menu-city-states-total')).toContainText('Up to 8');
  await page.getByTestId('menu-format-duel').click();
  await expect(page.getByTestId('menu-city-states-total')).toContainText('Up to 4');
  await page.getByTestId('menu-start').click();
  await expect(page).toHaveURL(/citystates=2/);

  await page.goto('/?scenario=citystates&noai&nation=turkiye&seed=1');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('open-diplomacy').click();
  const strip = page.getByTestId('city-states');
  await expect(strip.getByRole('button')).toHaveCount(4);

  // One gift short of a friend: the gift makes one, and its share of the power is had.
  await strip.getByTestId('city-state-ragusa').click();
  const window = page.getByTestId('city-state-window');
  await expect(window.getByTestId('city-state-name')).toHaveText('Ragusa');
  await expect(window.getByTestId('city-state-guards')).toHaveText('24 / 24');
  // Its picture and all it says leave room for what can be done, on a short screen too.
  await expect(window.getByTestId('city-state-picture')).toBeVisible();
  await expect(window.getByTestId('city-state-look')).toBeInViewport({ ratio: 1 });
  await window.getByTestId('city-state-gift').click();
  await expect(window.getByTestId('city-state-status')).toHaveText('Your friend');
  await expect(window.getByTestId('city-state-have')).toBeVisible();
  await expect(page.getByTestId('event-feed')).toContainText('Ragusa is your friend now');

  // War is asked twice, and the city's name on the map says so too.
  await window.getByTestId('city-state-all').click();
  await strip.getByTestId('city-state-samarkand').click();
  await window.getByTestId('city-state-look').click();
  await expect(page.getByTestId('city-name-samarkand')).toBeVisible();
  await window.getByTestId('city-state-war').click();
  await window.getByTestId('city-state-war-confirm').click();
  await expect(window.getByTestId('city-state-peace')).toBeVisible();
  await expect(window.getByTestId('city-state-gift')).toBeDisabled();
  await expect(page.getByTestId('city-name-samarkand')).toHaveClass(/is-war/);
  await page.screenshot({ path: info.outputPath('city-state.png') });
  expect(errors).toEqual([]);
});

test('siege: the Workshop is locked in the first age; the siege scenario opens it, at its top level (decision 0072)', async ({ page }, info) => {
  test.slow(); // the Workshop is found by clicking across the screen
  const errors = await collectErrors(page);
  await page.goto('/?noai&format=duel&seed=1');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-military').click();
  await expect(page.getByTestId('build-lock-siege_workshop')).toBeVisible();

  await page.goto('/?scenario=siege&noai&format=duel&seed=1');
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('idle-citizens').click({ modifiers: ['Shift'] });
  await page.getByTestId('build-tab-military').click();
  await expect(page.getByTestId('build-siege_workshop')).toBeVisible();
  await expect(page.getByTestId('build-lock-siege_workshop')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  // The Workshop stands in front of the capital, which is in the middle of the view: below it on screen.
  const panel = page.getByTestId('siege-panel');
  outer: for (let dy = 2; dy <= 12; dy++) {
    for (const dx of [0, -1, 1, -2, 2]) {
      if (await clickOpens(page, panel, dx * 40, dy * 24)) break outer;
    }
  }
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('siege-level')).toContainText('Arsenal');
  await page.screenshot({ path: info.outputPath('siege-workshop.png') });
  expect(errors).toEqual([]);
});

test('alerts: an attack on the conquered city shows a located event and a minimap ping', async ({ page }) => {
  test.slow(); // triple the configured timeout: 180 s locally, 540 s in CI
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
  // The title menu: multiplayer is there but not yet playable.
  await expect(page.getByTestId('menu-multiplayer')).toBeDisabled();
  // Saved games are a screen of their own.
  await page.getByTestId('menu-saves-open').click();
  await expect(page.getByTestId('menu-saves')).toContainText('No saved games yet');
  await page.getByTestId('menu-saves-close').click();
  await expect(page.getByTestId('menu-saves')).toBeHidden();
  // Skirmish: the player's nation starts as random.
  await page.getByTestId('menu-skirmish').click();
  await expect(page.getByTestId('menu-nation')).toContainText('Random nation');
  await expect(page.getByTestId('menu-powers')).toBeHidden();
  await page.getByTestId('menu-nation').click();
  // A nation under the pointer shows what it is good at beside the list; "random" shows nothing.
  await page.getByTestId('menu-nation-france').hover();
  await expect(page.getByTestId('menu-nation-aside')).toContainText('Gendarme');
  await page.getByTestId('menu-nation-random').hover();
  await expect(page.getByTestId('menu-nation-aside')).toBeHidden();
  await page.getByTestId('menu-nation-england').click();
  await expect(page.getByTestId('menu-nation-aside')).toBeHidden();
  await expect(page.getByTestId('menu-nation')).toContainText('England');
  // What the nation is good at (decision 0083).
  await expect(page.getByTestId('menu-powers')).toContainText('Longbowman');
  await page.getByTestId('menu-difficulty-hard').click();
  await page.getByTestId('menu-format-duel').click();
  await page.getByTestId('menu-side-1-nation').click();
  await page.getByTestId('menu-side-1-nation-france').click();
  await expect(page.getByTestId('menu-side-1-nation')).toContainText('France');
  // The land: its character, and its size for a duel (decision 0068).
  // It starts as random; the window lists every land and shows the focused one in full.
  await expect(page.getByTestId('menu-map-name')).toHaveText('Random land');
  await expect(page.getByTestId('menu-map-pool')).toContainText('Iron Ridges');
  await page.getByTestId('menu-map-change').click();
  await expect(page.getByTestId('map-picker-random')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('map-picker-iron_ridges').click();
  await expect(page.getByTestId('map-picker-metal')).toHaveAttribute('data-level', '3');
  // Escape leaves the window without choosing, and keeps the skirmish screen.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('map-picker')).toBeHidden();
  await expect(page.getByTestId('menu-map-name')).toHaveText('Random land');
  await page.getByTestId('menu-map-open').click();
  await page.getByTestId('map-picker-silver_sea').click();
  await expect(page.getByTestId('map-picker-desc')).toContainText('sea in the middle');
  await page.getByTestId('map-picker-choose').click();
  await expect(page.getByTestId('map-picker')).toBeHidden();
  await expect(page.getByTestId('menu-map-name')).toHaveText('Silver Sea');
  await expect(page.getByTestId('menu-map-water')).toHaveAttribute('data-level', '3');
  await expect(page.getByTestId('menu-map-size')).toContainText('192 × 192 tiles for 2 sides');
  await page.getByTestId('menu-start').click();
  await page.waitForURL(/play.*nation=england.*difficulty=hard.*format=duel.*map=silver_sea.*ai=france/);
  await expect(page.getByTestId('match-panel')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('debug-overlay')).toBeHidden();
  // A duel: one other side in the relations list.
  await expect(page.getByTestId('relations').locator('.tow-side')).toHaveCount(1);
  await expect(page.getByTestId('relations')).toContainText('France');

  // The game menu: the land at a glance; Stay closes it, Leave goes back to the main menu.
  await page.getByTestId('open-saves').click();
  await expect(page.getByTestId('game-menu-map')).toHaveText('Silver Sea');
  await page.getByTestId('main-menu').click();
  await page.getByTestId('game-menu-stay').click();
  await expect(page.getByTestId('game-menu')).toBeHidden();
  await page.getByTestId('open-saves').click();
  await page.getByTestId('main-menu').click();
  await page.getByTestId('confirm-main-menu').click();
  await expect(page.getByTestId('main-menu-screen')).toBeVisible({ timeout: 10_000 });
});

test('main menu: settings are remembered, and a bad save comes back with a reason', async ({ page }) => {
  await preventEscape(page);
  await page.goto('/?saveError=save.corrupt');
  // The saves dialog opens by itself with the reason, over the menu.
  await expect(page.getByTestId('save-notice')).toContainText('damaged');
  await page.getByTestId('menu-saves-close').click();
  await expect(page.getByTestId('menu-saves')).toBeHidden();
  await expect(page.getByTestId('menu-version')).toHaveText(/^Version \d+\.\d+\.\d+$/);
  await expect(page.getByTestId('menu-star')).toHaveAttribute('href', 'https://github.com/fatihunlu/truce-or-war');
  await page.getByTestId('menu-settings-open').click();
  await expect(page.getByTestId('menu-star')).toBeHidden();
  await page.getByTestId('setting-edge').uncheck();
  // Music has a switch and a level of its own (decision 0075); it is on at first.
  await expect(page.getByTestId('setting-music')).toBeChecked();
  await expect(page.getByTestId('setting-sound')).toBeChecked();
  await page.getByTestId('setting-battle-volume').fill('30');
  // The song list (decision 0079): five songs, all on; turn one off and move another to the top.
  await page.getByTestId('songs-edit').click();
  const songs = page.getByTestId('song-list').locator('li');
  await expect(songs).toHaveCount(5);
  await page.getByTestId('song-on-candlelit-court').uncheck();
  await page.getByTestId('song-up-autumn-orchard').click();
  await page.getByTestId('song-up-autumn-orchard').click();
  await expect(songs.first()).toContainText('1. Autumn Orchard');
  await expect(page.getByTestId('songs-count')).toHaveText('4 of 5 songs on');
  await page.getByTestId('setting-music').uncheck();
  await expect(page.getByTestId('setting-music-volume')).toBeDisabled();
  await page.getByTestId('setting-sound').uncheck();
  await expect(page.getByTestId('setting-volume')).toBeDisabled();
  await page.goto('/');
  await page.getByTestId('menu-settings-open').click();
  await expect(page.getByTestId('setting-edge')).not.toBeChecked();
  await expect(page.getByTestId('setting-music')).not.toBeChecked();
  await expect(page.getByTestId('setting-sound')).not.toBeChecked();
  await expect(page.getByTestId('setting-battle-volume')).toHaveValue('30');
  await page.getByTestId('songs-edit').click();
  await expect(page.getByTestId('song-list').locator('li').first()).toContainText('1. Autumn Orchard');
  await expect(page.getByTestId('song-on-candlelit-court')).not.toBeChecked();
  await page.getByTestId('songs-reset').click();
  await expect(page.getByTestId('song-list').locator('li').first()).toContainText('1. Hearth Songs');
  await expect(page.getByTestId('songs-count')).toHaveText('5 of 5 songs on');
  await expect(page.getByTestId('song-list').locator('li').last()).toContainText('plays in battle');
  // Escape steps back to the title menu, from a slider too.
  await page.getByTestId('setting-battle-volume').focus();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('setting-battle-volume')).toBeHidden();
  await expect(page.getByTestId('menu-settings-open')).toBeVisible();
});

test('language: Turkish shows at once, is remembered, and holds in a match', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-settings-open').click();
  const language = page.getByTestId('setting-language');
  await expect(language).toHaveText('English');
  await language.click();
  await page.getByTestId('setting-language-tr').click();
  // The settings stay open, now in Turkish (decision 0082).
  await expect(page.getByTestId('settings')).toContainText('Hemen değişir');
  await expect(language).toHaveText('Türkçe');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.goto('/?play&noai');
  await expect(page.getByTestId('open-saves')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#ui')).toContainText('Teknoloji Ağacı');
  // Back to English from the menu of a running match, without a reload.
  await page.getByTestId('open-saves').click();
  await page.getByTestId('game-menu-settings').click();
  // Escape closes the open list, not the menu around it; then choose with the keyboard.
  await language.click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('setting-language-en')).toBeHidden();
  await expect(language).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(page.locator('#ui')).toContainText('Tech tree');
  await expect(page.getByTestId('setting-language')).toBeVisible();
  await expect(page.locator('#ui')).not.toContainText('Teknoloji Ağacı');
});

test('keys: a layout is chosen, a key is changed, and both are remembered', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-settings-open').click();
  // WASD moves the camera unless the player says otherwise (decision 0090).
  await expect(page.getByTestId('setting-keys-wasd')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('keys-edit').click();
  const stop = page.getByTestId('key-set-stop');
  await expect(stop).toHaveText('H');
  await stop.click();
  await expect(stop).toHaveText('Press a key');
  await page.keyboard.press('Escape');
  await expect(stop).toHaveText('H');
  await expect(page.getByTestId('settings')).toBeVisible();
  // A key in use is refused, by name.
  await stop.click();
  await page.keyboard.press('KeyG');
  await expect(page.getByTestId('key-problem')).toHaveText('G is already used for: Attack-move');
  await stop.click();
  await page.keyboard.press('KeyU');
  await expect(stop).toHaveText('U');
  await expect(page.getByTestId('key-problem')).toBeHidden();
  await page.reload();
  await page.getByTestId('menu-settings-open').click();
  await page.getByTestId('keys-edit').click();
  await expect(stop).toHaveText('U');
  // The other layout has keys of its own, and comes back after a reload too.
  await page.getByTestId('setting-keys-classic').click();
  await expect(stop).toHaveText('S');
  await page.reload();
  await page.getByTestId('menu-settings-open').click();
  await expect(page.getByTestId('setting-keys-classic')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('setting-keys-wasd').click();
  await page.getByTestId('keys-edit').click();
  await page.getByTestId('key-back-stop').click();
  await expect(stop).toHaveText('H');
  await expect(page.getByTestId('keys-reset')).toBeHidden();
});

test('orders by key: the army holds and patrols, buildings and tabs have keys, in both layouts', async ({ page }) => {
  const errors = await collectErrors(page);
  await page.goto('/?scenario=heroes&noai&nation=turkiye&play');
  await expect(page.getByTestId('clock')).not.toHaveText('0:00', { timeout: 20_000 });
  const active = /tow-active/;
  const hold = page.getByTestId('cmd-hold');
  const patrol = page.getByTestId('cmd-patrol');
  await page.keyboard.press('Control+Shift+KeyA');
  await expect(page.getByTestId('selection-count')).toHaveText(/^\d+ units? selected$/);
  await expect(hold).not.toHaveClass(active);
  // Hold position and patrol (decision 0091): the card shows the order the soldiers keep to.
  await page.keyboard.press('KeyB');
  await expect(hold).toHaveClass(active);
  await page.keyboard.press('KeyN');
  await expect(patrol).toHaveClass(active);
  await page.mouse.click(760, 420);
  await expect(hold).not.toHaveClass(active);
  await expect(patrol).toHaveClass(active);
  await page.keyboard.press('KeyH');
  await expect(patrol).not.toHaveClass(active);
  // An idle citizen, the next tab of buildings, and the first tile of it.
  await page.keyboard.press('Escape');
  await page.keyboard.press('.');
  await expect(page.getByTestId('build-tab-economy')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('build-tab-civic')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('KeyQ');
  await expect(page.getByTestId('placement-status')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('placement-status')).toBeHidden();
  // The classic layout, chosen in the middle of the match: H now holds. While a key is being chosen, the match does not hear it.
  await page.getByTestId('open-saves').click();
  await page.getByTestId('game-menu-settings').click();
  await page.getByTestId('setting-keys-classic').click();
  await page.getByTestId('keys-edit').click();
  await page.getByTestId('key-set-pause').click();
  await page.keyboard.press('KeyT');
  await expect(page.getByTestId('key-problem')).toContainText('Tech tree');
  await expect(page.getByTestId('settings')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('settings')).toBeHidden();
  await page.keyboard.press('Control+Shift+KeyA');
  await page.keyboard.press('KeyH');
  await expect(hold).toHaveClass(active);
  expect(errors).toEqual([]);
});

test('closing the tab in a running match asks first; going to the menu does not', async ({ page }) => {
  const asked: string[] = [];
  page.on('dialog', (d) => {
    asked.push(d.type());
    void d.accept();
  });
  await page.goto('/?play&noai');
  await expect(page.getByTestId('clock')).not.toHaveText('0:00', { timeout: 20_000 });
  await page.mouse.click(640, 360);
  await page.reload();
  expect(asked).toEqual(['beforeunload']);
  await expect(page.getByTestId('clock')).not.toHaveText('0:00', { timeout: 20_000 });
  await page.mouse.click(640, 360);
  await page.getByTestId('open-saves').click();
  await page.getByTestId('main-menu').click();
  await page.getByTestId('confirm-main-menu').click();
  await expect(page.getByTestId('main-menu-screen')).toBeVisible({ timeout: 20_000 });
  expect(asked).toHaveLength(1);
});

test('graphics quality: auto picks a level, each level renders, and the choice is remembered', DRAWS, async ({ page }, info) => {
  await smallWithoutCard(page, info.project.name);
  test.slow(); // triple the configured timeout: 180 s locally, 540 s in CI
  const errors = await collectErrors(page);
  await page.goto('/?reveal');
  const level = page.getByTestId('debug-quality');
  await expect(level).toHaveText(/^(Low|Medium|High)$/, { timeout: 20_000 });
  // Auto: software rendering (CI) starts low, WebGPU on a real GPU high.
  if (info.project.name === 'webgpu-chrome') await expect(level).toHaveText('High');
  await page.getByTestId('open-saves').click();
  await page.getByTestId('game-menu-settings').click();
  await expect(page.getByTestId('setting-graphics-auto')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('setting-graphics-hint')).toContainText('on this device');
  // High (ambient occlusion, the large shadow map) is far too slow for software rendering; it runs on the real-GPU project.
  const levels = info.project.name === 'webgpu-chrome' ? (['High', 'Medium', 'Low'] as const) : (['Medium', 'Low'] as const);
  for (const name of levels) {
    const id = name.toLowerCase();
    await page.getByTestId(`setting-graphics-${id}`).click();
    // Software rendering draws Medium at about one frame a second: give the switch time.
    await expect(level).toHaveText(name, { timeout: 20_000 });
    // A few frames at this level: shaders build and draw without errors.
    const tick = Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, ''));
    await expect.poll(async () => Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, '')), { timeout: 15_000 }).toBeGreaterThan(tick + 5);
    expect(await distinctColours(page)).toBeGreaterThan(DRAWN);
  }
  await page.goto('/');
  await page.getByTestId('menu-settings-open').click();
  await expect(page.getByTestId('setting-graphics-low')).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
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
  // P and Space do the same; the score has a key of its own.
  for (const key of ['KeyP', 'Space']) {
    await page.locator('body').press(key);
    await expect(page.getByTestId('paused')).toBeVisible();
    await page.locator('body').press(key);
    await expect(page.getByTestId('paused')).toBeHidden();
  }
  await page.keyboard.press('KeyL');
  await expect(page.getByTestId('score-view')).toBeVisible();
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
  test.slow(); // triple the configured timeout: 180 s locally, 540 s in CI
  await page.goto('/');
  await page.getByTestId('menu-skirmish').click();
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
  test.slow(); // triple the configured timeout: 180 s locally, 540 s in CI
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
