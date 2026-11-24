// Prerender the home page (the CV) into dist/index.html so the first paint is real,
// crawlable text before any JavaScript runs. Runs after `vite build` and the SSR build
// of src/entry-server.jsx (see package.json "build").
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { render } = await import(pathToFileURL(resolve(root, 'dist-ssr/entry-server.js')).href);
const file = resolve(root, 'dist/index.html');
const html = readFileSync(file, 'utf8');
const marker = '<div id="root"></div>';
if (!html.includes(marker)) throw new Error('prerender: #root placeholder not found in dist/index.html');
const app = render('/');
writeFileSync(file, html.replace(marker, `<div id="root">${app}</div>`));
rmSync(resolve(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`prerender: / -> dist/index.html (${(app.length / 1024).toFixed(1)} KB of HTML)`);
