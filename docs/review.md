# Review checklist (समीक्षा सूची) — Story-taller book pipeline

**Stage:** 5 Review. Use it on every unit before stage 6. Mark each line ✓, ✗ (must fix) or n/a, with a short note.

## Scope and gates
- [ ] The change matches the approved spec in docs/specs/book-pipeline.md (stages 1–2 approved by Paras).
- [ ] No new dependency beyond those Paras approved.
- [ ] One small unit at a time; each file says which stage it completes.
- [ ] Nothing merged to main or published to the live site without Paras's yes.

## Tests
- [ ] Unit tests written before the code and passing (`npm run test:books`, `node --test test/bookLoader.test.mjs`).
- [ ] Line and branch coverage 80% or more on tools/book-pipeline/lib (gate in `test:books`).
- [ ] `test/bookCoverage.test.mjs` passes for every folder in public/books.
- [ ] `tsc --noEmit` and `vite build` pass.

## Completeness and text (पूर्णता)
- [ ] Every scan page 1..N is in the book, once, in order (blank and plate pages included).
- [ ] Text checksum matches the fetched source; the model never retyped book text.
- [ ] Pages below "proofread" on the source are listed in the coverage report.

## Licence and credit (अनुज्ञा)
- [ ] Book is public domain in both India and the US; the basis is written in credits.json.
- [ ] Every image, audio and music file has a credits.json entry with its source and licence.
- [ ] No Project Gutenberg name or licence text left in any Gutenberg-derived text.
- [ ] Credit "© PP Creations - Paras Pranav - PGT Comm." stays on our own work, never claimed over public-domain text.

## Reader and UX
- [ ] Each original page is one reader page; the printed page label is shown.
- [ ] Blank pages say so; text pages without a picture show the chapter's plate.
- [ ] English with the Hindi term in brackets on new or changed labels and errors.
- [ ] Errors say what happened and don't blame the reader.

## Privacy
- [ ] No school name, place or personal detail of Paras in code, data or docs.
- [ ] Pipeline requests send a generic client name only; no keys or secrets in the repo.

## Release
- [ ] README and CHANGELOG updated (stage 6).
- [ ] Version tag, change summary and open risks written (stage 7).
