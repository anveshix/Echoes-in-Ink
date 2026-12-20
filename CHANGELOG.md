# Changelog (परिवर्तन सूची)

## Unreleased — books/alice-pilot branch

### Added
- Book pipeline (`tools/book-pipeline/`): Wikisource page-by-page fetch, scan-page structure,
  manifest builder, completeness check and CLI; resumable, rate-limit friendly downloads.
- `Book pipeline` GitHub Actions workflow that runs only on `books/**` branches.
- `test/bookCoverage.test.mjs`: fails if any built book skips a page, changes text or lacks a credit.
- Reader: `src/utils/bookLoader.ts` opens complete books from `public/books/`; Alice (1866) on the Bookshelf.
- Spec `docs/specs/book-pipeline.md` and review checklist `docs/review.md`.

### Not yet
- Recorded narration and timing (waits on the aligner decision); music beds; Jungle Book and Premchand.
