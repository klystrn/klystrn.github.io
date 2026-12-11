// What a project transition shows, taken straight from src/data — nothing
// is typed into the video by hand. Shared by the renderer (render.mjs) and
// the test that checks every flagship has a current reel (tests/reels.spec.js).
//
// Only public card-level facts are used: title, sector, years, role, status,
// skills and milestone labels. No `private` notes, no illustrative numbers.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(root + p, 'utf8'));

const years = (p) => {
  const to = String(p.to).toUpperCase() === 'NOW' ? 'now' : p.to;
  return p.from === to ? String(p.from) : `${p.from}–${to}`;
};

export function reelProjects() {
  const projects = readJson('src/data/projects.json');
  const identity = readJson('src/data/identity.json');
  return projects
    .filter((p) => p.flag)
    .map((p, i) => ({
      id: p.id,
      sym: p.sym,
      index: i + 1,
      title: p.title,
      sector: p.sector,
      years: years(p),
      role: p.role,
      status: p.status,
      skills: p.skills.slice(0, 4),
      miles: (p.miles || []).map((m) => m[1]).slice(0, 3),
      name: identity.name,
    }));
}

// Changes whenever anything shown in a reel changes, so a stale video is
// caught by the test instead of quietly disagreeing with the site.
export const reelHash = (r) =>
  createHash('sha1').update(JSON.stringify(r)).digest('hex').slice(0, 12);

export const REEL_VERSION = 1; // bump when the template's look changes
