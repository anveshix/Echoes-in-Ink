# Changelog (परिवर्तन सूची)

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
