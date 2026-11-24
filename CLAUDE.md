# Project memory

- Content source of truth: `src/data/*.json` (see README "Architecture" and the content-parity rule).
- **Story mode is archived, not deleted.** Full version at commit `b377b6b`; restore steps in
  `docs/ARCHIVE.md`. Don't rebuild it from scratch if it's asked for again: restore it.
- Home page (`/`) is Paper until CV mode (the user's two-page CV as an interactive page) replaces it.
- Tests: `npm test`. In cloud sessions set `PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium`.
