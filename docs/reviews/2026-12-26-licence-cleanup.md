# Self-review (स्व-समीक्षा) — licence clean-up, Dec 26 2026

**Stage:** 5 Review, against docs/review.md. Branch `licence/media-cleanup`.

| Check | Result | Note |
|---|---|---|
| Matches what Paras asked | ✓ | Replace Google demo media, credit the starter app, fix LICENSE, show music credits |
| No new dependency | ✓ | Only Node built-ins; `tsx` was already a dependency |
| Tests written first and passing | ✓ | `test/licence.test.mjs` failed before the change; 76 of 78 pass, the 2 Prophet failures were already on main |
| Coverage ≥ 80% on new code | ✓ | `musicCredit.ts` and `media-check/commons.mjs` 100% lines and branches |
| `tsc --noEmit` and `vite build` | ✓ | Both pass |
| Every picture and music file credited | ✓ | Each replaced plate has an `attribution`; music credit on screen |
| Licences checked file by file | ✓ | Media licence check: 95 Commons files, all public domain, CC0 or CC BY |
| Hindi term beside new English labels | ✓ | NOTICE, README and changelog headings |
| Privacy | ✓ | No school, place or personal detail added |
| Nothing merged or published | ✓ | Branch only; live site unchanged |
| Look and sound in the browser | ✗ open | Openings now use the device voice; needs one listen on a phone before merging |
