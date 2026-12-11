# klystrn.github.io — Reginald Tan portfolio (v2)

Personal portfolio: one canonical dataset, three renderers.

- **Story** (`/`) — cinematic autobiographical comic (storyboard edition)
- **Paper** (`/paper`) — light editorial scroll site (to be replaced by a CV mode)
- **Tech** (`/tech`) — dark IDE simulation with a working terminal
- **Finance** (`/finance`) — dark brokerage terminal with watchlist + charts
- **Life** (`/life`) — a photorealistic room render with interactive hotspots (photography,
  card-throwing minigame, watch story)
- **Playground** (`/playground`) — optional Material & Light Bench (see below)

## Architecture

All content lives in `src/data/*.json` (identity, experience, education, projects, skills, awards,
certs, testimonials, timeline, feed, headers). **Content parity rule:** add a fact once in data and
it appears in all three modes; if a fact exists in only one mode, that's a bug. Components are
furniture only — no hardcoded content strings outside `src/data/`.

Reference doc: `docs/CONTENT-DOC-reginald-v4.md` (authoritative content source, kept in sync with
`src/data/`). Outstanding items: `KNOWN-GAPS.md`.

### Story mode (in production — preview at `/story`)

Story mode is a cinematic autobiographical comic with its **own** content source, outside the
content parity rule above. Paper/CV, Tech and Finance keep sharing the canonical `src/data` facts.
The Story script tells the same life as narrative, so it may phrase, sequence or omit facts
differently, but it must not contradict them. `scripts/story/build.py` warns when the script and
`src/data` disagree.

- Script: `docs/STORY-SCRIPT.md` (Chapter → Story → Scene → Panel, plus optional Arcs; format in
  `docs/story/SCHEMA.md`)
- Testimonial letters: `docs/story/letters/`
- Art registry: `public/story/manifest.json`
- Compiler/validator: `python3 scripts/story/build.py` → `src/story/story.json` (generated)
- Working docs, edit list and plan: `docs/story/`
- Claude skill: `.claude/skills/portfolio-story-content-update/`

**Story mode is the home page** (`/`, storyboard edition — pencil sketches stand in for the
final art). Chapter and side-story deep links: `/story/chapter/<slug>`, `/story/arc/<slug>`.
**Paper** lives at `/paper` until the CV mode replaces it; old `/?project=` and `/?xp=` links
redirect there. The only external dependency of Story mode is image/video generation for the
art; every caption, button, frame, easter egg and scroll effect is code in `src/modes/story/`.
Photos featured on the site are kept in `media/story/` (see its README).

### Playground (`/playground`)

The Material & Light Bench: an optional design lab, linked from the nav ("Lab", desktop/tablet)
and a small card near the end of `/paper`. It never replaces a landing page and stays out of Story.

- Code: `src/modes/playground/` (`Playground.jsx` page, `render.js` Canvas 2D renderer,
  `viewState.js` view state + reducer, `manifest.js` objects/presets/asset slots, `Poster.jsx`
  static fallback). Copy: `src/data/playground.json`; card copy: `headers.json` → `playground`.
- All four objects are drawn in code, so the route works with no asset files. Generated assets plug
  into `manifest.js`: put transparent PNG cutouts under `public/playground/objects/` and set
  `photo.src`; put the paper-stack clip and poster under `public/playground/clips/` and set
  `PRESETS['paper-desk'].clip`. Photos load only when picked; the clip only on "Play". A photo that
  fails to load falls back to the drawn object.
- Tests: `tests/playground.spec.js`.

### Project transitions (`npm run reels`)

Every flagship project (`"flag": true` in `projects.json`) has a 6-second transition video, rendered
from its own data (title, sector, years, role, status, skills, milestones), nothing typed in by hand.
Paper's project modal shows the poster with a "Play project transition" button; the video is fetched
only on click, and opens paused under reduced motion.

| File | Use |
| --- | --- |
| `public/reels/<id>.mp4` | 1920×1080 H.264: decks, LinkedIn, email, anywhere. Live at `reginaldtan.com/reels/<id>.mp4` |
| `public/reels/<id>.webm` | VP9 copy the site prefers (smaller) |
| `public/reels/<id>-poster.jpg` | final frame, for thumbnails |
| `media/reels/<id>-4x5.mp4` (+ poster) | 1080×1350 portrait cut for social feeds (kept in the repo, not deployed) |

Template: `scripts/reels/reel.html` (every frame is a pure function of time); renderer:
`scripts/reels/render.mjs` (headless Chromium + ffmpeg, which must be on `PATH`; about 35 s per
project). Add or edit a flagship project, then run `npm run reels` and commit the output.
`tests/reels.spec.js` fails if any flagship has no video, or one rendered from older data.
`ONLY=atw npm run reels` re-renders one project.

## Develop

```
npm install
npm run dev        # local dev server
npm run build      # production build to dist/
```

## Deploy

GitHub Pages via Actions (`.github/workflows/deploy.yml`) on push to `main`. This is a user-root
Pages site, so `vite.config.js` keeps `base: '/'`. `public/CNAME` points the deploy at
`reginaldtan.com` (routed via Route 53); GitHub Pages serves that file to tell Pages about the
custom domain.

## Analytics (optional)

`src/lib/analytics.js` is a thin GA4 wrapper, gated entirely on a `VITE_GA_ID` env var. With it
unset (the default), every call is a no-op — nothing loads, nothing sends. To turn it on:

1. Create a GA4 property, get its Measurement ID (`G-XXXXXXX`).
2. Add it as a repo secret: Settings → Secrets and variables → Actions → `VITE_GA_ID`.
3. The deploy workflow already passes it through to the build (`env: VITE_GA_ID` in
   `deploy.yml`) — next push to `main` picks it up automatically.

Tracked events: `page_view` (route change), `mode_switch`, `resume_download`, `contact_click`,
`project_view`, `experience_view`, `trade_ticket_fill`.
