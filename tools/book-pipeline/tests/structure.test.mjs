// Stage 4 (unit tests, written first) for Unit 2 — book structure.
import test from "node:test";
import assert from "node:assert/strict";
import {
  parsePagesTags,
  headerSection,
  planChapters,
  parsePagelist,
  toRoman,
  buildPages,
} from "../lib/structure.mjs";

test("parsePagesTags reads quoted and unquoted attributes", () => {
  const wt = `{{header|title=X}}
<pages index="Alice's Adventures in Wonderland (1866).djvu" from=17 to="28" fromsection=a />
text <pages index=Other.djvu from=3 to=4/>`;
  assert.deepEqual(parsePagesTags(wt), [
    { index: "Alice's Adventures in Wonderland (1866).djvu", from: 17, to: 28 },
    { index: "Other.djvu", from: 3, to: 4 },
  ]);
  assert.deepEqual(parsePagesTags("no tags"), []);
  // a tag without from/to is ignored (cannot be placed)
  assert.deepEqual(parsePagesTags('<pages index="A.djvu" include=3 />'), []);
});

test("headerSection pulls the section name from {{header}}", () => {
  assert.equal(
    headerSection("{{header\n | title = [[..]]\n | section = Chapter I. Down the Rabbit-Hole\n | previous = x\n}}"),
    "Chapter I. Down the Rabbit-Hole",
  );
  assert.equal(headerSection("{{header|title=x}}"), "");
});

test("planChapters orders by start page and needs one shared index", () => {
  const subs = [
    { title: "Book/Chapter 2", wikitext: '{{header|section=Chapter II. The Pool of Tears}}<pages index="B.djvu" from=30 to=41 />' },
    { title: "Book/Chapter 1", wikitext: '{{header|section=Chapter I. Down the Rabbit-Hole}}<pages index="B.djvu" from=17 to=29 />' },
    { title: "Book/Notes", wikitext: "no pages here" },
  ];
  const plan = planChapters(subs);
  assert.equal(plan.index, "B.djvu");
  assert.deepEqual(plan.chapters, [
    { n: 1, title: "Chapter I. Down the Rabbit-Hole", source: "Book/Chapter 1", from: 17, to: 29 },
    { n: 2, title: "Chapter II. The Pool of Tears", source: "Book/Chapter 2", from: 30, to: 41 },
  ]);
  assert.throws(
    () => planChapters([
      { title: "a", wikitext: '<pages index="A.djvu" from=1 to=2 />' },
      { title: "b", wikitext: '<pages index="B.djvu" from=3 to=4 />' },
    ]),
    /more than one scan/,
  );
  assert.throws(() => planChapters([]), /no <pages> tags/);
});

test("planChapters falls back to the subpage name for a title", () => {
  const plan = planChapters([{ title: "Book/Preface", wikitext: '<pages index="B.djvu" from=5 to=6 />' }]);
  assert.equal(plan.chapters[0].title, "Preface");
});

test("toRoman", () => {
  assert.equal(toRoman(1), "i");
  assert.equal(toRoman(4), "iv");
  assert.equal(toRoman(14), "xiv");
  assert.equal(toRoman(1994), "mcmxciv");
  assert.equal(toRoman(0), "");
});

test("parsePagelist maps scan pages to printed labels", () => {
  const idx = `{{:MediaWiki:Proofreadpage_index_template
|Pages=<pagelist 1=Cover 2to3=- 4to8=roman 4=1 9=1 9to10=highroman 11=3 />
}}`;
  const labels = parsePagelist(idx, 13);
  assert.deepEqual(labels, ["Cover", "", "", "i", "ii", "iii", "iv", "v", "I", "II", "3", "4", "5"]);
  // no pagelist: label = scan number
  assert.deepEqual(parsePagelist("", 3), ["1", "2", "3"]);
});

test("buildPages classifies every scan page and assigns chapters", () => {
  const chapters = [
    { n: 1, title: "Chapter I", from: 3, to: 4 },
    { n: 2, title: "Chapter II", from: 4, to: 5 },
  ];
  const fetched = new Map([
    [1, { exists: true, quality: 3, text: "TITLE PAGE", images: [] }],
    [2, { exists: true, quality: 0, text: "", images: [] }],
    [3, { exists: true, quality: 4, text: "Alice was beginning", images: [{ file: "P1.png", caption: "Rabbit" }] }],
    [4, { exists: true, quality: 3, text: "end of one. CHAPTER II.", images: [] }],
    [5, { exists: true, quality: 3, text: "", images: [{ file: "P2.png", caption: "" }] }],
    // 6 never created on Wikisource
    [7, { exists: true, quality: 3, text: "THE END", images: [] }],
  ]);
  const labels = ["Cover", "", "1", "2", "", "3", "4"];
  const pages = buildPages({ pageCount: 7, chapters, fetched, labels });
  assert.deepEqual(
    pages.map((p) => [p.seq, p.printed, p.kind, p.chapter]),
    [
      [1, "Cover", "front", 0],
      [2, "", "blank", 0],
      [3, "1", "text", 1],
      [4, "2", "text", 1],
      [5, "", "plate", 2],
      [6, "3", "missing", 3],
      [7, "4", "back", 3],
    ],
  );
  assert.equal(pages[2].images[0].file, "P1.png");
  assert.equal(pages[2].quality, 4);
});

test("planChapters names the main page's own pages 'Opening pages'", () => {
  const plan = planChapters([
    { title: "Book", wikitext: '{{header|title=Book}}<pages index="B.djvu" from=3 to=6 />' },
    { title: "Book/Chapter 1", wikitext: '{{header|section=Chapter 1}}<pages index="B.djvu" from=7 to=9 />' },
  ]);
  assert.deepEqual(plan.chapters.map((c) => c.title), ["Opening pages", "Chapter 1"]);
});
