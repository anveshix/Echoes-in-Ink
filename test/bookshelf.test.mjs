import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FUTURE_SKILLS_DEFAULT_BOOKS,
  SHELF_COVER_SWATCHES,
  buildInitialShelfBooks,
  createShelfBook,
  filterShelfBooks,
  formatStarString,
  getCoverSwatch,
  moveShelfBook,
  resolveShelfBookStorybook,
  sanitizeShelfBooksFromStorage,
  shelfBookToStorybook,
  suggestCoverId,
} from "../src/data/bookshelf.ts";
import { ALL_CLASSIC_STORYBOOKS } from "../src/data/presets.ts";
import { resolveScoreMoodForBookId } from "../src/utils/ambientScore.ts";

const ROOT = process.cwd();

test("suggestCoverId is deterministic and returns a known swatch id", () => {
  const validIds = new Set(SHELF_COVER_SWATCHES.map((s) => s.id));
  const a = suggestCoverId("AI literacy", "Future Skills Library");
  const b = suggestCoverId("ai literacy", "future skills library");
  assert.equal(a, b);
  assert.ok(validIds.has(a));
  assert.ok(validIds.has(suggestCoverId("", "")));
});

test("getCoverSwatch falls back cleanly for unknown ids", () => {
  assert.equal(getCoverSwatch("does-not-exist").id, SHELF_COVER_SWATCHES[0].id);
  assert.equal(getCoverSwatch("rose").id, "rose");
});

test("formatStarString clamps out-of-range ratings", () => {
  assert.equal(formatStarString(0), "☆☆☆☆☆");
  assert.equal(formatStarString(4), "★★★★☆");
  assert.equal(formatStarString(99), "★★★★★");
  assert.equal(formatStarString(-3), "☆☆☆☆☆");
});

test("createShelfBook validates required title and clamps fields", () => {
  assert.throws(() => createShelfBook({ title: "   ", author: "A" }), /title/i);

  const created = createShelfBook({
    title: "  Systems Craft  ",
    author: "",
    pages: 99999,
    rating: 7,
    status: "reading",
    review: "Practical field guide.",
  });
  assert.equal(created.title, "Systems Craft");
  assert.equal(created.author, "Unknown Author");
  assert.equal(created.pages, 5000);
  assert.equal(created.rating, 5);
  assert.equal(created.status, "reading");
  assert.equal(created.category, "custom");
});

test("moveShelfBook reorders entries and respects shelf boundaries", () => {
  const sample = buildInitialShelfBooks(ALL_CLASSIC_STORYBOOKS).slice(0, 3);
  const firstId = sample[0].id;
  const lastId = sample[2].id;

  const unchangedStart = moveShelfBook(sample, firstId, -1);
  assert.deepEqual(
    unchangedStart.map((b) => b.id),
    sample.map((b) => b.id)
  );

  const unchangedEnd = moveShelfBook(sample, lastId, 1);
  assert.deepEqual(
    unchangedEnd.map((b) => b.id),
    sample.map((b) => b.id)
  );

  const movedRight = moveShelfBook(sample, firstId, 1);
  assert.equal(movedRight[1].id, firstId);
  assert.equal(movedRight[0].id, sample[1].id);
});

test("buildInitialShelfBooks contains strictly the 7 curated Classics with zero added books", () => {
  assert.equal(FUTURE_SKILLS_DEFAULT_BOOKS.length, 0);
  const shelf = buildInitialShelfBooks(ALL_CLASSIC_STORYBOOKS);
  assert.equal(shelf.length, 7);
  assert.equal(new Set(shelf.map((b) => b.id)).size, 7);
  assert.ok(shelf.every((b) => b.category === "classic"));
  assert.deepEqual(
    shelf.map((b) => b.title),
    [
      "Pride and Prejudice",
      "The Hound of the Baskervilles",
      "Alice’s Adventures in Wonderland",
      "The Time Machine",
      "The Adventures of Tom Sawyer",
      "The Prophet",
      "Siddhartha",
    ]
  );

  assert.equal(filterShelfBooks(shelf, "all").length, 7);
  assert.equal(filterShelfBooks(shelf, "classic").length, 7);
  assert.equal(filterShelfBooks(shelf, "future-skill").length, 0);

  const toRead = filterShelfBooks(shelf, "to-read");
  const reading = filterShelfBooks(shelf, "reading");
  const read = filterShelfBooks(shelf, "read");
  assert.equal(toRead.length + reading.length + read.length, 7);

  const custom = createShelfBook({
    title: "My Notes",
    author: "Reader",
    status: "read",
  });
  const withCustom = [...shelf, custom];
  assert.equal(filterShelfBooks(withCustom, "future-skill").length, 1);
  assert.ok(filterShelfBooks(withCustom, "read").some((b) => b.id === custom.id));
});

