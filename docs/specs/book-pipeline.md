# Full-book pipeline (पूरी पुस्तक पाइपलाइन) — Spec

> **Lifecycle stage:** this document completes **Stage 1 (requirements spec)** and **Stage 2 (design)**.
> No pipeline code is written until Paras approves it. No new dependency is added without asking.
> Status: **DRAFT — awaiting approval (स्वीकृति लंबित)** · 2026-12-20

---

## 0. Where the repo stands today (वर्तमान स्थिति)

| Fact | Evidence | What it means for this plan |
|---|---|---|
| The 5 classics are **3-page excerpts**, not full books | `src/data/presets.ts` — each book has 3 `pages` (FOLIO I.1–I.3) | The reader works; full books need many pages and lazy loading |
| All 5 classics' images, music and narration load from `www.gstatic.com/aistudio/starter-apps/...` | `presets.ts` URLs | These are Google's starter-app demo files, not ours. Their licence is unclear and they can disappear. **Replace them** with our own pipeline output (risk R1) |
| Live site is **static** GitHub Pages (`.github/workflows/pages.yml` runs `vite build` only) | workflow file | `server.ts` (Gemini agent) does not run on the live site. The pipeline must run **offline** and ship static files |
| Reader already supports per-page `audioUrl`, `startSec/endSec`, `plates[]`, `backgroundMusicUrl` | `src/types.ts`, `App.tsx` lines ~500–730 | We reuse the `Storybook` shape; we add a thin adapter instead of a new reader |
| `LICENSE` claims all rights over "text, audio, graphics…" | `LICENSE` | Public-domain text cannot be owned. Add a carve-out for third-party public-domain items listed in each book's `CREDITS` (risk R2) |
| No `docs/review.md`, no `docs/specs/` before this file | `ls docs` | `docs/review.md` gets created in Stage 5 |

---

## 1. Requirements (आवश्यकताएँ) — Stage 1

### 1.1 Goal
Add **complete** copyright-free books to Echoes in Ink. Every page of a named original printed edition appears in the reader, in order, with nothing skipped. Each page carries text, an image, narration that follows the text, and a soft music bed.

### 1.2 Functional requirements
- **FR1 Complete pages (पूरे पन्ने):** every page of the chosen source edition is in the book, including blank, plate-only and front-matter pages (marked by type, so the page count matches the scan).
- **FR2 Exact text (सटीक पाठ):** text is copied by script, never retyped by an AI model. A checksum proves the book text equals the source text.
- **FR3 Images (चित्र):** original edition illustrations first; other public-domain illustrated editions second; new AI-made illustrations only for gaps, labelled as such.
- **FR4 Narration (वाचन):** human public-domain narration (LibriVox) where one exists; text-to-speech where not. Each page knows its start and end time in the audio; sentence highlight while reading along.
- **FR5 Music (संगीत):** one mood bed per chapter, licence-checked per file; it lowers (ducks) under the voice.
- **FR6 Reading modes (पढ़ने के तरीके):** Read (text only), Listen (auto page turn), Read-along (sentence highlight); speed 0.75×–1.5×; music on/off.
- **FR7 Credits & licence (श्रेय व अनुज्ञा):** each book ships `credits.json` + a human-readable credits page naming every source file, its licence and why it is public domain in **both India and the US**.
- **FR8 Shelf (बुकशेल्फ़):** each finished book appears on the Bookshelf with its real page count.
- **FR9 Bilingual UI (द्विभाषी):** labels in English with Hindi in brackets; Hindi books render in Devanagari fonts.

### 1.3 Non-functional requirements
- **NFR1 Low tokens (कम टोकन):** deterministic scripts do fetch, split, align, check and build. The model only does small judgement steps (mood tag, music prompt, image prompt for a gap, alt text). Budget: **≤ 30k tokens per book** (see §6).
- **NFR2 Static hosting:** output is static JSON + images; works on GitHub Pages with no server and no API key in the browser.
- **NFR3 Size:** repo stays well under GitHub's limits (100 MB per file, ~1 GB per repo/site). Audio is not committed (see §4.5).
- **NFR4 Fast first page:** a book opens by loading only `book.json` + the first chapter (< 300 KB); later chapters load on demand.
- **NFR5 Repeatable:** running the pipeline twice on the same inputs gives byte-identical manifests (pinned source URLs + SHA-256 of every download).
- **NFR6 Tested:** unit tests written first, all pass, coverage ≥ 80% on new modules (Stage 4).

