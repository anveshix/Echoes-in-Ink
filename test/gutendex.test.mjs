import test from "node:test";
import assert from "node:assert/strict";
import {
  CURATED_GUTENDEX_CATALOG,
  filterCuratedCatalog,
  normalizeGutenbergAuthor,
  normalizeGutendexBook,
  parseGutenbergPlainTextToFullBook,
  sanitizeGutenbergCoverUrl,
  toRomanNumeral,
  validateGutenbergId,
} from "../server/lib/gutendexParser.ts";
import {
  createShelfBook,
  sanitizeShelfBooksFromStorage,
  shelfBookToStorybook,
} from "../src/data/bookshelf.ts";
import { expandFullBookPages } from "../src/utils/fullBook.ts";
import { hasFullBookAvailable } from "../src/data/fullBookLoader.ts";

test("validateGutenbergId accepts positive safe integers and rejects traversal/invalid inputs", () => {
  assert.equal(validateGutenbergId(84), 84);
  assert.equal(validateGutenbergId("1342"), 1342);
  assert.equal(validateGutenbergId(" 58585 "), 58585);
  assert.equal(validateGutenbergId(0), null);
  assert.equal(validateGutenbergId(-10), null);
  assert.equal(validateGutenbergId("0123"), null);
  assert.equal(validateGutenbergId("../etc/passwd"), null);
  assert.equal(validateGutenbergId("84?foo=1"), null);
  assert.equal(validateGutenbergId("10000000"), null);
  assert.equal(validateGutenbergId(""), null);
});

test("sanitizeGutenbergCoverUrl strictly allowlists https gutenberg.org hosts", () => {
  assert.equal(
    sanitizeGutenbergCoverUrl("https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"),
    "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"
  );
  assert.equal(
    sanitizeGutenbergCoverUrl("https://gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"),
    "https://gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"
  );
  assert.equal(
    sanitizeGutenbergCoverUrl("http://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg"),
    undefined
  );
  assert.equal(sanitizeGutenbergCoverUrl("javascript:alert(1)"), undefined);
  assert.equal(sanitizeGutenbergCoverUrl("https://evil.example/cover.jpg"), undefined);
  assert.equal(sanitizeGutenbergCoverUrl("https://127.0.0.1/secret"), undefined);
});

test("normalizeGutenbergAuthor converts Last, First and honorifics cleanly", () => {
  assert.equal(
    normalizeGutenbergAuthor("Shelley, Mary Wollstonecraft"),
    "Mary Wollstonecraft Shelley"
  );
  assert.equal(
    normalizeGutenbergAuthor("Doyle, Arthur Conan, Sir"),
    "Sir Arthur Conan Doyle"
  );
  assert.equal(normalizeGutenbergAuthor("Marcus Aurelius"), "Marcus Aurelius");
  assert.equal(normalizeGutenbergAuthor("   "), "Unknown Author");
});

test("toRomanNumeral formats standard chapter numerals", () => {
  assert.equal(toRomanNumeral(1), "I");
  assert.equal(toRomanNumeral(4), "IV");
  assert.equal(toRomanNumeral(9), "IX");
  assert.equal(toRomanNumeral(14), "XIV");
  assert.equal(toRomanNumeral(42), "XLII");
});

test("normalizeGutendexBook filters out copyrighted entries and extracts sanitized cover URLs", () => {
  const copyrighted = normalizeGutendexBook({
    id: 99999,
    title: "Modern Book",
    copyright: true,
    authors: [{ name: "Author, Test" }],
    formats: { "text/plain; charset=utf-8": "https://www.gutenberg.org/ebooks/99999.txt.utf-8" },
  });
  assert.equal(copyrighted, null);

  const valid = normalizeGutendexBook({
    id: 84,
    title: "Frankenstein; Or, The Modern Prometheus",
    copyright: false,
    authors: [{ name: "Shelley, Mary Wollstonecraft", birth_year: 1797, death_year: 1851 }],
    subjects: ["Science fiction", "Monsters -- Fiction"],
    bookshelves: ["Gothic Fiction"],
    languages: ["en"],
    download_count: 182729,
    formats: {
      "image/jpeg": "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg",
      "text/plain; charset=us-ascii": "https://www.gutenberg.org/ebooks/84.txt.utf-8",
    },
  });

  assert.ok(valid);
  assert.equal(valid.gutenbergId, 84);
  assert.equal(valid.author, "Mary Wollstonecraft Shelley");
  assert.equal(valid.coverUrl, "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg");
  assert.equal(valid.hasPlainText, true);
});