test("resolveShelfBookStorybook strictly routes all 7 curated Classics accurately", () => {
  const shelf = buildInitialShelfBooks(ALL_CLASSIC_STORYBOOKS);
  for (const shelfBook of shelf) {
    const resolved = resolveShelfBookStorybook(shelfBook, ALL_CLASSIC_STORYBOOKS);
    assert.equal(resolved.title, shelfBook.title);
    assert.equal(resolved.id, shelfBook.classicBookId);
    const hasStudioAudio = Boolean(resolved.masterAudioUrl && resolved.masterAudioUrl.includes(resolved.id));
    // Dec 26: openings without a studio recording are read by the device voice over credited music.
    const hasScoredAudio = Boolean(resolved.backgroundMusicUrl && resolved.musicAttribution);
    assert.ok(hasStudioAudio || hasScoredAudio, `${resolved.title} missing audio configuration`);
    assert.ok(resolved.pages.length >= 3);
  }
});

test("shelfBookToStorybook ignores fallbackBook so Pride & Prejudice cannot leak", () => {
  const poisonedFallback = {
    ...ALL_CLASSIC_STORYBOOKS[0],
  };
  const custom = createShelfBook({
    title: "Field Notes",
    author: "Reader",
    summary: "Independent notebook.",
  });
  const edition = shelfBookToStorybook(custom, poisonedFallback);
  assert.equal(edition.title, "Field Notes");
  assert.equal(edition.pages.length, 3);
  assert.equal(edition.masterAudioUrl, undefined);
  assert.equal(edition.backgroundMusicUrl, undefined);
  assert.notEqual(edition.charSheetImageUrl, poisonedFallback.charSheetImageUrl);
  assert.notEqual(edition.pages[0].imageUrl, poisonedFallback.pages[0].imageUrl);
  assert.ok(resolveScoreMoodForBookId(edition.id));
});

test("sanitizeShelfBooksFromStorage blocks ID/routing overrides while keeping user notes", () => {
  const initial = buildInitialShelfBooks(ALL_CLASSIC_STORYBOOKS);
  const tampered = {
    order: ["classic-03_alice_in_wonderland", "classic-01_pride_and_prejudice"],
    overrides: {
      "classic-03_alice_in_wonderland": {
        status: "read",
        rating: 9,
        review: "Timeless classic.",
        classicBookId: "01_pride_and_prejudice",
        category: "custom",
        title: "Hijacked Title",
      },
    },
    customBooks: [
      {
        id: "classic-01_pride_and_prejudice",
        title: "Shadow Attempt",
        author: "Bad",
        pages: 10,
        category: "custom",
        status: "read",
        rating: 1,
        review: "",
        coverId: "rose",
        summary: "nope",
      },
    ],
  };

  const merged = sanitizeShelfBooksFromStorage(initial, tampered);
  assert.equal(merged.length, 7);
  assert.equal(merged[0].id, "classic-03_alice_in_wonderland");
  assert.equal(merged[0].title, "Alice’s Adventures in Wonderland");
  assert.equal(merged[0].category, "classic");
  assert.equal(merged[0].classicBookId, "03_alice_in_wonderland");
  assert.equal(merged[0].status, "read");
  assert.equal(merged[0].rating, 5);
  assert.equal(merged[0].review, "Timeless classic.");
  assert.equal(merged[1].title, "Pride and Prejudice");
});

test("index.html preserves pp-shield and sets Echoes in Ink metadata", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  assert.match(html, /<!-- pp-shield:begin -->/);
  assert.match(html, /<!-- pp-shield:end -->/);
  assert.match(html, /<title>Echoes in Ink/i);
  assert.match(html, /Fraunces/);
  assert.match(html, /IBM\+Plex\+Mono/);
});
