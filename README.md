# klystrn.github.io — Reginald Tan portfolio (v2)

Personal portfolio: one canonical dataset, three renderers.

- **CV** (`/`) — the home page: the CV as a sheet of paper floating in space. Scrolling moves a
  camera over it that reads line by line (zoom in, pan across each line, margin notes); click or
  highlight any line for the full wording; ends on the whole sheet as navigation
- **Tech** (`/tech`) — dark IDE simulation with a working terminal
- **Finance** (`/finance`) — dark brokerage terminal with watchlist + charts
- **Life** (`/life`) — a photorealistic room render with interactive hotspots (photography,
  card-throwing minigame, watch story)

## Architecture

All content lives in `src/data/*.json` (identity, experience, education, projects, skills, awards,
certs, testimonials, timeline, feed, headers). **Content parity rule:** add a fact once in data and
it appears in all three modes; if a fact exists in only one mode, that's a bug. Components are
furniture only — no hardcoded content strings outside `src/data/`.

Reference doc: `docs/CONTENT-DOC-reginald-v4.md` (authoritative content source, kept in sync with
`src/data/`). Outstanding items: `KNOWN-GAPS.md`.

### CV mode (home page)

- **Two CVs.** The *downloadable* CV is the PDF (`cv.json` → `pdf`): the source of truth. The
  *website* CV is its lighter one-line version: `src/data/cv.json` (one line per entry, `==text==`
  marks a highlighter phrase, `hidden: true` keeps an entry off the site) and
  `src/data/cv-details.json` (the PDF's full wording and "go deeper" links, shown in the panels and
  loaded on demand). When the PDF changes, update both files to match it.
- Code: `src/modes/cv/` (sheet, panel, selection toolbar, end overview). Two reading modes:
  `guided.js` (default: the sheet is pinned and a scroll-driven camera reads it line by line,
  lighting highlights and showing the `notes` from `cv.json`) and `flat.js` (a plain scrolling
  page: "Skip to the full CV", the rail's Flat switch, and reduced motion).
- Prerendered: `npm run build` renders `/` into `dist/index.html` (`src/entry-server.jsx`,
  `scripts/prerender.mjs`) so the CV text is there before JavaScript; the client hydrates it.
- Shared links: `/?open=<id>` opens a panel, `/?q=<text>` scrolls to and flashes that line. Old
  Paper links (`/?project=`, `/?xp=`) go to Finance and the CV panels. Tech accepts `/tech?file=<id>`.
- Theme toggle: `src/chrome/ThemeToggle.jsx` + `src/lib/ink/`, adapted from Codemure's Ink Bleed
  (MIT, licence in that folder).
- `tests/perf.spec.js` holds the home page's JS/CSS budget.

### Archived: Story and Paper

Story mode (the cinematic comic) was the home page until 2026-11-24 and is now archived in git
history at commit `b377b6b`. See `docs/ARCHIVE.md` for what was removed and how to restore it.
`/story/*` redirects to `/`. Paper (the editorial site) is archived too, at `ee1e0dd`;
`/paper` redirects to `/`.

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
