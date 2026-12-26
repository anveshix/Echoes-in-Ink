# Every book complete (हर पुस्तक पूरी) — spec

**Stage:** 1 Requirements and 2 Design. Waits on Paras's approval before any unit is built.
**Asked for (Dec 26):** an OODA loop over the app, so that every book has all its pages, music, narration and images, and nothing stays half done.

## 1. Observe (अवलोकन) — what each book has today

Checked Dec 26 on `main` (1340ce0), file by file.

| Book on the shelf | Pages and text | Images | Music | Narration (वाचन) |
|---|---|---|---|---|
| Alice (1866, complete) | ✓ 228 scan pages | ✓ 44 Tenniel, local | ✓ Fairytale Waltz | ✓ LibriVox, 190 pages timed |
| Alice (classic reader) | ✓ full text, 269 reader pages | ✗ 61 links use `thumb.wikimedia.org`, which isn't a Wikimedia image address, so those pictures don't load | ✓ | ✗ device voice only |
| Pride and Prejudice | ✓ full text, 61 chapters | ✗ same broken `thumb` links; the rest hot-linked from Wikimedia | ✓ Pillow Waltz | ✗ device voice only |
| The Hound of the Baskervilles | ✓ full text, 15 chapters | ✗ no picture in any chapter | ~ shares The Time Machine's track | ✗ device voice only |
| The Time Machine | ✓ full text, 17 chapters | ✓ local (3 original drawings + Heinemann cover) | ✓ Dreamer | ✗ device voice only |
| Tom Sawyer | ✓ full text, 36 chapters | ~ True Williams, hot-linked from Wikimedia | ✓ Porch Swing Days | ✗ device voice only |
| The Prophet | ✗ the full book file is missing, so only the opening pages open | ✗ all 4 picture files missing | ✗ music file missing | ✗ device voice only |
| Siddhartha | ✓ full text, 12 chapters | ✓ local | ✓ Meditation Impromptu 02 | ✗ device voice only |

Also found and already fixed on branch `fix/library-books`: a Dec 20 change dropped the complete Alice from the bookshelf, so its narration couldn't be reached.

## 2. Orient (दिशा) — what "complete" means

A book is complete when the completeness check (पूर्णता जाँच) passes for it:

- **Pages:** every page of a named printed edition, in order, from a scan (Wikisource), as Alice is now.
- **Images:** every illustration in that edition, stored in the repo, credited, and public domain in India and the US.
- **Music:** its own soft music bed, stored in the repo and credited.
- **Narration:** a LibriVox human reading, timed page by page; the device voice reads only the pages the recording leaves out, and the check lists them.

## 3. Decide (निर्णय) — units, one at a time, tests first

| Unit | What | Done when |
|---|---|---|
| R1 (built) | Put the complete Alice back on the shelf | Tests in `test/libraryShelf.test.mjs` pass |
| C1 | A shelf-wide completeness test that lists every gap above and fails until each is fixed, book by book | The test reads the shelf and prints the table above |
| C2 | Fix the 61 broken picture links, and add a CI link check for every remote media file | No `thumb.wikimedia.org` left; link check green |
| C3 | The Prophet: build from the Wikisource scan of the 1926 Knopf edition, with Gibran's own drawings, its music bed and a LibriVox reading | Completeness check passes |
| C4 | The Hound: build from the Wikisource scan (`Hound of Baskervilles.djvu`) with Sidney Paget's pictures, its own music bed, LibriVox | Check passes |
| C5 | The Time Machine: build from the 1895 Heinemann scan, keep the three original drawings, LibriVox | Check passes |
| C6 | Tom Sawyer: build from the 1876 scan with all of True Williams's pictures stored locally, LibriVox | Check passes |
| C7 | Pride and Prejudice: build from a scanned edition with Hugh Thomson's pictures (edition to confirm on Wikisource), LibriVox | Check passes |
| C8 | Siddhartha: no scan exists of the free English translation, so keep the Project Gutenberg text, move it into the book folder format and time a LibriVox reading of the same translation | Check passes |
| C9 | On the shelf, each classic opens its complete edition; the two Alice entries become one | Each shelf book opens the complete edition |

Each unit is a pull request with its own tests, self-review against docs/review.md, README and changelog entry.

## 4. Design (रूपरेखा)

- **No new dependency.** The book pipeline (Node standard library), `stable-ts` (approved Dec 26) and ffmpeg in GitHub Actions do all of it.
- **Data:** each book becomes `public/books/<id>/` (book.json, chapters, img, audio/music, credits.json, coverage report). The old `public/assets/books/*_full.json` files stay until the new edition of that book passes, then the shelf points to the new one (C9).
- **Narration audio** streams from archive.org and is never committed; only word timings are cached.
- **Each recording is picked by its LibriVox page**: a solo reader of the same edition's text, checked by the alignment confidence (pages below 0.8 fall back to the device voice and are listed).

## 5. Risks (जोखिम)

- Wikimedia and archive.org are blocked from the build session, so all fetching runs in GitHub Actions; a slow run only delays a unit.
- Pride and Prejudice's illustrated scan still has to be confirmed; if Wikisource has only the 1813 text without pictures, C7 uses Thomson's 1894 plates from Commons, each placed in its chapter.
- Siddhartha's LibriVox readings may use a different translation; if none matches the Gutenberg text, its pages stay on the device voice and the check says so.
- The repo grows by the stored images (around 100 MB); audio does not.
- Nobody has listened to the timed narration yet; each unit lists the pages timed from their neighbours for one listen.
