# Council Opening Film V2 — Shot Manifest & Editorial Disclosures

- **Title:** Council — Opening Film V2 (*"Ideas don't arrive in order"*)
- **Duration:** `65.00s` (`3,900` deterministic frames at `60 fps`)
- **Resolution:** `1920×1080` (`npm run render`) · 4K-ready `3840×2160` (`npm run render:4k`)
- **Audio:** Original procedural sound design (`assets/sound-design.wav`, 48 kHz stereo) muxed cleanly; voiceover script kept separately in `narration.srt` so studio narration and SFX remain independently editable.
- **Zero external / paid generation:** 100% locally rendered from Council's real SVG math and brand assets.

---

## Sequence Breakdown & Source Provenance

| Time | Beat | Source / Status | Notes & Guardrails |
|---|---|---|---|
| `00–08s` | **Inside the human mind** | Programmatic HTML/CSS | Controlled-chaos human ideation across 3 competing chat tabs (no model assigned a permanent specialty). |
| `08–12s` | **The interruption** | Programmatic SVG morph + Council brand rosettes (`src/flow-page.mjs`) | Cursor stops short of Copy; abrupt silence; windows contract into Codex (`#2fb58d`), Claude (`#e98a63`), and Gemini (`#8f8cf5`) rosettes with 21-strand woven filaments. |
| `12–20s` | **One invocation** | Authentic Council layout (`captures/stills/1080p/02-question.png`, `06-recommendation-clean.png`) | Illustrative checkout scenario (*"How can we make checkout faster?"* → *"Let customers check out as guests."*). Disclosed as illustrative example. |
| `20–34s` | **The breadth of Council** | Programmatic Council stage (locked rosettes & convergence point) | 4 illustrative offline scenarios (Business, Development, Learning, Entrepreneurship). Disclosed as illustrative examples, not live customer telemetry. |
| `34–43s` | **The unexpected discovery** | **CONCEPTUAL VISUALIZATION** (branching filament fork) | Navigation example (*"Group the controls by task."* + Gemini's divergent branch *"What if we removed the navigation entirely?"*). Per `COUNCIL-VISUAL-LANGUAGE.md`, the visual fork in the line is a **concept** not yet shipped in the current build (currently, single-member catches appear at the member's answer row). Does not claim outliers are automatically correct. |
| `43–50s` | **From thinking to doing** | Authentic Council 6-stage journey (`src/journey-page.mjs`) | `Ask → Answers → Next step → Work → Check (✕ return arc to Work) → Check (✓) → Done (✓)`. Accurately stages real Council journey mechanics without inventing live test output. |
| `50–56s` | **Possibilities** | Programmatic editorial montage | 9 rapid human questions across disciplines; controlled rhythmic acceleration. |
| `56–60s` | **The viewer's turn** | Authentic Council composer (`captures/stills/1080p/02-question.png`) | Clean composer with blinking cursor: *"What are you trying to decide?"* — 4s quiet hold. |
| `60–65s` | **The signature** | Exact Council convergence mark (`captures/brand/council-mark.svg`, `src/opening.mjs`) | Physical continuous morph of the three colored threads into the exact Council mark + wordmark + italic Georgia tagline. |

---

## Future Cut Readiness (12s Social Teaser & 9:16 Vertical)
- `index.html` exposes `window.__renderAt(t)` and named `BEATS` boundaries, allowing a **12-second social teaser** to be cut cleanly from beats `08–12s` (interruption) + `34–40s` (unexpected discovery) + `62–65s` (signature).
- All primary text, rosettes, and the convergence mark sit inside a centered safe zone (`x: 240..1680`) and scale cleanly via CSS variables for a future `1080×1920` (9:16) vertical layout pass.
