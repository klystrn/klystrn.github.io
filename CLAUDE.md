# Project memory

- Content source of truth: `src/data/*.json` (see README "Architecture" and the content-parity rule).
- **Story and Paper are archived, not deleted.** Story at `b377b6b`, Paper at `ee1e0dd`; restore
  steps in `docs/ARCHIVE.md`. Don't rebuild either from scratch if asked for again: restore it.
- Home page (`/`) is CV mode (`src/modes/cv/`). The downloadable PDF is the source of truth; the
  website CV (`src/data/cv.json` + `cv-details.json`) is its one-line version. Reginald writes the
  content himself: don't rewrite CV wording unasked. Lines marked `draft: true` are placeholders
  (including the guided-reading margin `notes`, drafted from the PDF's own wording).
- CV reading: guided (scroll-driven camera, `src/modes/cv/guided.js`) by default; flat
  (`flat.js`) for Skip, the rail switch and reduced motion. The prerendered HTML is the flat page.
- Deferred, approved for later: D3 (handwritten margin notes on the CV). Not approved: D4, F1, F4.
- Theme toggle is Codemure's Ink Bleed (github.com/codemure-official/ink-bleed-theme-changer),
  re-implemented with View Transitions in `src/lib/ink/` (the original's html2canvas snapshots
  can't follow the scroll-animated sheet).
- Tests: `npm test`. In cloud sessions set `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
