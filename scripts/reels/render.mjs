// Renders a transition video for every flagship project (projects.json
// `flag: true`) from scripts/reels/reel.html, frame by frame, then encodes
// it with ffmpeg. Run: npm run reels  (needs ffmpeg on PATH).
//
// Output, per project <id>:
//   public/reels/<id>.mp4          16:9 1920×1080 H.264 — site, decks, LinkedIn, anywhere
//   public/reels/<id>.webm         16:9 VP9 — smaller copy the site prefers
//   public/reels/<id>-poster.jpg   last frame, shown before play
//   media/reels/<id>-4x5.mp4       1080×1350 portrait cut for social feeds (not deployed)
//   media/reels/<id>-4x5-poster.jpg
// and src/data/reels.json, which the site reads and tests/reels.spec.js checks.
//
// Optional: ONLY=atw,tcs to render a subset; FPS=30 (default).

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { reelProjects, reelHash, REEL_VERSION } from './reel-data.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const FPS = Number(process.env.FPS || 30);
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const FORMATS = [
  { key: 'landscape', w: 1920, h: 1080, dir: 'public/reels', suffix: '' },
  { key: 'portrait', w: 1080, h: 1350, dir: 'media/reels', suffix: '-4x5' },
];

function ffmpeg(args) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => p.on('close', (c) => (c ? rej(new Error(`ffmpeg exited ${c}`)) : res())));
  return { stdin: p.stdin, done };
}

async function encodeFrames(page, duration, outBase, webm) {
  const frames = Math.round(duration * FPS);
  const enc = [
    ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
      '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${outBase}.mp4`]),
  ];
  if (webm) {
    enc.push(ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0',
      '-row-mt', '1', '-pix_fmt', 'yuv420p', `${outBase}.webm`]));
  }
  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => window.render(t), i / FPS);
    const png = await page.screenshot({ type: 'png' });
    for (const e of enc) if (!e.stdin.write(png)) await new Promise((r) => e.stdin.once('drain', r));
  }
  enc.forEach((e) => e.stdin.end());
  await Promise.all(enc.map((e) => e.done));
}

const reelsPath = root + 'src/data/reels.json';
const manifest = existsSync(reelsPath) ? JSON.parse(readFileSync(reelsPath, 'utf8')) : {};
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });
const template = pathToFileURL(root + 'scripts/reels/reel.html').href;

for (const p of reelProjects()) {
  if (only && !only.includes(p.id)) continue;
  for (const f of FORMATS) {
    mkdirSync(root + f.dir, { recursive: true });
    await page.setViewportSize({ width: f.w, height: f.h });
    await page.goto(template);
    await page.evaluate(([proj, fmt]) => window.setup(proj, fmt), [p, f.key]);
    const duration = await page.evaluate(() => window.DURATION);
    const base = `${root}${f.dir}/${p.id}${f.suffix}`;
    process.stdout.write(`${p.sym} ${f.key} … `);
    await encodeFrames(page, duration, base, f.key === 'landscape');
    await page.evaluate((t) => window.render(t), duration);
    await page.screenshot({ path: `${base}-poster.jpg`, type: 'jpeg', quality: 88 });
    console.log('done');
  }
  manifest[p.sym] = {
    id: p.id,
    duration: 6,
    mp4: `/reels/${p.id}.mp4`,
    webm: `/reels/${p.id}.webm`,
    poster: `/reels/${p.id}-poster.jpg`,
    social: `media/reels/${p.id}-4x5.mp4`,
    source: reelHash(p),
    version: REEL_VERSION,
  };
}
await browser.close();

const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
writeFileSync(reelsPath, JSON.stringify(sorted, null, 2) + '\n');
console.log(`wrote src/data/reels.json (${Object.keys(sorted).length} reels)`);
