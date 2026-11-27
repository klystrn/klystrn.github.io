import { test, expect } from '@playwright/test';

// The CV home page: interactions (U2–U5, F2, F5) and the shared-link formats.

const settle = (page) => page.waitForTimeout(400);
// Hydrated, motion set up, listeners attached.
const ready = (page) => page.locator('.cv-root[data-ready]').waitFor({ state: 'attached' });
// Out of the hero, where the sheet sits still (in the hero it floats and tilts).
const toSheet = async (page) => {
  await ready(page);
  await page.locator('.cv-hero button.cv-btn').click();
  await page.waitForFunction(() => document.querySelector('.cv-root').classList.contains('is-reading'));
  await settle(page);
};

test.describe('CV page', () => {
  test('a clickable line opens its panel with the full CV wording, and Esc closes it', async ({ page }) => {
    await page.goto('/');
    await toSheet(page);
    await page.locator('.cv-sheet-wrap [data-item="jpm"] .cv-link').click();
    const panel = page.locator('.cv-panel [role="dialog"]');
    await expect(panel.locator('h2')).toHaveText('J.P. Morgan');
    await expect(panel.locator('.cv-panel__bullets li').first()).toContainText('Corporate & Investment Bank');
    await expect(panel.locator('h2')).toBeFocused();
    await expect(page).toHaveURL(/\?open=jpm$/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.cv-panel.is-open')).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
  });

  test('a section header opens a section overview', async ({ page }) => {
    await page.goto('/');
    await toSheet(page);
    await page.locator('#cv-projects .cv-sec__title .cv-link').click();
    await expect(page.locator('.cv-panel h2')).toHaveText('Projects');
    await expect(page.locator('.cv-panel__list li')).toHaveCount(2); // Market City is hidden until it's written
  });

  test('highlighting text shows the toolbar; "Explain this" opens that line', async ({ page }) => {
    await page.goto('/');
    await toSheet(page);
    const line = page.locator('.cv-sheet-wrap [data-item="frats"] .cv-item__line');
    await line.scrollIntoViewIfNeeded();
    await settle(page);
    await line.evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    });
    const bar = page.locator('.cv-selbar');
    await expect(bar.locator('button')).toHaveText(['Explain this', 'Copy', 'Share link']);
    await bar.locator('button', { hasText: 'Explain this' }).click();
    await expect(page.locator('.cv-panel h2')).toContainText('FRATS');
  });

  test('a shared ?q= link lands on that line; ?open= opens a panel', async ({ page }) => {
    await page.goto('/?q=' + encodeURIComponent('quant research platform'));
    const line = page.locator('.cv-sheet-wrap [data-item="imperium"]');
    await expect(line).toHaveClass(/is-found/);
    await expect(line).toBeInViewport();
    await page.goto('/?open=guards');
    await expect(page.locator('.cv-panel h2')).toHaveText('Guards Formation, Singapore Army');
  });

  test('a "Read as" lens dims what it is not about', async ({ page }) => {
    await page.goto('/');
    await toSheet(page);
    await page.locator('.cv-lens button', { hasText: 'Finance & markets' }).click();
    await expect(page.locator('.cv-sheet-wrap [data-item="tya"]')).toHaveCSS('opacity', '0.25');
    await expect(page.locator('.cv-sheet-wrap [data-item="jpm"]')).toHaveCSS('opacity', '1');
  });

  test('guided reading: arrows step line by line, lighting highlights and notes', async ({ page }) => {
    await page.goto('/');
    await page.locator('.cv-root[data-ready="guided"]').waitFor({ state: 'attached' });
    // Page 1, header, Education, then the first entry.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(700);
    }
    const np = page.locator('.cv-sheet-wrap [data-item="np"]');
    await expect(np).toHaveClass(/is-current/);
    await expect(page.locator('.cv-rail__list li.is-on')).toHaveText('Education');
    // Reading across the line lights its highlight and shows its margin note.
    await page.mouse.wheel(0, 300);
    await expect(np.locator('mark.hl')).toHaveClass(/is-lit/);
    await expect(page.locator('.cv-note[data-note-for="np"]')).toHaveClass(/is-on/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.cv-sheet-wrap [data-item="sst"]')).toHaveClass(/is-current/);
  });

  test('"Skip to the full CV" switches to the flat page, and the rail switches back', async ({ page }) => {
    await page.goto('/');
    await page.locator('.cv-root[data-ready="guided"]').waitFor({ state: 'attached' });
    await page.locator('.cv-hero button.cv-btn').click();
    await expect(page.locator('.cv-root')).not.toHaveClass(/is-guided/);
    await expect(page.locator('.cv-root[data-ready="flat"]')).toBeAttached();
    await page.locator('.cv-mode button', { hasText: 'Guided' }).click();
    await expect(page.locator('.cv-root[data-ready="guided"]')).toBeAttached();
  });

  test('the end overview jumps back into the sheet and pins the other modes', async ({ page }) => {
    await page.goto('/');
    await page.locator('#cv-overview').scrollIntoViewIfNeeded();
    await expect(page.locator('.cv-pin')).toHaveCount(3);
    await page.locator('.cv-end .cv-mini-sec[data-sec="skills"]').click();
    await expect(page.locator('#cv-skills')).toBeInViewport();
  });

  test('panel links go deeper into the other modes', async ({ page }) => {
    await page.goto('/?open=jpm');
    await page.locator('.cv-panel__links a', { hasText: 'in Tech' }).click();
    await expect(page).toHaveURL(/\/tech\?file=jpmc$/);
    await expect(page.locator('.etab.on')).not.toContainText('README');
  });

  test('the theme toggle switches theme (ink spread) and T does too', async ({ page }) => {
    await page.goto('/');
    await ready(page);
    await page.locator('.theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.waitForTimeout(1700);
    await page.keyboard.press('t');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