### 1.4 Out of scope (इसमें शामिल नहीं)
- Copyrighted (new) books — see §7 for the lawful routes.
- Live AI generation on the public site.
- Changing the Flock cover page or the anti-clone layer.

---

## 2. Licence rules (कॉपीराइट नियम)

A book enters only if it is public domain in **both India and the US** (the site is Indian, hosted by a US company, read everywhere).

| Test | Rule | Source |
|---|---|---|
| **India** | Literary work: 60 years counted from 1 January after the author's death. Authors who died **before 1941** fell under the old 50-year term and were **not restored**. | Copyright Act 1957 s.22; Wikimedia Commons "Copyright rules by territory/India" |
| **US** | Published **before 1931** (from 1 Jan 2027, before 1932). An Indian work published after 1928 is also PD in the US if it was already PD in India on **1 January 1996** (URAA date) and was not published in the US within 30 days. | US 95-year rule; Commons `{{PD-India-URAA}}` |
| **Translations / editions** | The translator and illustrator count as authors. A modern edition's notes, introduction and new illustrations are **not** PD — we drop them. | General rule |

Worked examples:
- Lewis Carroll (d. 1898), *Alice* 1865 → PD in both. ✅
- Rudyard Kipling (d. 1936), *The Jungle Book* 1894 → PD in both. ✅
- **Premchand (d. 1936)** → PD in India since 1987 (old 50-year term), so PD in India on the URAA date → **PD in the US too, including late works like गोदान (1936)**. ✅ (Use the original text only, not a modern editor's notes.)
- Rabindranath Tagore (d. Aug 1941) → his English works published 1931 or later may still be protected in the US. Check each one. ⚠️

### 2.1 Source rules per site
| Source (स्रोत) | What we take | Licence fact (checked 2026-12-20) | Rule we follow |
|---|---|---|---|
| **Wikisource** (en, hi) `Index:` + `Page:` pages | Text proofread **page by page against the original scan**, with page numbers | PD works stay PD; Wikisource's own wiki text is CC BY-SA | Best source for "page by page". Credit Wikisource and the scan |
| **Project Gutenberg** (HTML) | Text + illustrations; Distributed Proofreaders HTML often keeps `[Pg 12]` page markers | Licence: if all Project Gutenberg references and the licence are removed, the text is "unrestricted by U.S. intellectual property law" | Script strips header, footer and every "Project Gutenberg" mention. We never use their trademark |
| **Standard Ebooks** | Clean, corrected text (no page numbers) | Their own work is CC0 1.0 | Use as a text cross-check or where page numbers are not needed |
| **Internet Archive** PD scans | Page images, page count, original plates | Scan of a PD book | Ground truth for the page count |
| **LibriVox** (archive.org) | Human narration, one MP3 per chapter | Recordings are released to the public domain; commercial use allowed; credit not required but asked | Prefer **solo** readings; credit the reader anyway |
| **Wikimedia Commons** | Original plates, period art | Only files tagged PD / CC0 (CC BY allowed with credit) | Licence copied into `credits.json` per file |
| **Musopen** recordings | Classical music beds | Musopen **does not guarantee** PD status of uploads | Only files with an explicit PD Mark / CC0 tag (e.g. the copies on Wikimedia Commons). Check each file |
| **Own AI music (Lyria, already in `agent/skills/lyria-chamber-score`)** | Chapter mood beds | Generated for us | Fallback when no clean PD track fits |

---

## 3. What a "page" means (पन्ना किसे कहें)

**A page = one physical page of one named source edition** (e.g. *Alice*, Macmillan 1866, Internet Archive item X, scan page 37 = printed page "17").

- Each page stores `seq` (1…N, scan order), `printed` ("17", "xii", or empty), and `kind`: `text | plate | blank | front | back`.
- Words split across a page break stay on the page where they start (Wikisource's own rule).
- An illustration sits on the page where it is printed. A full-page plate is its own `plate` page.
- Where only a Gutenberg/Standard Ebooks text exists without page markers, the fallback page = **one screen-sized chunk** (~220 words English, ~180 words Hindi) cut at a sentence end. This is marked `pagination: "screen"` in the manifest so nobody mistakes it for the original layout.

### 3.1 Nothing skipped — the coverage check (कोई पन्ना न छूटे)
A test (`test/bookCoverage.test.mjs`) fails the build if any of these break:
1. **Sequence:** `seq` runs 1…N with no gap or repeat, and N equals the scan's page count.
2. **Text checksum:** SHA-256 of the normalised source text equals SHA-256 of all page texts joined (normalise = Unicode NFC, collapse whitespace, unify quotes/dashes). Character count also matches.
3. **Audio coverage:** every `text` page has `audio.start < audio.end`, times only go forward, and alignment confidence ≥ 0.8. Low-confidence pages are listed and get TTS instead.
4. **Images:** every page shows an image (its own plate, or the chapter's plate); every image has a credit entry.
5. **Licence:** every file in the book folder appears in `credits.json`.

The script also writes a human-readable `coverage-report.md` (pages, words, audio minutes, flagged pages).

---

## 4. Design (डिज़ाइन) — Stage 2

### 4.1 Pipeline in one view
```
 sources.yaml ──► fetch ──► split ──► align ──► media ──► judge ──► build ──► verify
 (by hand)       (script)  (script)  (script)  (script)  (model,    (script)  (script,
                                                          small)              CI test)
```
| Step | What it does | Tokens |
|---|---|---|
| 1 `fetch` | Downloads pinned URLs (Wikisource API, Gutenberg HTML, IA scan metadata, LibriVox chapter MP3 list), saves SHA-256 | 0 |
| 2 `split` | Strips Gutenberg boilerplate, cuts text into pages by `Page:` / `[Pg n]` markers, finds chapter heads and plate positions | 0 |
| 3 `align` | Matches LibriVox audio to page text → page and sentence timings; or makes TTS per page (timings exact by construction) | 0 (TTS costs API credit, not model tokens) |
| 4 `media` | Picks plates from the edition, resizes to WebP (1600 px + 800 px), lists gaps | 0 |
| 5 `judge` | Model reads only chapter heads + first/last ~150 words + plate captions → mood tag, music prompt, alt text, prompt for each image gap | ~1–1.5k per chapter |
| 6 `build` | Writes `book.json`, `chapters/NN.json`, `credits.json`, shelf entry | 0 |
| 7 `verify` | Runs §3.1 checks and writes `coverage-report.md` | 0 |

### 4.2 Files (फ़ाइलें)
```
tools/book-pipeline/            # new; Python, stdlib first
  sources/<book-id>.yaml        # hand-written: edition, URLs, narrator, licence basis
  fetch.py  split.py  align.py  media.py  judge.py  build.py  verify.py
  lib/normalise.py  lib/gutenberg_strip.py  lib/wikisource.py  lib/librivox.py
  tests/                        # unit tests (Stage 4), written first
public/books/<book-id>/
  book.json                     # metadata, chapter list, page count, palette, credits summary
  chapters/01.json …            # pages of one chapter (lazy-loaded)
  img/p0037-1600.webp …         # plates
  credits.json                  # every file: source URL, licence, PD basis IN + US
  coverage-report.md
src/data/libraryBooks.ts        # index of full books for the shelf
src/utils/bookLoader.ts         # fetch book.json + chapters; adapter → Storybook
test/bookCoverage.test.mjs      # §3.1 checks over every public/books/* folder
test/bookLoader.test.mjs
```

### 4.3 Data format (मैनिफ़ेस्ट)
`book.json`
```json
{
  "id": "alice-1866",
  "title": "Alice's Adventures in Wonderland",
  "author": "Lewis Carroll", "illustrator": "John Tenniel",
  "lang": "en", "year": "1865",
  "edition": { "label": "Macmillan 1866", "scan": "<Internet Archive item>", "pages": 192 },
  "pagination": "original",
  "textSha256": "…", "charCount": 148000,
  "chapters": [ { "n": 1, "title": "Down the Rabbit-Hole", "file": "chapters/01.json",
                  "firstSeq": 9, "lastSeq": 22, "audio": { "url": "<LibriVox MP3>", "mirror": "<release asset>" },
                  "mood": "curious-whimsical", "music": "<track id>" } ],
  "narration": { "kind": "librivox", "reader": "<name>", "project": "<LibriVox URL>" },
  "credits": "credits.json"
}
```
`chapters/01.json`
```json
{ "chapter": 1, "pages": [
  { "seq": 9, "printed": "1", "kind": "text",
    "text": "Alice was beginning to get very tired…",
    "sentences": [ { "i": 0, "start": 12.40, "end": 17.85 } ],
    "audio": { "start": 12.40, "end": 61.20, "conf": 0.93 },
    "image": { "src": "img/p0009-1600.webp", "alt": "…", "credit": "tenniel-01" } }
] }
```

### 4.4 Interfaces (इंटरफ़ेस)
- `loadBook(id) → BookMeta` and `loadChapter(id, n) → BookPage[]` in `src/utils/bookLoader.ts` (plain `fetch`, cached).
- `toStorybook(meta, pages) → Storybook` adapter: maps each `BookPage` to the existing `StorybookPage` (`narrativeText`, `audioUrl`, `startSec/endSec`, `plates`). One narrator voice; `dialogueLines` carries sentence timings for the highlight.
- **Small reader change:** today one `masterAudioUrl` plays the whole book. Full books need the audio source to switch per chapter (`page.audioUrl`). This is one change in `App.tsx`'s audio effect, behind a check so the 5 existing books behave as now.
- Shelf: `libraryBooks.ts` adds entries with the real page count and `classicBookId`.

### 4.5 Where audio and images live (होस्टिंग)
- **Text + images:** committed in `public/books/` (a 200-page illustrated book ≈ 8–15 MB as WebP).
- **Audio:** **not committed.** LibriVox MP3s stream from archive.org (where LibriVox itself hosts them). A copy goes to a **GitHub Release** of this repo as a mirror (2 GB per file, outside the repo size). TTS audio for Hindi books also goes to Releases.
- **Music beds:** short loops (≤ 2 MB each), committed or in Releases.

### 4.6 Narration choice (वाचन — कौन सा तरीका)
| Option | Quality | Cost | Timing | When |
|---|---|---|---|---|
| **A. LibriVox + aligner** | Real human reading | Free | Aligner finds page/sentence times | English classics with a good solo reading |
| **B. Gemini TTS (already in `agent/scripts`)** | Good, steady, can do Hindi | API credit per minute | Exact (we make each page's audio) | Hindi books; pages the aligner flags |
| **C. Browser voice (Web Speech)** | Varies by phone | Free | Live | Last fallback only |

Aligner needs a new dependency (your yes first): **`stable-ts`** (Whisper-based, works for English and Hindi, runs on CPU in GitHub Actions or Colab) or **`aeneas`** (lighter, older, English-strong). Recommendation: `stable-ts`, run offline, never in the browser.

### 4.7 Images (चित्र)
1. Original plates from the same scanned edition (Tenniel for *Alice*; J. Lockwood Kipling, W. H. Drake and P. Frenzeny for *The Jungle Book*).
2. Other PD illustrated editions (e.g. Arthur Rackham's 1907 *Alice*; Rackham d. 1939 → PD in India and the US).
3. AI illustration (existing `illustration-generation` skill) in the site's house style, only for chapters with no plate, captioned "AI illustration (AI चित्र)".

### 4.8 Music (संगीत)
- Each chapter gets a `mood` tag from a fixed list of 8 (curious, tense, tender, comic, eerie, heroic, sorrowful, calm).
- Each mood maps to 2–3 pre-checked tracks (PD Mark/CC0 on Wikimedia Commons, or our own Lyria beds). So music is chosen by lookup, not by the model each time.
- Bed plays at about −24 LUFS and dips under the voice.

### 4.9 Risks (जोखिम)
| # | Risk | Plan |
|---|---|---|
| R1 | Current 5 classics depend on Google starter-app files at `gstatic.com` | Rebuild them through this pipeline; keep old files only until replaced |
| R2 | `LICENSE` claims rights over all text/audio | Add a carve-out: third-party public-domain works listed in `credits.json` stay public domain; our rights cover our code, design, arrangement and original additions |
| R3 | LibriVox reader skips or misreads a line | Text is master; aligner flags low-confidence pages; those pages get TTS |
| R4 | archive.org slow or offline | Release mirror URL as fallback in `book.json` |
| R5 | A "PD" music file is not really PD | Use only files with an explicit PD Mark/CC0 tag; keep the licence URL in `credits.json` |
| R6 | Hindi OCR errors in Wikisource pages | Use only pages marked "proofread" or "validated"; list others in the coverage report |
| R7 | Repo grows too big | Audio in Releases; WebP images; size check in `verify` (fail if a book folder > 25 MB) |
| R8 | New dependency (aligner) | Asked first; runs only in the offline pipeline, not shipped to the site |

---

## 5. Pilot: 3 books (पहले 3 पुस्तकें)

| # | Book | Why | Text source | Narration | Images |
|---|---|---|---|---|---|
| 1 | **Alice's Adventures in Wonderland** (Carroll, 1865) | Already on the shelf (excerpt); short (12 chapters); famous; the reference build | Wikisource scan (page by page); Gutenberg #11 as text cross-check (it has no page markers) | LibriVox solo reading | 42 Tenniel plates |
| 2 | **The Jungle Book** (Kipling, 1894) | Indian setting, popular with students | Gutenberg #236 + IA scan for page count | LibriVox | Original 1894 illustrations |
| 3 | **Premchand stories (प्रेमचंद की कहानियाँ)** — e.g. ईदगाह, पंच परमेश्वर, बड़े घर की बेटी, दो बैलों की कथा | Hindi classic; PD in India and the US | Hindi Wikisource proofread pages | Gemini TTS Hindi (option B) | AI illustrations in house style (no PD originals) |

Order: build Alice fully first (one unit), verify, then the next.

---

## 6. Token budget (टोकन अनुमान)
| Item | Per book (Alice, 12 chapters) |
|---|---|
| Fetch, split, align, build, verify | **0** (scripts) |
| Judge step: ~700 tokens in + ~250 out per chapter | ~12k |
| Image prompts for gaps (if any, ~10 × 300) | ~3k |
| Read the coverage report and fix flags | ~2–5k |
| **Total** | **~15–20k** (≤ 30k for a long novel) |

For comparison, passing the text through the model would cost the whole book in output tokens (Alice ≈ 36k, *Pride and Prejudice* ≈ 160k) and risks changed words. That is why the model never touches the book text.

---

## 7. Newer (copyrighted) books (नई पुस्तकें)
A book under copyright **cannot** be added page by page without a licence, whatever the source. Lawful routes:
1. **Written permission** from the author or publisher (a licence for text, and separately for illustrations and audio).
2. **Openly licensed books:** Pratham Books **StoryWeaver** — all stories and illustrations under **CC BY 4.0** (commercial use allowed with credit to Pratham Books, the author, illustrator and translator). Good for Hindi and Indian-language children's books. Same pipeline; `credits.json` carries the CC BY credit.
3. **Your own originals** (PP Creations) — the repo already supports `sourceType: "original-story"`.
4. **About a new book** (not the book): your own summary, review or lesson in your words, with no copied pages.

---

## 8. Decisions needed from Paras (आपकी स्वीकृति चाहिए)
1. **Approve this spec** (Stage 1 + 2) so Stage 3 can start with Alice.
2. **Pilot books:** Alice, The Jungle Book, Premchand stories — yes or change?
3. **Page meaning:** original edition pages (recommended), or screen-sized pages?
4. **Aligner dependency:** allow `stable-ts` (recommended) or `aeneas`, run offline only?
5. **Audio hosting:** stream LibriVox from archive.org + GitHub Release mirror?
6. **Hindi narration:** Gemini TTS (uses API credit) or browser voice?
7. **LICENSE carve-out** for public-domain content (R2): yes?
8. **Replace the 5 gstatic-hosted classics** (R1) after the pilot: yes?
