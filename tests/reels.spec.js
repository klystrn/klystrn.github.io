import { test, expect } from '@playwright/test';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { reelProjects, reelHash, REEL_VERSION } from '../scripts/reels/reel-data.mjs';

// Every flagship project ("flag": true in projects.json) must have a
// transition video, and it must be current: rendered from the same title,
// years, role, skills and milestones the site shows now. If this fails,
// run `npm run reels` and commit what it writes.

const reels = JSON.parse(readFileSync(new URL('../src/data/reels.json', import.meta.url), 'utf8'));
const root = new URL('../', import.meta.url).pathname;

for (const p of reelProjects()) {
  test(`${p.sym} has a current transition video`, () => {
    const r = reels[p.sym];
    expect(r, `no reel for ${p.sym}: run npm run reels`).toBeTruthy();
    expect(r.source, `${p.sym}'s reel is out of date with projects.json: run npm run reels`).toBe(reelHash(p));
    expect(r.version, 'reel template changed since this was rendered: run npm run reels').toBe(REEL_VERSION);
    for (const f of [`public${r.mp4}`, `public${r.webm}`, `public${r.poster}`, r.social, r.social.replace('.mp4', '-poster.jpg')]) {
      expect(existsSync(root + f), `${f} is missing`).toBe(true);
      expect(statSync(root + f).size).toBeGreaterThan(10_000);
    }
  });
}

test('the project modal offers the transition without fetching the video first', async ({ page }) => {
  const videoReqs = [];
  page.on('request', (r) => /\/reels\/.*\.(mp4|webm)$/.test(r.url()) && videoReqs.push(r.url()));
  await page.goto('/paper?project=ATW');
  const play = page.getByRole('button', { name: /Play project transition/ });
  await expect(play).toBeVisible();
  await expect(page.locator('.pj-modal video')).toHaveCount(0);
  expect(videoReqs).toEqual([]);
  await play.click();
  const video = page.locator('.pj-modal video');
  await expect(video).toHaveCount(1);
  await expect.poll(() => video.evaluate((v) => v.readyState)).toBeGreaterThanOrEqual(2);
  await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0);
});

test('a project without a reel shows no player', async ({ page }) => {
  await page.goto('/paper?project=OCS');
  await expect(page.locator('.pj-modal.open')).toBeVisible();
  await expect(page.locator('.pj-reel')).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the transition opens paused, with controls', async ({ page }) => {
    await page.goto('/paper?project=TCS');
    await page.getByRole('button', { name: /Play project transition/ }).click();
    const video = page.locator('.pj-modal video');
    await expect(video).toHaveAttribute('controls', '');
    await page.waitForTimeout(600);
    expect(await video.evaluate((v) => v.paused)).toBe(true);
  });
});
