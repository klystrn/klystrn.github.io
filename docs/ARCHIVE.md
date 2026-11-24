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
- **Now:** `/story/*` and `/paper` redirect to `/` (query string kept, so old `?project=`/`?xp=`
  links still open their modal).

### Restore

```bash
git checkout b377b6b -- src/modes/story src/story public/story docs/STORY-SCRIPT.md docs/story media/story scripts/story tests/story.spec.js .claude/skills/portfolio-story-content-update
```

Then re-add the routes in `src/App.jsx` (lazy `Story` import; `/story`, `/story/chapter/:chapter`,
`/story/arc/:arc`), add `story` back to `ModeContext.jsx`'s mode mapping, and run
`python3 scripts/story/build.py` to regenerate `src/story/story.json`. `git show 0c36007 --
src/App.jsx src/chrome` shows exactly how it was wired when it was the home page.
