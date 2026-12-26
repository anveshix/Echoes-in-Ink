// Stage 4 (tests first) — Unit 5c: the reader plays each page's part of the LibriVox recording.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { bookToStorybook } from "../src/utils/bookLoader.ts";
import { segmentDone, nextNarratedPage, narrationLabel } from "../src/utils/pageNarration.ts";

const meta = {
  id: "demo", title: "Demo", author: "A", year: "1866",
  edition: { label: "Demo Press", scan: "D.djvu", pages: 3 },
  chapters: [{ n: 1, title: "Ch", file: "chapters/01.json", firstSeq: 1, lastSeq: 3, pageCount: 3, plate: null }],
  narration: { kind: "librivox", reader: "Peter Yearsley", project: "https://librivox.org/900", recordings: { "01": "https://a/01.mp3" } },
};
const chapters = [{
  chapter: 1, title: "Ch", pages: [
    { seq: 1, printed: "1", kind: "text", text: "Alice", images: [], audio: { rec: "01", start: 2.5, end: 9.75, conf: 0.97 } },
    { seq: 2, printed: "2", kind: "text", text: "Contents", images: [], voice: "device" },
    { seq: 3, printed: "3", kind: "text", text: "Rabbit", images: [], audio: { rec: "01", start: 10, end: 20 } },
  ],
}];

test("loader: pages carry their part of the recording; device-voice pages carry none", () => {
  const book = bookToStorybook(meta, chapters, "./books/demo/");
  assert.deepEqual(book.pages[0].narration, { url: "https://a/01.mp3", start: 2.5, end: 9.75 });
  assert.equal(book.pages[1].narration, undefined);
  assert.equal(book.narrationCredit, "Read by Peter Yearsley · LibriVox · public domain");
  const plain = bookToStorybook({ ...meta, narration: undefined }, chapters, "./");
  assert.equal(plain.pages[0].narration, undefined);
  assert.equal(plain.narrationCredit, undefined);
  // a page pointing at a recording the book doesn't list gets no narration
  const odd = structuredClone(chapters);
  odd[0].pages[0].audio.rec = "07";
  assert.equal(bookToStorybook(meta, odd, "./").pages[0].narration, undefined);
});

test("segmentDone, nextNarratedPage and the label", () => {
  const seg = { url: "u", start: 2, end: 5 };
  assert.equal(segmentDone(4.9, seg), false);
  assert.equal(segmentDone(5, seg), true);
  assert.equal(segmentDone(1, null), true);
  const pages = [{ narration: seg }, {}, { narration: { url: "u", start: 6, end: 8 } }];
  assert.equal(nextNarratedPage(pages, 0), 2);
  assert.equal(nextNarratedPage(pages, 2), -1);
  assert.equal(narrationLabel(false), "▶ Listen (सुनें)");
  assert.equal(narrationLabel(true), "❚❚ Pause (रोकें)");
});

test("the reader shows the Listen button and the reader's credit", () => {
  const app = fs.readFileSync(path.resolve(import.meta.dirname, "../src/App.tsx"), "utf8");
  assert.match(app, /<PageNarrationButton/);
  const comp = fs.readFileSync(path.resolve(import.meta.dirname, "../src/components/PageNarrationButton.tsx"), "utf8");
  assert.match(comp, /segmentDone/);
  assert.match(comp, /narrationCredit/);
});
