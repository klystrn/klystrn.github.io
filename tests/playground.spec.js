import { test, expect } from '@playwright/test';

// The Material & Light Bench (/playground). Each test maps to one line of
// the brief's "done when" list.

const lightOut = (page) => page.locator('.pg-range output').first();
const reset = (page) => page.getByRole('button', { name: 'Reset' });

test('first view fetches no video, photo or texture assets', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/playground', { waitUntil: 'networkidle' });
  await expect(page.locator('canvas.pg-canvas')).toBeVisible();
  const media = urls.filter((u) => /\.(mp4|webm|mov|png|jpe?g|webp|avif)(\?|$)/i.test(u) || u.includes('/playground/'));
  expect(media.filter((u) => !u.endsWith('/playground'))).toEqual([]);
  await expect(page.locator('video')).toHaveCount(0);
});

test('every control works from the keyboard, and Reset restores the first view', async ({ page }) => {
  await page.goto('/playground');
  await expect(reset(page)).toBeDisabled();
  await expect(lightOut(page)).toHaveText('20');

  // preset radios: arrow keys move through the group
  await page.locator('input[name=pg-preset][value=paper-desk]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.pg-stage')).toHaveAttribute('data-preset', 'signal-lab');
  await expect(page.locator('input[name=pg-object][value=glass]')).toBeChecked();

  // object radios
  await page.locator('input[name=pg-object][value=glass]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('input[name=pg-object][value=metal]')).toBeChecked();

  // light slider
  const before = Number(await lightOut(page).textContent());
  await page.getByRole('slider', { name: /Light position/ }).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(lightOut(page)).toHaveText(String(before + 2));

  // texture slider + framing
  await page.getByRole('slider', { name: /Brushing/ }).focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.pg-range output').nth(1)).toHaveText('0');
  await page.locator('input[name=pg-framing][value=editorial]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.pg-stage')).toHaveClass(/framing-tight/);

  await reset(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pg-stage')).toHaveAttribute('data-preset', 'paper-desk');
  await expect(page.locator('input[name=pg-object][value=paper]')).toBeChecked();
  await expect(page.locator('.pg-stage')).toHaveClass(/framing-editorial/);
  await expect(lightOut(page)).toHaveText('20');
  await expect(reset(page)).toBeDisabled();
});

test('dragging across the stage moves the light', async ({ page }) => {
  await page.goto('/playground');
  const box = await page.locator('.pg-stage').boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await expect(lightOut(page)).toHaveText('90');
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 740 } });
  test('a tap on the stage moves the light; option labels respond to taps', async ({ page }) => {
    await page.goto('/playground');
    const box = await page.locator('.pg-stage').boundingBox();
    await page.touchscreen.tap(box.x + box.width * 0.75, box.y + box.height * 0.5);
    await expect(lightOut(page)).toHaveText('75');
    await page.locator('label.pg-object-opt', { hasText: 'Chrome knot' }).tap();
    await expect(page.locator('input[name=pg-object][value=knot]')).toBeChecked();
  });
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('preset and light changes land immediately; no clip is needed', async ({ page }) => {
    await page.goto('/playground');
    await page.getByRole('button', { name: 'Right' }).click();
    await expect(lightOut(page)).toHaveText('85', { timeout: 50 });
    await page.locator('label.pg-preset-opt', { hasText: 'Market Black' }).click();
    const dur = await page.locator('.pg-seg button').first().evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(dur).toBe('0s');
    await expect(page.locator('.pg-stage')).toHaveAttribute('data-preset', 'market-black');
    await expect(page.locator('video')).toHaveCount(0);
  });
});

test.describe('narrow screen', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('the stage keeps room and labels stay readable, with no sideways scroll', async ({ page }) => {
    await page.goto('/playground');
    const stage = await page.locator('.pg-stage').boundingBox();
    expect(stage.width).toBeGreaterThan(320);
    expect(stage.height).toBeGreaterThan(stage.width); // portrait stage on phones
    const sizes = await page.locator('.pg-opt-t, .pg-range span, .pg-seg button').evaluateAll((els) =>
      els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('the nav pill still fits on Paper', async ({ page }) => {
    await page.goto('/paper');
    const pill = await page.locator('.nav-wrap .pill').boundingBox();
    const toggle = await page.locator('.theme-toggle').boundingBox();
    expect(pill.x).toBeGreaterThanOrEqual(0);
    expect(toggle.x + toggle.width).toBeLessThanOrEqual(360);
  });
});

test('if the canvas cannot draw, the static poster shows instead', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/playground');
  await expect(page.locator('svg.pg-fallback')).toBeVisible();
  await expect(page.locator('canvas.pg-canvas')).toHaveCount(0);
});

test('the portfolio still opens on the work; the Playground is an optional stop', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.pg')).toHaveCount(0);
  await page.goto('/paper');
  const card = page.locator('a.pg-card');
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await expect(page).toHaveURL(/\/playground$/);
  await expect(page.locator('.pg-stage')).toBeVisible();
  await page.goto('/paper');
  await page.locator('.tab-btn.lab-btn').click();
  await expect(page).toHaveURL(/\/playground$/);
});
