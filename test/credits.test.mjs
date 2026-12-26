// Whole-app licence audit (Dec 26, stage 4 tests first): every outside source is credited
// on screen and in NOTICE, nothing in the books is under copyright in India, and our own
// pictures are labelled as ours.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { APP_CREDITS } from "../src/data/credits";
import { plateCreditText } from "../src/utils/credits";

const root = path.resolve(import.meta.dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const books = fs.readdirSync(path.join(root, "public/assets/books")).filter((f) => f.endsWith(".json"));

function plates(obj, out = []) {
  if (Array.isArray(obj)) obj.forEach((o) => plates(o, out));
  else if (obj && typeof obj === "object") {
    if (typeof obj.url === "string" && "attribution" in obj) out.push(obj);
    Object.values(obj).forEach((o) => plates(o, out));
  }
  return out;
}

test("the credits list names every outside source, and NOTICE lists the same", () => {
  const notice = read("NOTICE");
  const must = ["audio-storybooks", "Swarm", "My Bookshelf", "Gutendex", "Project Gutenberg", "Wikisource",
    "Kevin MacLeod", "DURU-AI", "Aliva Sahoo", "Peripitus", "John Tenniel", "Hugh Thomson", "Sidney Paget",
    "True Williams", "LibriVox", "Peter Yearsley", "Thomas Daniell", "Rijksmuseum", "React", "Google Fonts"];
  const all = JSON.stringify(APP_CREDITS);
  for (const m of must) {
    assert.ok(all.includes(m), `credits screen misses ${m}`);
    assert.ok(notice.includes(m), `NOTICE misses ${m}`);
  }
  for (const c of APP_CREDITS) {
    assert.ok(c.what && c.who && c.licence && c.use, JSON.stringify(c));
    if (c.url) assert.match(c.url, /^https:\/\//);
  }
});

test("no book picture is still under copyright in India (author died within 60 years)", () => {
  for (const f of books) {
    for (const p of plates(JSON.parse(read(`public/assets/books/${f}`)))) {
      assert.doesNotMatch(p.attribution || "", /Finlay|Saunders|Public domain \(US\)/, `${f}: ${p.url}`);
    }
  }
  assert.doesNotMatch(read("scripts/build-time-machine-full.mjs"), /virgil-finlay|norman-saunders/);
  for (const svg of ["morlock-in-the-ruins", "well-of-the-underworld", "escape-through-time"]) {
    assert.ok(fs.existsSync(path.join(root, `public/books/time-machine-1895/img/${svg}.svg`)), svg);
  }
});

test("share-alike and CC BY pictures name their author; our own pictures say they are ours", () => {
  for (const f of books) {
    for (const p of plates(JSON.parse(read(`public/assets/books/${f}`)))) {
      const a = p.attribution || "";
      if (/CC BY/.test(a)) assert.match(a, /(Photo|Music|Drawing)? ?by |— [A-Z]/, `${f}: ${a}`);
      assert.doesNotMatch(a, /Fine-Press Edition · Paired/, `${f}: ${p.url} reads as if it came from the book`);
      if (/^Original drawing|^Illustration made for Echoes in Ink/.test(a)) assert.equal(p.sourceUrl, undefined, p.url);
    }
  }
});

test("a plate's visible caption carries the credit when its licence asks for one", () => {
  assert.equal(
    plateCreditText({ attribution: "Sacred Lotus — photo by Peripitus · CC BY-SA 4.0 · Wikimedia Commons" }),
    "Photo by Peripitus · CC BY-SA 4.0",
  );
  assert.equal(plateCreditText({ attribution: "Fairytale Waltz — Kevin MacLeod (incompetech.com) · CC BY 3.0" }), "Kevin MacLeod (incompetech.com) · CC BY 3.0");
  assert.equal(plateCreditText({ attribution: "Sir John Tenniel (1820–1914), 1866 · Public domain · Wikimedia Commons" }), null);
  assert.equal(plateCreditText({ attribution: "Original drawing for Echoes in Ink, 2026 · © PP Creations - Paras Pranav" }), "© PP Creations - Paras Pranav");
  assert.equal(plateCreditText(undefined), null);
  assert.equal(plateCreditText({ attribution: "Someone · CC BY 4.0" }), "Someone · CC BY 4.0");
});

test("the app has a Credits screen and the reader shows plate credits", () => {
  const app = read("src/App.tsx");
  assert.match(app, /<CreditsPanel/);
  assert.match(app, /plateCreditText\(leftDisplayPlate\)/);
  assert.match(read("src/components/CreditsPanel.tsx"), /APP_CREDITS/);
});

test("third-party licences for the code bundled into the site are shipped", () => {
  const t = read("THIRD_PARTY_LICENSES.md");
  for (const pkg of ["react", "react-dom", "scheduler"]) assert.match(t, new RegExp(`## ${pkg} `));
  assert.match(t, /MIT License/);
  assert.match(t, /Copyright \(c\) Meta Platforms/);
});
