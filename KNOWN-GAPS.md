# KNOWN GAPS

Outstanding content/asset items, mirroring `docs/CONTENT-DOC-reginald-v4.md`'s flags so nothing
ships silently wrong. Fix in `src/data/*.json` (content) — components carry no content.

## Content (needs Reginald's input)

1. **§1 hero copy** — positioning lines and sub-line/goal pull-quote all confirmed and current.
   Nothing outstanding here.

RESOLVED 2026-07-17 (Reginald's direct edits + follow-up sync):
- §10 testimonial quotes — Rahul Varma and Dimuthu Makawita now have real quotes, `quoteFinance`
  variants, and a `url` (Drive PDF) per person; a "Read in full ↗" link is wired in Vanilla, Tech
  (APPROVALS.md), and Finance (Analyst Coverage).
- §15 header rewrites — Timeline, Experience, Projects, Skills, and Testimonials headers all
  rewritten (`headers.json`).
- locationX — enriched with its real Python stack, description, and milestones (`projects.json`,
  `id: locx`); the duplicate "Interschool Games Planner" entry is gone.

## Assets (content doc §14)

- [x] CV PDF — resolved, `identity.json` → `contact.cvUrl`
- [x] Google Drive certificates folder URL — resolved, `identity.json` → `contact.driveUrl`
- [ ] 2–3 personal photos (About/hero)
- [ ] 1–3 images per flagship project (`atw-01.png`, `tcs-01.png`, …)
- [x] Favicon — resolved: typographic red "R." SVG (`public/favicon.svg`)
- [x] Testimonial PDFs (Rahul Varma, Dimuthu Makawita) — resolved via `testimonials.json` `url`

## News feed

- `feed.json` links are all `#` — replace with real GitHub/LinkedIn URLs.

## CV mode (home page)

- [ ] Downloadable CV PDF: upload the final one, then point `src/data/cv.json` → `pdf` at it
  (currently the older Drive link in `identity.json`).
- [ ] Website one-liners in `cv.json` are drafts (`draft: true`): rewrite in your own words.
- [ ] Margin notes (`notes` in `cv.json`, shown during guided reading) are drafts from the PDF.
- [ ] Market City: hidden (`hidden: true`) until its entry is written.
- [ ] Registudio appears twice (Experience, and Leadership & Entrepreneurship), mirroring the PDF.
- [ ] The CV is the source of truth, but Tech/Finance data still differs from it (e.g.
  Alibaba Cloud is in `experience.json` but not on the CV; Registudio is on the CV but not in
  `experience.json`).

