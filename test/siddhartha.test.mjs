import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SIDDHARTHA_STORYBOOK, ALL_CLASSIC_STORYBOOKS } from "../src/data/presets.ts";
import { FULL_BOOK_URLS, hasFullBookAvailable } from "../src/data/fullBookLoader.ts";
import {
  buildInitialShelfBooks,
  createShelfBook,
  resolveShelfBookStorybook,
  sanitizeShelfBooksFromStorage,
  shelfBookToStorybook,
} from "../src/data/bookshelf.ts";
import { expandFullBookPages, buildChapterIndex } from "../src/utils/fullBook.ts";
import { resolveScoreMoodForBookId } from "../src/utils/ambientScore.ts";

const ROOT = process.cwd();

test("siddhartha_full.json contains all 12 unabridged chapters, 35 verified local plates, and meditative MP3", () => {
  const jsonPath = path.join(ROOT, "public/assets/books/siddhartha_full.json");
  assert.ok(fs.existsSync(jsonPath), "public/assets/books/siddhartha_full.json must exist");

  const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  assert.equal(data.bookId, "07_siddhartha");
  assert.equal(data.title, "Siddhartha");
  assert.equal(data.author, "Hermann Hesse");
  assert.equal(data.gutenbergId, 2500);
  assert.equal(data.totalChapters, 12);
  assert.equal(data.chapters.length, 12);
  assert.ok(data.continuationWords >= 38000, `Expected >= 38,000 words, got ${data.continuationWords}`);
  assert.ok(data.continuationPages >= 300, `Expected >= 300 pages, got ${data.continuationPages}`);

  const expectedTitles = [
    "CHAPTER I · THE SON OF THE BRAHMAN",
    "CHAPTER II · WITH THE SAMANAS",
    "CHAPTER III · GOTAMA",
    "CHAPTER IV · AWAKENING",
    "CHAPTER V · KAMALA",
    "CHAPTER VI · WITH THE CHILDLIKE PEOPLE",
    "CHAPTER VII · SANSARA",
    "CHAPTER VIII · BY THE RIVER",
    "CHAPTER IX · THE FERRYMAN",
    "CHAPTER X · THE SON",
    "CHAPTER XI · OM",
    "CHAPTER XII · GOVINDA",
  ];
  assert.deepEqual(
    data.chapters.map((c) => c.chapterTitle),
    expectedTitles
  );

  // Verify all 35 unique per-page local JPEG plates exist on disk and are non-trivial
  const seenUrls = new Set();
  for (const ch of data.chapters) {
    assert.ok(ch.illustration?.url, `Chapter ${ch.chapterNumber} missing illustration URL`);
    const chUrls = new Set();
    for (const p of ch.pages) {
      assert.ok(p.illustration?.url, `Chapter ${ch.chapterNumber} page missing per-page illustration`);
      assert.ok(
        p.illustration.url.startsWith("./books/siddhartha-1922/img/"),
        `Image must be local: ${p.illustration.url}`
      );
      seenUrls.add(p.illustration.url);
      chUrls.add(p.illustration.url);
    }
    assert.ok(
      chUrls.size >= 2,
      `Chapter ${ch.chapterNumber} should rotate at least 2 distinct artworks, got ${chUrls.size}`
    );
  }
  assert.equal(seenUrls.size, 35, `Expected 35 unique plates across Siddhartha, got ${seenUrls.size}`);

  for (const relUrl of seenUrls) {
    const diskPath = path.join(ROOT, "public", relUrl.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(diskPath), `Missing image on disk: ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 20_000, `Image too small: ${diskPath}`);
  }

  // Verify meditative music score MP3 exists and is non-trivial
  assert.equal(data.music?.url, "./books/siddhartha-1922/audio/meditation-impromptu-02.mp3");
  assert.equal(data.music?.duckVolume, 0.18);
  const mp3Path = path.join(ROOT, "public/books/siddhartha-1922/audio/meditation-impromptu-02.mp3");
  assert.ok(fs.existsSync(mp3Path), "Missing Siddhartha MP3 audio track");
  assert.ok(fs.statSync(mp3Path).size > 1_000_000, "Siddhartha MP3 should be > 1 MB");

  // Verify clean prose opening & closing with no Project Gutenberg boilerplate
  const firstPara = data.chapters[0].pages[0].paragraphs[0];
  assert.match(firstPara, /^In the shade of the house/);
  const lastChapter = data.chapters[11];
  const lastPara = lastChapter.pages[lastChapter.pages.length - 1].paragraphs.at(-1);
  assert.match(lastPara, /valuable and holy to him in his life\.$/);
  for (const ch of data.chapters) {
    for (const p of ch.pages) {
      for (const para of p.paragraphs) {
        assert.ok(!/PROJECT GUTENBERG/i.test(para), `Boilerplate leaked into chapter ${ch.chapterNumber}`);
      }
    }
  }
});

test("SIDDHARTHA_STORYBOOK expands cleanly with zero SVG line drawings and fresh images across consecutive pages", () => {
  assert.ok(ALL_CLASSIC_STORYBOOKS.some((b) => b.id === "07_siddhartha"));
  assert.equal(FULL_BOOK_URLS["07_siddhartha"], "./assets/books/siddhartha_full.json");
  assert.equal(hasFullBookAvailable("07_siddhartha"), true);
  assert.equal(resolveScoreMoodForBookId("07_siddhartha"), "siddhartha");
  assert.equal(resolveScoreMoodForBookId("shelf-reader-gutenberg-2500"), "siddhartha");

  const jsonPath = path.join(ROOT, "public/assets/books/siddhartha_full.json");
  const fullJson = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  const expanded = expandFullBookPages(SIDDHARTHA_STORYBOOK, fullJson);

  assert.equal(expanded.isFullBookLoaded, true);
  assert.equal(expanded.totalChapters, 12);
  assert.equal(expanded.pages.length, fullJson.continuationPages);
  assert.equal(expanded.backgroundMusicUrl, "./books/siddhartha-1922/audio/meditation-impromptu-02.mp3");
  assert.equal(expanded.musicDuckVolume, 0.18);
  assert.equal(expanded.pages[0].folioLabel, "FOLIO VII.1");
  assert.equal(expanded.pages[0].useSpeechNarration, true);

  // Every page must have strictly its 1 dedicated scene-matched plate and ZERO SVG placeholders
  for (const page of expanded.pages) {
    assert.equal(page.plates?.length, 1, `Page ${page.pageNumber} should not append unrelated/SVG plates`);
    assert.ok(
      !page.imageUrl.startsWith("data:image/svg+xml"),
      `SVG placeholder leaked onto page ${page.pageNumber}`
    );
    assert.ok(
      !page.plates[0].imageUrl.startsWith("data:image/svg+xml"),
      `SVG placeholder leaked into plates[0] on page ${page.pageNumber}`
    );
  }

  // Opening pages of Chapter I advance across 3 distinct scenes quickly (p0 -> p2 -> p4)
  assert.equal(expanded.pages[0].imageUrl, "./books/siddhartha-1922/img/01-brahmin-son.jpg");
  assert.equal(expanded.pages[2].imageUrl, "./books/siddhartha-1922/img/01b-ganges-bathing.jpg");
  assert.equal(expanded.pages[4].imageUrl, "./books/siddhartha-1922/img/01c-father-farewell.jpg");

  const chapterIndex = buildChapterIndex(expanded.pages);
  assert.equal(chapterIndex.length, 12);
  assert.equal(
    expanded.pages[chapterIndex[8].startPageIdx].imageUrl,
    "./books/siddhartha-1922/img/09-ferryman-river.jpg"
  );
  assert.equal(
    expanded.pages[chapterIndex[11].startPageIdx].imageUrl,
    "./books/siddhartha-1922/img/12a-govinda-vision.jpg"
  );
});

test("Legacy Gutendex Siddhartha (#2500) in storage upgrades cleanly to curated Vol. VII with zero SVG plates", () => {
  const initial = buildInitialShelfBooks(ALL_CLASSIC_STORYBOOKS);
  const legacyGutendexSiddhartha = createShelfBook({
    title: "Siddhartha",
    author: "Hermann Hesse",
    gutenbergId: 2500,
    status: "reading",
    review: "My earlier note",
  });

  // 1. Storage sanitization deduplicates legacy PG #2500 into curated classic-07_siddhartha
  const merged = sanitizeShelfBooksFromStorage(initial, {
    customBooks: [legacyGutendexSiddhartha],
  });
  const siddEntries = merged.filter((b) => b.gutenbergId === 2500);
  assert.equal(siddEntries.length, 1);
  assert.equal(siddEntries[0].id, "classic-07_siddhartha");
  assert.equal(siddEntries[0].status, "reading");
  assert.equal(siddEntries[0].review, "My earlier note");

  // 2. resolveShelfBookStorybook also upgrades any PG #2500 ShelfBook to SIDDHARTHA_STORYBOOK
  const resolved = resolveShelfBookStorybook(legacyGutendexSiddhartha, ALL_CLASSIC_STORYBOOKS);
  assert.equal(resolved.id, "07_siddhartha");

  // 3. Even direct expandFullBookPages on a raw shelfBookToStorybook strips all SVG line drawings
  const jsonPath = path.join(ROOT, "public/assets/books/siddhartha_full.json");
  const fullJson = JSON.parse(fs.readFileSync(jsonPath, "utf-8"));
  const rawLegacyEdition = shelfBookToStorybook(legacyGutendexSiddhartha);
  const expandedLegacy = expandFullBookPages(rawLegacyEdition, fullJson);
  for (const page of expandedLegacy.pages) {
    assert.equal(page.plates?.length, 1);
    assert.ok(!page.plates[0].imageUrl.startsWith("data:image/svg+xml"));
  }
});
