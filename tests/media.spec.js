import { test, expect } from '@playwright/test';

// The Market City reveal must cost visitors nothing until they ask for it:
// poster only on load, the clip only on hover/focus, never with reduced motion.
test.describe('project media', () => {
  test('poster loads, clip waits for hover, modal shows clip and stills', async ({ page }) => {
    const videos = [];
    page.on('request', (r) => /\.(mp4|webm)$/.test(r.url()) && videos.push(r.url()));
    await page.goto('/paper');
    const card = page.locator('.pj.has-media');
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('.pmedia img')).toHaveJSProperty('complete', true);
    expect(videos).toHaveLength(0);

    await card.hover();
    await expect(card.locator('.pmedia')).toHaveClass(/is-playing/);
    expect(videos.length).toBeGreaterThan(0);

    await card.click();
    const modal = page.locator('.pj-modal.open');
    await expect(modal.locator('video')).toHaveCount(1);
    await expect(modal.locator('.pstill img')).toHaveCount(4);
    for (const alt of await modal.locator('.pstill img').evaluateAll((els) => els.map((e) => e.alt))) {
      expect(alt.length).toBeGreaterThan(10);
    }
  });

  test('reduced motion never fetches video', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const videos = [];
    page.on('request', (r) => /\.(mp4|webm)$/.test(r.url()) && videos.push(r.url()));
    await page.goto('/paper?project=ATW');
    await expect(page.locator('.pj-modal.open .pmedia img')).toBeVisible();
    await page.locator('.pj.has-media').hover({ force: true });
    await page.waitForTimeout(500);
    expect(videos).toHaveLength(0);
    await ctx.close();
  });
});
