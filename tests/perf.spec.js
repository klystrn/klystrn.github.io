import { test, expect } from '@playwright/test';

// Performance budget for the home page (O5). Numbers are uncompressed bytes, set with
// ~10% headroom over the current build; raise them on purpose, not by accident.
const BUDGET = { script: 425_000, stylesheet: 130_000 };

test('the CV text is in the HTML itself, before any JavaScript runs', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toContain('id="cv-name"');
  expect(html).toContain('J.P. Morgan');
  expect(html).toContain('Imperium, Quantitative Trading Research Platform');
});

test('the home page stays inside its JavaScript and CSS budget', async ({ page }) => {
  const bytes = { script: 0, stylesheet: 0 };
  const urls = [];
  page.on('response', async (r) => {
    const type = r.request().resourceType();
    urls.push(r.url());
    if (type in bytes) {
      try {
        bytes[type] += (await r.body()).length;
      } catch {
        /* redirected or aborted */
      }
    }
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  expect(bytes.script, `JS on first load: ${bytes.script} bytes`).toBeLessThan(BUDGET.script);
  expect(bytes.stylesheet, `CSS on first load: ${bytes.stylesheet} bytes`).toBeLessThan(BUDGET.stylesheet);
  // Other modes and the panel wording load on demand, never with the home page.
  for (const chunk of ['Tech-', 'Finance-', 'Life-', 'Paper-', 'cv-details-', 'proxy-']) {
    expect(urls.some((u) => u.includes(`/assets/${chunk}`)), `${chunk} loaded on first visit`).toBe(false);
  }
});

test('the home page hydrates the prerendered markup without errors', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('#cv-name')).toBeVisible();
  expect(errors).toEqual([]);
});
