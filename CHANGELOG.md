# Changelog (परिवर्तन सूची)

## Unreleased — licence/media-cleanup branch (Dec 26, 2026)

### Changed
- LICENSE covers only PP Developers' own work; public-domain books, the Apache-2.0 starter
  code and Creative Commons music are excluded and listed in the new NOTICE file.
- The five classic openings (Pride and Prejudice, Hound, Alice, Time Machine, Tom Sawyer) use
  public-domain plates by Hugh Thomson, Sidney Paget, John Tenniel, True Williams and the
  1895 Heinemann edition, with a credit on each plate, in place of Google's demo pictures.
- Google's demo narration and Lyria music are gone. Openings keep their timings and are read
  by the device voice over credited public-domain, CC0 or CC BY music.
- The export fetcher accepts Wikimedia Commons files instead of Google's demo server.
- `npm test` loads TypeScript through tsx, so the whole test suite runs.

### Added
- NOTICE, LICENSES/Apache-2.0.txt, on-screen music credit with licence link,
  `tools/media-check` with the *Media licence check* workflow, `test/licence.test.mjs`,
  `test/mediaCheck.test.mjs`.

### Removed
- `public/assets/aistudio/stir_91a767ef.txt` and the flock note, copied from someone else's
  Claude artifact.

### Known gaps (not caused by this change)
- The Prophet's full text, plates and music file are missing from the repo, so 2 Prophet tests
  fail on main and on this branch.

## Unreleased — books/alice-finish branch (Dec 26, 2026)

### Added
- Book pipeline (`tools/book-pipeline/`): Wikisource page-by-page fetch, scan-page structure,
  manifest builder, completeness check and CLI; resumable, rate-limit friendly downloads.
- `Book pipeline` GitHub Actions workflow that runs only on `books/**` branches.
- `test/bookCoverage.test.mjs`: fails if any built book skips a page, changes text or lacks a credit.
- Reader: `src/utils/bookLoader.ts` opens complete books from `public/books/`; Alice (1866) on the Bookshelf.
- Spec `docs/specs/book-pipeline.md` and review checklist `docs/review.md`.

### Fixed
- The completeness check now fails when a page's illustration was never downloaded, so a
  half-finished image run can no longer pass (Dec 20 run 5 had 24 of 44 Tenniel pictures).
- Rebuilds keep files added by hand that have a credit entry, such as Alice's Fairytale Waltz.
- Alice (1866) now has all 228 scan pages and all 44 Tenniel illustrations on disk.

### Not yet
- Recorded narration and timing (waits on the aligner decision); music beds; Jungle Book and Premchand.
