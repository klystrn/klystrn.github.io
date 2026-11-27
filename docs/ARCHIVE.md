# Archived features

Features taken off the site but kept in git history so they can be restored.

## Story mode (storyboard edition)

Archived 2026-11-24. The cinematic autobiographical comic that was the home page from
`0c36007` until this archive. Shelved as a possible future feature; CV mode is the home page now.

- **Last full version:** commit `b377b6b` on `main` ("Story: draft Batch C-1 proposal").
  View it on GitHub: `https://github.com/klystrn/klystrn.github.io/tree/b377b6b`
- **What was removed** (all of it lives at `b377b6b`):
  - Site code and data: `src/modes/story/`, `src/story/`, `public/story/`
  - Script, letters, storyboards, Storyboard Room viewer, plans: `docs/STORY-SCRIPT.md`, `docs/story/`
  - Featured photo originals: `media/story/`
  - Compiler and media tools: `scripts/story/`
  - Tests: `tests/story.spec.js`
  - Claude skill: `.claude/skills/portfolio-story-content-update/`
  - Routing: `/` → Story, `/story`, `/story/chapter/:chapter`, `/story/arc/:arc`, Paper at `/paper`
- **Now:** `/story/*` redirects to `/` (the CV). Paper is back at `/paper`, off the nav.

### Restore

```bash
git checkout b377b6b -- src/modes/story src/story public/story docs/STORY-SCRIPT.md docs/story media/story scripts/story tests/story.spec.js .claude/skills/portfolio-story-content-update
```

Then re-add the routes in `src/App.jsx` (lazy `Story` import; `/story`, `/story/chapter/:chapter`,
`/story/arc/:arc`), add `story` back to `ModeContext.jsx`'s mode mapping, and run
`python3 scripts/story/build.py` to regenerate `src/story/story.json`. `git show 0c36007 --
src/App.jsx src/chrome` shows exactly how it was wired when it was the home page.

## Paper mode

Archived 2026-11-27. The editorial scroll site (`.mv`): hero, timeline, experience cards,
project grid, skills constellation, testimonials. It was the home page before the CV, then lived
at `/paper` off the nav.

- **Last full version:** commit `ee1e0dd` (on this repo's history: "CV mode is the home page").
- **What was removed:** `src/modes/paper/` (Paper, Modal, Constellation, Furniture), its route,
  and every Paper-only CSS rule (selectors on `.mv`, `.pj-modal`, `.sk-`, `#constel`,
  `#root-paper`) from `src/styles/global.css` and `src/styles/enhancements.css`. Its tests
  (stat tiles, constellation keyboard, `?project=`/`?xp=` modals) went with it.
- **Kept:** `body[data-mode="paper"]` styles, which Life still uses for its chrome, and the data
  in `src/data/*.json` that Tech and Finance read.
- **Now:** `/paper` redirects to `/`. Old Paper links go to their new homes: `/?xp=jpmc` →
  `/?open=jpm`, `/?xp=saf` → `/?open=guards`, any other `?xp=` → `/tech?file=<id>`,
  `/?project=<SYM>` → `/finance?sym=<SYM>`.

### Restore

```bash
git checkout ee1e0dd -- src/modes/paper src/styles/global.css src/styles/enhancements.css
```

Then re-add `const Paper = lazy(() => import('./modes/paper/Paper'))` and its `/paper` route in
`src/App.jsx`, `paper: '/paper'` in `ModeContext.jsx`, and the old legacy redirect in
`src/modes/cv/CV.jsx` (`git show ee1e0dd -- src/App.jsx src/chrome src/modes/cv/CV.jsx`). Restoring
the two stylesheets wholesale also drops any CSS changed since; diff them first.

