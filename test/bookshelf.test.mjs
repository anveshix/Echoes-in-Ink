import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FUTURE_SKILLS_DEFAULT_BOOKS,
  SHELF_COVER_SWATCHES,
  createShelfBook,
  filterShelfBooks,
  formatStarString,
  getCoverSwatch,
  moveShelfBook,
  shelfBookToStorybook,
  suggestCoverId,
} from "../src/data/bookshelf.ts";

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
  const sample = FUTURE_SKILLS_DEFAULT_BOOKS.slice(0, 3);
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

test("filterShelfBooks filters by category and reading status", () => {
  const custom = createShelfBook({
    title: "My Notes",
    author: "Reader",
    status: "read",
  });
  const list = [...FUTURE_SKILLS_DEFAULT_BOOKS, custom];
  assert.equal(filterShelfBooks(list, "all").length, list.length);
  assert.equal(filterShelfBooks(list, "future-skill").length, list.length);
  assert.ok(filterShelfBooks(list, "read").some((b) => b.id === custom.id));
  assert.equal(filterShelfBooks(list, "classic").length, 0);
});

test("shelfBookToStorybook produces a valid multi-folio reader edition", () => {
  const fallback = {
    id: "fallback",
    roman: "I",
    title: "Fallback",
    author: "Author",
    palette: {
      paper: "#F6F2EA",
      card: "#EFE9DC",
      ink: "#1E1B18",
      muted: "#6B645A",
      accent: "#0f2463",
      rule: "#D5CBB8",
    },
    pages: [
      {
        pageNumber: 1,
        sceneLabel: "FOLIO I",
        chapterTitle: "OPENING",
        imageCaption: "Plate",
        illustrationPrompt: "",
        imageUrl: "https://example.com/plate.png",
        narrativeText: "",
        dialogueLines: [],
      },
    ],
  };

  const edition = shelfBookToStorybook(FUTURE_SKILLS_DEFAULT_BOOKS[0], fallback);
  assert.equal(edition.title, "AI literacy");
  assert.equal(edition.pages.length, 2);
  assert.ok(edition.pages[0].dialogueLines.length >= 2);
  assert.equal(edition.pages[0].imageUrl, "https://example.com/plate.png");
});

test("index.html preserves pp-shield and sets Echoes in Ink metadata", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf-8");
  assert.match(html, /<!-- pp-shield:begin -->/);
  assert.match(html, /<!-- pp-shield:end -->/);
  assert.match(html, /<title>Echoes in Ink/i);
  assert.match(html, /Fraunces/);
  assert.match(html, /IBM\+Plex\+Mono/);
});
