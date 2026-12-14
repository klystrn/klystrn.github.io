# Market City media

AI-generated with Higgsfield from Market City's own New York render (the app's scene, captured
headless). Illustrative concept art, not live market data. Rendered by `src/chrome/ProjectMedia.jsx`
from `projects.json` → `ATW.media`.

| Files | Higgsfield job | Model / settings |
|---|---|---|
| reveal.{webm,mp4} (1600w), reveal-960.{webm,mp4} | 70e193a0-d60c-4a9b-a109-b8568b4bb1a4 | seedance_2_5 omni_reference, start image = master still, 1080p high bitrate, 5 s, no audio; finished from draft 848378a9-c10a-4c52-bb32-1756c43308ab |
| poster-{640,1024,1600}.webp, poster-1200.jpg | first frame of the reveal | — |
| bull-*.webp | 40d18e67-b062-43c0-9c20-ae3637c3c675 | gpt_image_2_6 edit of the master, 2k |
| bear-*.webp | b3b0d32b-7619-456f-9550-f98eef39e334 | same |
| night-*.webp | 08a82f97-04cf-4c48-8045-5d2a010c5a48 | same |
| blueprint-*.webp | 38c804d7-8ab3-4927-a52f-195b4b25e685 | same |

Master still: 6b94213c-e53c-4252-ab19-c3fb9c481ce6 (gpt_image_2_6, 4k). Originals are kept
outside the repo. Re-encode: H.264 CRF 26/27 with faststart, VP9 CRF 38/40, WebP q78.
