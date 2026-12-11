import { test, expect } from '@playwright/test';

/*
 * Life's interactive 3D room. Software WebGL (SwiftShader) is forced so the
 * scene renders the same on CI machines with no GPU.
 */
test.use({
  launchOptions: {
    ...(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
});

const ready = async (page) => {
  await expect(page.locator('.room3d-canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.room3d-loading')).toHaveCount(0, { timeout: 90_000 });
};

test.describe('Life 3D room', () => {
  test.setTimeout(150_000);

  test('renders the room with all five hotspots and no errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto('/life');
    await ready(page);
    await expect(page.locator('.room3d-spot')).toHaveCount(5);
    for (const name of ['Room', 'Desk', 'Shelf', 'TV wall']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('customisation persists across reloads and resets', async ({ page }) => {
    await page.goto('/life');
    await ready(page);
    await page.getByRole('button', { name: 'Customise' }).click();
    await page.locator('.room3d-panel label', { hasText: 'Night' }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('life-room-3d')));
    expect(saved.lighting).toBe('night');
    await page.reload();
    await ready(page);
    await page.getByRole('button', { name: 'Customise' }).click();
    await expect(page.locator('.room3d-panel label.on', { hasText: 'Night' })).toBeVisible();
    await page.getByRole('button', { name: 'Reset room' }).click();
    await expect(page.locator('.room3d-panel label.on', { hasText: 'Dusk' })).toBeVisible();
  });

  test('photo view toggle swaps to the still render and back', async ({ page }) => {
    await page.goto('/life');
    await ready(page);
    await page.getByRole('button', { name: 'Photo view' }).click();
    await expect(page.locator('.room-img')).toBeVisible();
    await expect(page.locator('.room3d-canvas')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.room-img')).toBeVisible();
    await page.getByRole('button', { name: 'Explore in 3D' }).click();
    await ready(page);
  });

  test('a hotspot routes to its page', async ({ page }) => {
    await page.goto('/life');
    await ready(page);
    // Second spot is the card deck; the camera flies in, then the page routes.
    await page.locator('.room3d-spot').nth(1).dispatchEvent('click');
    await expect(page).toHaveURL(/\/life\/cards$/, { timeout: 10_000 });
  });
});