test("filterCuratedCatalog supports search, topic filtering, and pagination", () => {
  assert.ok(CURATED_GUTENDEX_CATALOG.length >= 20);

  const frank = filterCuratedCatalog({ search: "frankenstein", page: 1 });
  assert.equal(frank.source, "curated");
  assert.ok(frank.results.some((b) => b.gutenbergId === 84));

  const phil = filterCuratedCatalog({ topic: "philosophy", page: 1 });
  assert.ok(phil.results.length >= 2);
  assert.ok(phil.results.some((b) => /Meditations|Art of War|Republic|Prophet/i.test(b.title)));
});

test("parseGutenbergPlainTextToFullBook strips Gutenberg boilerplate and splits chapters into paginated pages", () => {
  const sampleText = [
    "The Project Gutenberg eBook of Sample Novel",
    "*** START OF THE PROJECT GUTENBERG EBOOK SAMPLE NOVEL ***",
    "",
    "CHAPTER I",
    "",
    "[Illustration: Frontispiece]",
    "",
    "It was a bright cold morning when the letter arrived at the quiet house beside the river. " +
      "Everyone gathered around the oak table to read the sealed dispatch aloud in hushed tones. " +
      "Long paragraphs flowed smoothly across the parchment as the wind stirred the tall poplars outside.",
    "",
    "“We must set out before noon,” said Eleanor with calm determination as she folded the paper.",
    "",
    "CHAPTER II",
    "",
    "By midday the carriage stood waiting at the iron gates under a clear northern sky. " +
      "The coachman checked the harness twice before lifting the lantern into its brass bracket. " +
      "Across the valley, church bells chimed the hour while travellers hurried along the lane.",
    "",
    "*** END OF THE PROJECT GUTENBERG EBOOK SAMPLE NOVEL ***",
    "End of Project Gutenberg License",
  ].join("\n");

  const parsed = parseGutenbergPlainTextToFullBook(sampleText, {
    gutenbergId: 84,
    title: "Sample Novel",
    author: "Jane Doe",
    year: "1818",
    coverUrl: "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg",
  });

  assert.equal(parsed.gutenbergId, 84);
  assert.equal(parsed.totalChapters, 2);
  assert.equal(parsed.chapters[0].chapterTitle, "CHAPTER I");
  assert.equal(parsed.chapters[1].chapterTitle, "CHAPTER II");
  assert.ok(parsed.chapters[0].illustration?.url.includes("gutenberg.org"));
  const allText = parsed.chapters
    .flatMap((c) => c.pages.flatMap((p) => p.paragraphs))
    .join(" ");
  assert.ok(!allText.includes("START OF THE PROJECT GUTENBERG"));
  assert.ok(!allText.includes("END OF THE PROJECT GUTENBERG"));
  assert.ok(!allText.includes("[Illustration:"));
  assert.ok(allText.includes("bright cold morning"));
  assert.ok(allText.includes("carriage stood waiting"));
});

test("Gutenberg ShelfBook creates deterministic ID, persists cleanly, and replaces placeholder pages on expandFullBookPages", () => {
  const shelfBook = createShelfBook({
    title: "Frankenstein; Or, The Modern Prometheus",
    author: "Mary Wollstonecraft Shelley",
    gutenbergId: 84,
    coverImageUrl: "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg",
    year: "1818",
  });

  assert.equal(shelfBook.id, "gutenberg-84");
  assert.equal(shelfBook.gutenbergId, 84);
  assert.equal(shelfBook.numberLabel, "PG #84");
  assert.equal(hasFullBookAvailable(shelfBook.id, shelfBook.gutenbergId), true);

  // Sanitization preserves valid Gutenberg fields and drops untrusted cover URLs
  const sanitized = sanitizeShelfBooksFromStorage([], {
    customBooks: [
      { ...shelfBook, coverImageUrl: "https://evil.example/bad.jpg" },
    ],
  });
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].gutenbergId, 84);
  assert.equal(sanitized[0].coverImageUrl, undefined);

  // Expanding a Gutenberg Storybook replaces placeholder loading pages cleanly
  const baseStorybook = shelfBookToStorybook(shelfBook);
  assert.equal(baseStorybook.gutenbergId, 84);
  assert.ok(baseStorybook.pages.every((p) => p.useSpeechNarration === true));

  const parsed = parseGutenbergPlainTextToFullBook(
    "CHAPTER I\n\nFirst real chapter paragraph with enough words to render cleanly on folio one.\n\nCHAPTER II\n\nSecond chapter begins with a clear horizon and steady prose.",
    {
      gutenbergId: 84,
      title: shelfBook.title,
      author: shelfBook.author,
      year: "1818",
    }
  );
  const expanded = expandFullBookPages(baseStorybook, parsed);
  assert.equal(expanded.isFullBookLoaded, true);
  assert.equal(expanded.pages[0].chapterTitle, "CHAPTER I");
  assert.ok(expanded.pages[0].narrativeText.includes("First real chapter"));
});
