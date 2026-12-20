// Stage 4 (unit tests, written first) for Unit 1 — text helpers.
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalise,
  sha256,
  decodeEntities,
  stripNoinclude,
  htmlToPage,
} from "../lib/text.mjs";

test("normalise unifies quotes, dashes, spaces and Unicode form", () => {
  const raw = "  \u201CCurious\u201D\u00A0said  Alice \u2014 \u2018very\u2019\n\n curious\u2026 ";
  assert.equal(normalise(raw), "\"Curious\" said Alice - 'very' curious...");
  // NFC: decomposed é becomes composed é
  assert.equal(normalise("cafe\u0301"), "caf\u00E9");
  // Devanagari survives untouched apart from spacing
  assert.equal(normalise("ईदगाह  \n मेला"), "ईदगाह मेला");
  assert.equal(normalise(""), "");
  assert.equal(normalise(undefined), "");
});

test("sha256 is stable hex", () => {
  assert.equal(
    sha256("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});

test("decodeEntities handles named, decimal and hex entities", () => {
  assert.equal(
    decodeEntities("&lt;a&gt; &amp; &quot;b&quot; &#39;c&#39; &#x2014; &nbsp;&mdash;&hellip;&rsquo;&unknown;"),
    "<a> & \"b\" 'c' \u2014 \u00A0\u2014\u2026\u2019&unknown;",
  );
});

test("stripNoinclude removes running header and footer only", () => {
  const wt = "<noinclude>{{rh|10|ALICE|}}</noinclude>Body text here.<noinclude>{{smallrefs}}</noinclude>";
  assert.equal(stripNoinclude(wt), "Body text here.");
  assert.equal(stripNoinclude("no tags"), "no tags");
});

test("htmlToPage keeps paragraphs, drops refs and edit chrome, lists images", () => {
  const html = `<div class="mw-parser-output">
    <p>Alice was beginning to get very <i>tired</i> of sitting&nbsp;by her sister<sup class="reference">[1]</sup>,</p>
    <!-- comment -->
    <style>.x{}</style>
    <figure><a href="/wiki/File:Alice_par_John_Tenniel_01.png" class="mw-file-description"><img src="//x/y.png" alt="White Rabbit"></a><figcaption>The White Rabbit</figcaption></figure>
    <p>and of having nothing to do:<br>once or twice</p>
    <span class="mw-editsection">[edit]</span>
  </div>`;
  const page = htmlToPage(html);
  assert.equal(
    page.text,
    "Alice was beginning to get very tired of sitting by her sister,\n\nThe White Rabbit\n\nand of having nothing to do:\nonce or twice",
  );
  assert.deepEqual(page.images, [
    { file: "Alice par John Tenniel 01.png", caption: "The White Rabbit" },
  ]);
});

test("htmlToPage on an empty or image-only page", () => {
  assert.deepEqual(htmlToPage(""), { text: "", images: [] });
  const p = htmlToPage('<a href="/wiki/File:Plate.jpg" class="mw-file-description"><img src="a"></a>');
  assert.equal(p.text, "");
  assert.deepEqual(p.images, [{ file: "Plate.jpg", caption: "" }]);
});

test("htmlToPage decodes percent-encoded file names into title form", () => {
  const p = htmlToPage('<a href="/wiki/File:Alice%27s_plate_%28x%29.png" class="mw-file-description"><img></a>');
  assert.equal(p.images[0].file, "Alice's plate (x).png");
});

test("htmlToPage keeps poem lines single-spaced", () => {
  const html = '<div class="poem"><p>Thus grew the tale of Wonderland:<br>\nThus slowly, one by one,<br />\n</p><p>Alice! a childish story take,</p></div>';
  assert.equal(htmlToPage(html).text, "Thus grew the tale of Wonderland:\nThus slowly, one by one,\n\nAlice! a childish story take,");
});
