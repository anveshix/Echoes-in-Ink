import test from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { buildZipArchive } from "../server/lib/zipBuilder";
import { buildEpub3FromAssets } from "../server/lib/epubCompiler";
import {
  buildMp4CueSegments,
  escapeXml,
  formatSmilTime,
  mixHexColors,
  parseDataUrl,
  sanitizeExportStorybook,
  sanitizeFilename,
  sanitizeHexColor,
  validateRemoteAssetUrl,
  wrapTextLines,
} from "../server/lib/exportUtils";

function parseZipEntries(zipBuf) {
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  for (let i = zipBuf.length - 22; i >= Math.max(0, zipBuf.length - 65557); i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.ok(eocdOffset >= 0, "EOCD signature not found");

  const entryCount = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const entries = [];
  let cursor = cdOffset;

  for (let i = 0; i < entryCount; i++) {
    assert.equal(zipBuf.readUInt32LE(cursor), 0x02014b50, "Central directory signature mismatch");
    const method = zipBuf.readUInt16LE(cursor + 10);
    const compressedSize = zipBuf.readUInt32LE(cursor + 20);
    const nameLen = zipBuf.readUInt16LE(cursor + 28);
    const extraLen = zipBuf.readUInt16LE(cursor + 30);
    const commentLen = zipBuf.readUInt16LE(cursor + 32);
    const localOffset = zipBuf.readUInt32LE(cursor + 42);
    const name = zipBuf.subarray(cursor + 46, cursor + 46 + nameLen).toString("utf8");

    assert.equal(zipBuf.readUInt32LE(localOffset), 0x04034b50, "Local header signature mismatch");
    const localNameLen = zipBuf.readUInt16LE(localOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = zipBuf.subarray(dataStart, dataStart + compressedSize);
    const content = method === 0 ? rawSlice : zlib.inflateRawSync(rawSlice);

    entries.push({ name, method, extraLen: localExtraLen, localOffset, content });
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

const SAMPLE_BOOK = {
  id: "sample_regency",
  roman: "I",
  year: "1813",
  genreFooterLeft: "REGENCY SATIRE",
  settingFooterRight: "LONGBOURN",
  title: "Pride & Prejudice <Test>",
  subtitle: "Chapter I",
  author: "Jane Austen",
  palette: {
    paper: "#F6F2EA",
    card: "#EFE9DC",
    ink: "#1E1B18",
    muted: "#7A7267",
    accent: "#4A6B53",
    rule: "#D5CBB8",
  },
  visualStyle: "Pen and ink",
  mood: "Witty",
  musicPrompt: "Chamber strings",
  coverImagePrompt: "Two figures",
  titleCardEndSec: 2.6,
  totalDurationSeconds: 20,
  modelsUsed: {
    orchestrator: "test",
    cli: "test",
    writer: "test",
    illustrator: "test",
    narrator: "test",
    composer: "test",
  },
  characters: [
    { id: "n", name: "Narrator", role: "Narrator", description: "", voiceName: "Kore", voiceStyle: "" },
    { id: "m", name: "Mrs. Bennet", role: "Mother", description: "", voiceName: "Aoede", voiceStyle: "" },
  ],
  pages: [
    {
      pageNumber: 1,
      sceneIdx: 0,
      sceneLabel: "SCENE I",
      folioLabel: "FOLIO I.1",
      chapterTitle: "CHAPTER I",
      imageCaption: "Longbourn Morning Room",
      illustrationPrompt: "Morning room",
      narrativeText: "It is a truth universally acknowledged.",
      startSec: 2.6,
      endSec: 18.8,
      dialogueLines: [
        {
          speaker: "Narrator",
          speakerLabel: "NARRATOR",
          isDialogue: false,
          voiceName: "Kore",
          text: "It is a truth universally acknowledged, that a single man must be in want of a wife.",
          startSec: 5.4,
          endSec: 11.2,
          durationSeconds: 5.8,
        },
        {
          speaker: "Mrs. Bennet",
          speakerLabel: "MRS. BENNET",
          isDialogue: true,
          voiceName: "Aoede",
          text: "My dear Mr. Bennet, have you heard that Netherfield Park is let at last?",
          startSec: 11.6,
          endSec: 18.0,
          durationSeconds: 6.4,
        },
      ],
    },
  ],
};

test("ZIP builder produces valid archive with uncompressed first mimetype entry", () => {
  const buf = buildZipArchive([
    { path: "mimetype", data: "application/epub+zip", method: "store" },
    { path: "OEBPS/hello.txt", data: "Hello archival press!", method: "deflate" },
  ]);
  const entries = parseZipEntries(buf);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].name, "mimetype");
  assert.equal(entries[0].method, 0);
  assert.equal(entries[0].extraLen, 0);
  assert.equal(entries[0].localOffset, 0);
  assert.equal(entries[0].content.toString("utf8"), "application/epub+zip");
  assert.equal(entries[1].name, "OEBPS/hello.txt");
  assert.equal(entries[1].method, 8);
  assert.equal(entries[1].content.toString("utf8"), "Hello archival press!");
});

test("EPUB3 compiler generates spec-compliant EPUB3 with SMIL 3.0 media overlays and XML escaping", () => {
  const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const fakeAudio = Buffer.from("fake-aac-payload");

  const result = buildEpub3FromAssets(
    SAMPLE_BOOK,
    {
      coverImage: { buffer: fakePng, mimeType: "image/png", ext: "png" },
      pageImages: [{ buffer: fakePng, mimeType: "image/png", ext: "png" }],
      masterAudio: { buffer: fakeAudio, mimeType: "audio/mp4", ext: "m4a" },
    },
    { includeAudio: true, includeTitleLeaf: true }
  );

  assert.equal(result.filename, "pride-prejudice-test.epub");
  assert.equal(result.pageCount, 1);
  assert.equal(result.imageCount, 2);
  assert.equal(result.hasAudioOverlays, true);

  const entries = parseZipEntries(result.buffer);
  const byName = new Map(entries.map((e) => [e.name, e]));

  assert.equal(entries[0].name, "mimetype");
  assert.equal(entries[0].method, 0);
  assert.equal(entries[0].extraLen, 0);
  assert.equal(entries[0].content.toString("utf8"), "application/epub+zip");

  assert.ok(byName.has("META-INF/container.xml"));
  assert.ok(byName.has("OEBPS/package.opf"));
  assert.ok(byName.has("OEBPS/nav.xhtml"));
  assert.ok(byName.has("OEBPS/styles/folio.css"));
  assert.ok(byName.has("OEBPS/title.xhtml"));
  assert.ok(byName.has("OEBPS/folio-1.xhtml"));
  assert.ok(byName.has("OEBPS/smil/folio-1.smil"));
  assert.ok(byName.has("OEBPS/audio/master.m4a"));

  const opf = byName.get("OEBPS/package.opf").content.toString("utf8");
  assert.match(opf, /version="3\.0"/);
  assert.match(opf, /Pride &amp; Prejudice &lt;Test&gt;/);
  assert.match(opf, /media:active-class/);
  assert.match(opf, /media-overlay="smil-1"/);

  const smil = byName.get("OEBPS/smil/folio-1.smil").content.toString("utf8");
  assert.match(smil, /clipBegin="00:00:05\.400"/);
  assert.match(smil, /clipEnd="00:00:11\.200"/);
  assert.match(smil, /clipBegin="00:00:11\.600"/);
  assert.match(smil, /clipEnd="00:00:18\.000"/);
  assert.match(smil, /#turn-1-1/);
  assert.match(smil, /#turn-1-2/);
});

test("SSRF asset allowlist permits only official gstatic storybook assets", () => {
  assert.ok(
    validateRemoteAssetUrl(
      "https://www.gstatic.com/aistudio/starter-apps/audio-storybooks/master/01_pride_and_prejudice.mp4"
    )
  );
  assert.equal(validateRemoteAssetUrl("http://www.gstatic.com/aistudio/starter-apps/audio-storybooks/a.png"), null);
  assert.equal(validateRemoteAssetUrl("https://evil.example.com/aistudio/starter-apps/audio-storybooks/a.png"), null);
  assert.equal(validateRemoteAssetUrl("http://127.0.0.1:3000/api/health"), null);
  assert.equal(validateRemoteAssetUrl("http://169.254.169.254/latest/meta-data/"), null);
  assert.equal(
    validateRemoteAssetUrl("https://www.gstatic.com/aistudio/starter-apps/audio-storybooks/../secret.txt"),
    null
  );
  assert.equal(
    validateRemoteAssetUrl("https://www.gstatic.com/aistudio/starter-apps/audio-storybooks/a.png?redirect=1"),
    null
  );
});

test("parseDataUrl accepts valid images/audio and rejects SVG/HTML/invalid data", () => {
  const pngB64 = Buffer.from([137, 80, 78, 71]).toString("base64");
  const parsed = parseDataUrl(`data:image/png;base64,${pngB64}`, "image");
  assert.ok(parsed);
  assert.equal(parsed.mimeType, "image/png");
  assert.equal(parsed.ext, "png");
  assert.equal(parsed.buffer.length, 4);

  assert.equal(parseDataUrl(`data:image/svg+xml;base64,${pngB64}`, "image"), null);
  assert.equal(parseDataUrl(`data:text/html;base64,${pngB64}`, "image"), null);
  assert.equal(parseDataUrl(`data:image/png;base64,not!!valid`, "image"), null);
});

test("export utility formatting, escaping, wrapping, and cue timeline segments work accurately", () => {
  assert.equal(sanitizeFilename("Alice’s Adventures! (1865)"), "alice-s-adventures-1865");
  assert.equal(sanitizeHexColor("#4a6b53", "#000000"), "#4A6B53");
  assert.equal(sanitizeHexColor("red; background:url(x)", "#112233"), "#112233");
  assert.equal(escapeXml(`<script>"x"&'y'</script>`), "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;");
  assert.equal(formatSmilTime(113.25), "00:01:53.250");
  assert.equal(mixHexColors("#000000", "#FFFFFF", 0.5), "#808080");

  const wrapped = wrapTextLines("It is a truth universally acknowledged that a single man must be in want of a wife.", 28);
  assert.ok(wrapped.length >= 3);
  for (const line of wrapped) {
    assert.ok(line.length <= 28, `Wrapped line too long: "${line}"`);
  }

  const segments = buildMp4CueSegments(SAMPLE_BOOK, { includeTitleCard: true, highlightNarration: true });
  assert.equal(segments[0].kind, "title");
  assert.equal(segments[0].durationSec, 2.6);
  assert.ok(segments.some((s) => s.activeLineIdx === -1 && s.kind === "folio"));
  assert.ok(segments.some((s) => s.activeLineIdx === 0));
  assert.ok(segments.some((s) => s.activeLineIdx === 1));
  const totalDur = segments.reduce((acc, s) => acc + s.durationSec, 0);
  assert.ok(Math.abs(totalDur - 20) < 0.25, `Expected ~20s total, got ${totalDur}`);
});

test("sanitizeExportStorybook validates required fields and bounds payload safely", () => {
  assert.throws(() => sanitizeExportStorybook({}), /title/i);
  assert.throws(() => sanitizeExportStorybook({ title: "No Pages", pages: [] }), /at least one folio/i);
  const cleaned = sanitizeExportStorybook(SAMPLE_BOOK);
  assert.equal(cleaned.title, "Pride & Prejudice <Test>");
  assert.equal(cleaned.pages.length, 1);
});

test("EPUB3 compiler deduplicates identical scene images shared across folios", () => {
  const sharedPng = Buffer.alloc(256, 0x42);
  const twoPageBook = {
    ...SAMPLE_BOOK,
    pages: [
      { ...SAMPLE_BOOK.pages[0], pageNumber: 1, folioLabel: "FOLIO I.1" },
      { ...SAMPLE_BOOK.pages[0], pageNumber: 2, folioLabel: "FOLIO I.2" },
    ],
  };
  const res = buildEpub3FromAssets(
    twoPageBook,
    {
      pageImages: [
        { buffer: sharedPng, mimeType: "image/png", ext: "png" },
        { buffer: sharedPng, mimeType: "image/png", ext: "png" },
      ],
    },
    { includeAudio: false, includeTitleLeaf: false }
  );
  assert.equal(res.imageCount, 1);
  const entries = parseZipEntries(res.buffer);
  const imgEntries = entries.filter((e) => e.name.startsWith("OEBPS/images/"));
  assert.equal(imgEntries.length, 1);
});
