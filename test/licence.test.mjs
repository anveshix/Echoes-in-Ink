// Licence clean-up (Dec 26, stage 4 tests first): no Google demo media, credits shown, notices present.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ALL_CLASSIC_STORYBOOKS } from "../src/data/presets";
import { musicCredit } from "../src/utils/musicCredit";
import { validateRemoteAssetUrl } from "../server/lib/exportUtils";

const root = path.resolve(import.meta.dirname, "..");
const TEXT = /\.(ts|tsx|mjs|js|json|html|css|md|txt)$/;
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (TEXT.test(e.name)) out.push(p);
  }
  return out;
}

test("no Google AI Studio demo media is linked anywhere in the app", () => {
  const files = [...walk(path.join(root, "src")), ...walk(path.join(root, "server")), ...walk(path.join(root, "public")), path.join(root, "index.html")];
  const hits = files.filter((f) => fs.readFileSync(f, "utf8").includes("gstatic.com/aistudio"));
  assert.deepEqual(hits.map((f) => path.relative(root, f)), []);
});

test("notes copied from someone else's artifact are gone", () => {
  const dir = path.join(root, "public/assets/aistudio");
  const left = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^stir_.*\.txt$|flock/i.test(n)) : [];
  assert.deepEqual(left, []);
});

test("NOTICE credits the Apache-2.0 starter app and LICENSE no longer claims everything", () => {
  const notice = fs.readFileSync(path.join(root, "NOTICE"), "utf8");
  assert.match(notice, /audio-storybooks/);
  assert.match(notice, /Apache License, Version 2\.0/);
  assert.match(notice, /Kevin MacLeod/);
  assert.ok(fs.existsSync(path.join(root, "LICENSES/Apache-2.0.txt")));
  const lic = fs.readFileSync(path.join(root, "LICENSE"), "utf8");
  assert.doesNotMatch(lic, /is the\s+original work of the Proprietor/);
  assert.match(lic, /does NOT cover/);
});

test("every classic opening uses public-domain plates with a visible credit", () => {
  for (const book of ALL_CLASSIC_STORYBOOKS) {
    const urls = [book.coverImageUrl, book.charSheetImageUrl];
    for (const p of book.pages) {
      urls.push(p.imageUrl, p.dioramaUrl);
      for (const pl of p.plates || []) {
        urls.push(pl.imageUrl);
        if (pl.imageUrl) assert.ok(pl.attribution, `${book.id} plate "${pl.title}" has no credit`);
      }
    }
    for (const u of urls.filter(Boolean)) {
      // The Prophet's local plates were already missing on main before this clean-up (open risk).
      if (u.startsWith("./")) {
        if (book.id !== "06_the_prophet") assert.ok(fs.existsSync(path.join(root, "public", u)), `${book.id}: ${u} is missing`);
      } else assert.match(u, /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//, `${book.id}: ${u}`);
    }
  }
});

test("demo narration is gone: openings keep their timeline so the device voice reads each line", () => {
  for (const book of ALL_CLASSIC_STORYBOOKS) {
    assert.equal(book.masterAudioUrl, undefined, book.id);
    const opening = book.pages.filter((p) => !p.useSpeechNarration);
    for (const p of opening) {
      assert.equal(typeof p.startSec, "number", `${book.id} page ${p.pageNumber}`);
      assert.ok((p.dialogueLines || []).length > 0, `${book.id} page ${p.pageNumber} has lines to read`);
    }
  }
});

test("background music always carries a credit, and CC BY music links its licence", () => {
  for (const book of ALL_CLASSIC_STORYBOOKS) {
    if (book.backgroundMusicUrl) assert.ok(book.musicAttribution, `${book.id} music has no credit`);
    // The Prophet's music file was already missing on main before this clean-up (open risk).
    const knownMissing = ["./books/the-prophet-1923/audio/meditation-impromptu.mp3"];
    if (book.backgroundMusicUrl?.startsWith("./") && !knownMissing.includes(book.backgroundMusicUrl)) {
      assert.ok(fs.existsSync(path.join(root, "public", book.backgroundMusicUrl)), book.backgroundMusicUrl);
    }
  }
  assert.deepEqual(musicCredit("Fairytale Waltz — Kevin MacLeod (incompetech.com) · CC BY 3.0 · Wikimedia Commons"), {
    text: "Music: Fairytale Waltz — Kevin MacLeod (incompetech.com) · Licensed under CC BY 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
  });
  assert.deepEqual(musicCredit("Pillow Waltz — DURU-AI, CC0 1.0; attribution not required, credited here for provenance."), {
    text: "Music: Pillow Waltz — DURU-AI · CC0 1.0 (public domain)",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
  });
  assert.equal(musicCredit("Song — A · CC BY 4.0").licenseUrl, "https://creativecommons.org/licenses/by/4.0/");
  assert.equal(musicCredit(""), null);
  assert.equal(musicCredit(undefined), null);
  assert.deepEqual(musicCredit("Some Tune — Someone"), { text: "Music: Some Tune — Someone", licenseUrl: null });
});

test("the export fetcher only accepts Wikimedia Commons files", () => {
  assert.ok(validateRemoteAssetUrl("https://upload.wikimedia.org/wikipedia/commons/1/17/Thomson-PP01.jpg"));
  assert.equal(validateRemoteAssetUrl("https://www.gstatic.com/aistudio/starter-apps/audio-storybooks/a.png"), null);
  assert.equal(validateRemoteAssetUrl("http://upload.wikimedia.org/wikipedia/commons/a.png"), null);
  assert.equal(validateRemoteAssetUrl("https://upload.wikimedia.org/wikipedia/commons/../x"), null);
  assert.equal(validateRemoteAssetUrl("https://upload.wikimedia.org/wikipedia/commons/a.png?x=1"), null);
});

test("the reader shows the music credit on screen, not only in a tooltip", () => {
  const app = fs.readFileSync(path.join(root, "src/App.tsx"), "utf8");
  assert.match(app, /musicCredit\(storybook\.musicAttribution\)/);
  assert.match(app, /data-testid="music-credit"/);
});
