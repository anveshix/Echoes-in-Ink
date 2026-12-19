import type { Storybook } from "../../src/types";
import {
  ensureExportTimeline,
  escapeXml,
  formatSmilTime,
  normalizePalette,
  pickPageImageUrl,
  resolveAssetBytes,
  sanitizeFilename,
} from "./exportUtils";
import { buildZipArchive, type ZipEntry } from "./zipBuilder";

export interface EpubExportOptions {
  includeAudio?: boolean;
  includeTitleLeaf?: boolean;
  plateStyle?: "diorama" | "watercolour" | "auto";
}

export interface EpubAssetBundle {
  coverImage?: { buffer: Buffer; mimeType: string; ext: string };
  pageImages: Array<{ buffer: Buffer; mimeType: string; ext: string } | undefined>;
  masterAudio?: { buffer: Buffer; mimeType: string; ext: string };
  pageAudios?: Array<{ buffer: Buffer; mimeType: string; ext: string } | undefined>;
  turnAudios?: Array<Array<{ buffer: Buffer; mimeType: string; ext: string } | undefined>>;
}

export interface CompiledEpubResult {
  buffer: Buffer;
  filename: string;
  byteLength: number;
  pageCount: number;
  imageCount: number;
  hasAudioOverlays: boolean;
  durationSeconds: number;
}

function buildFolioCss(book: Storybook): string {
  const pal = normalizePalette(book.palette);
  return `/* Fine-Press Archival Edition Stylesheet — EPUB 3.3 */
@namespace epub "http://www.idpf.org/2007/ops";

html, body {
  margin: 0;
  padding: 0;
  background-color: ${pal.paper};
  color: ${pal.ink};
  font-family: Georgia, "Liberation Serif", "EB Garamond", serif;
  line-height: 1.55;
}

body.folio-page {
  padding: 1.5em 1.8em 2em;
  max-width: 44em;
  margin: 0 auto;
}

.running-bar {
  display: flex;
  justify-content: space-between;
  border-top: 1px solid ${pal.rule};
  border-bottom: 1px solid ${pal.rule};
  padding: 0.45em 0;
  margin-bottom: 1.4em;
  font-family: Georgia, "Cinzel", serif;
  font-size: 0.72em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: ${pal.muted};
}

.title-leaf {
  text-align: center;
  padding: 2em 1.2em;
  border: 1px solid ${pal.rule};
  margin: 0.8em 0;
}

.kicker {
  font-family: Georgia, "Cinzel", serif;
  font-size: 0.75em;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: ${pal.accent};
  margin: 0 0 0.9em;
}

.book-title {
  font-size: 2.3em;
  font-weight: 500;
  line-height: 1.1;
  margin: 0 0 0.35em;
  color: ${pal.ink};
}

.book-author {
  font-size: 0.85em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${pal.muted};
  margin: 0 0 1em;
}

.diamond-rule {
  width: 45%;
  height: 1px;
  background-color: ${pal.rule};
  margin: 1.2em auto;
}

.book-subtitle {
  font-style: italic;
  font-size: 1.15em;
  color: ${pal.ink};
  margin: 0 0 1.4em;
}

.plate-mat {
  background-color: ${pal.card};
  border: 1px solid ${pal.rule};
  padding: 0.65em 0.65em 0.8em;
  margin: 0 0 1.5em;
  page-break-inside: avoid;
}

.plate-mat img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid ${pal.rule};
}

.plate-caption-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-top: 0.55em;
  gap: 1em;
}

.plate-number {
  font-size: 0.7em;
  letter-spacing: 0.13em;
  text-transform: uppercase;
  color: ${pal.accent};
  white-space: nowrap;
}

.plate-caption {
  font-style: italic;
  font-size: 0.95em;
  color: ${pal.ink};
  text-align: right;
}

.cast-list {
  font-style: italic;
  font-size: 0.92em;
  color: ${pal.muted};
  margin-top: 1.2em;
  padding-top: 0.8em;
  border-top: 1px solid ${pal.rule};
}

.turn-block {
  margin: 0 0 1em;
}

.turn-rubric {
  font-size: 0.72em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${pal.accent};
  margin: 0 0 0.2em;
}

.turn-text {
  margin: 0;
  font-size: 1.08em;
  color: ${pal.ink};
}

/* EPUB3 Read-Aloud Media Overlay Highlighting */
.-epub-media-overlay-active,
.epub-media-overlay-active {
  background-color: ${pal.card};
  color: ${pal.ink};
  outline: 1px solid ${pal.accent};
  padding: 0.12em 0.25em;
}

.folio-footer {
  display: flex;
  justify-content: space-between;
  border-top: 1px solid ${pal.rule};
  padding-top: 0.55em;
  margin-top: 1.8em;
  font-size: 0.7em;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: ${pal.muted};
}

nav#toc ol {
  list-style: none;
  padding: 0;
  margin: 1em 0;
}

nav#toc li {
  padding: 0.45em 0;
  border-bottom: 1px dotted ${pal.rule};
}

nav#toc a {
  color: ${pal.ink};
  text-decoration: none;
  font-size: 1.05em;
}
`;
}

function wrapXhtmlDoc(title: string, bodyClass: string, innerHtml: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="styles/folio.css" />
</head>
<body class="${escapeXml(bodyClass)}">
${innerHtml}
</body>
</html>
`;
}

/**
 * Pure, deterministic EPUB 3.3 builder (can be unit-tested without network I/O
 * by passing an `EpubAssetBundle`).
 */
export function buildEpub3FromAssets(
  rawBook: Storybook,
  assets: EpubAssetBundle,
  options: EpubExportOptions = {}
): CompiledEpubResult {
  const book = ensureExportTimeline(rawBook);
  const includeTitleLeaf = options.includeTitleLeaf !== false;
  const includeAudio = options.includeAudio !== false;
  const slug = sanitizeFilename(book.title, "storybook");
  const bookUid = `urn:uuid:folio-${slug}-${sanitizeFilename(book.id, "ed")}`;
  const modifiedIso = "2026-01-01T00:00:00Z";
  const romanNumerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  const entries: ZipEntry[] = [];

  // 1. REQUIRED: `mimetype` MUST be the first entry, uncompressed (STORE), no extra field
  entries.push({
    path: "mimetype",
    data: "application/epub+zip",
    method: "store",
  });

  // 2. META-INF/container.xml
  entries.push({
    path: "META-INF/container.xml",
    data: `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml" />
  </rootfiles>
</container>
`,
    method: "deflate",
  });

  // 3. Shared archival stylesheet
  entries.push({
    path: "OEBPS/styles/folio.css",
    data: buildFolioCss(book),
    method: "deflate",
  });

  const manifestItems: string[] = [
    `<item id="css" href="styles/folio.css" media-type="text/css" />`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />`,
  ];
  const spineItems: string[] = [];
  const tocItems: Array<{ href: string; label: string }> = [];
  const metaExtra: string[] = [];

  let imageCount = 0;

  // 4. Optional cover/title leaf image & XHTML
  let coverImgHref: string | undefined;
  if (assets.coverImage) {
    coverImgHref = `images/cover.${assets.coverImage.ext}`;
    imageCount++;
    entries.push({
      path: `OEBPS/${coverImgHref}`,
      data: assets.coverImage.buffer,
      method: "store",
    });
    manifestItems.push(
      `<item id="cover-image" href="${coverImgHref}" media-type="${assets.coverImage.mimeType}" properties="cover-image" />`
    );
  }

  if (includeTitleLeaf) {
    const castText = (book.characters || [])
      .map((c) => `${c.name} (${c.voiceName})`)
      .join(" · ");

    const coverBody = `
<section class="title-leaf" epub:type="titlepage">
  <p class="kicker">Book ${escapeXml(book.roman || "I")} · ${escapeXml(book.genreFooterLeft || "Illustrated Edition")}</p>
  <h1 class="book-title">${escapeXml(book.title)}</h1>
  <p class="book-author">${escapeXml(book.author)} · ${escapeXml(book.year || "2026")}</p>
  <div class="diamond-rule"></div>
  <p class="book-subtitle">${escapeXml(book.subtitle || "Chapter I")}${
      book.settingFooterRight ? ` — ${escapeXml(book.settingFooterRight)}` : ""
    }</p>
  ${
    coverImgHref
      ? `<figure class="plate-mat">
    <img src="${coverImgHref}" alt="${escapeXml(book.title)} character reference plate" />
  </figure>`
      : ""
  }
  ${castText ? `<p class="cast-list">${escapeXml(castText)}</p>` : ""}
</section>`;

    entries.push({
      path: "OEBPS/title.xhtml",
      data: wrapXhtmlDoc(`${book.title} — Title Leaf`, "folio-page", coverBody),
      method: "deflate",
    });
    manifestItems.push(`<item id="title-leaf" href="title.xhtml" media-type="application/xhtml+xml" />`);
    spineItems.push(`<itemref idref="title-leaf" />`);
    tocItems.push({ href: "title.xhtml", label: `${book.title} — Title Leaf` });
  }

  // 5. Embedded master audio (for synchronized SMIL 3.0 media overlays)
  let masterAudioHref: string | undefined;
  if (includeAudio && assets.masterAudio) {
    masterAudioHref = `audio/master.${assets.masterAudio.ext}`;
    entries.push({
      path: `OEBPS/${masterAudioHref}`,
      data: assets.masterAudio.buffer,
      method: "store",
    });
    manifestItems.push(
      `<item id="master-audio" href="${masterAudioHref}" media-type="${assets.masterAudio.mimeType}" />`
    );
  }

  let hasAudioOverlays = false;
  let totalSmilDuration = 0;

  // Deduplicate identical image bytes (e.g. same scene diorama reused across folios I.1–I.3)
  const imageHashToHref = new Map<string, string>();
  const getOrAddImage = (img: { buffer: Buffer; mimeType: string; ext: string }, preferredName: string, manifestId: string): string => {
    // Simple fast fingerprint using length + first/middle/last slices (deterministic & zero extra import)
    const len = img.buffer.length;
    const head = img.buffer.subarray(0, Math.min(64, len)).toString("hex");
    const midStart = Math.max(0, Math.floor(len / 2) - 32);
    const mid = img.buffer.subarray(midStart, Math.min(len, midStart + 64)).toString("hex");
    const tail = img.buffer.subarray(Math.max(0, len - 64), len).toString("hex");
    const fingerprint = `${img.mimeType}:${len}:${head}:${mid}:${tail}`;
    const existing = imageHashToHref.get(fingerprint);
    if (existing) return existing;

    const href = `images/${preferredName}.${img.ext}`;
    imageHashToHref.set(fingerprint, href);
    imageCount++;
    entries.push({
      path: `OEBPS/${href}`,
      data: img.buffer,
      method: "store",
    });
    manifestItems.push(
      `<item id="${manifestId}" href="${href}" media-type="${img.mimeType}" />`
    );
    return href;
  };

  // 6. Folio pages + images + SMIL 3.0 media overlays
  const totalRoman = romanNumerals[Math.max(0, book.pages.length - 1)] || String(book.pages.length);

  for (let pIdx = 0; pIdx < book.pages.length; pIdx++) {
    const page = book.pages[pIdx];
    const folioId = `folio-${pIdx + 1}`;
    const folioFile = `${folioId}.xhtml`;
    const sceneRoman = romanNumerals[typeof page.sceneIdx === "number" ? page.sceneIdx : pIdx] || String(pIdx + 1);

    let plateImgHref: string | undefined;
    const pImg = assets.pageImages[pIdx];
    if (pImg) {
      plateImgHref = getOrAddImage(pImg, `plate-${pIdx + 1}`, `img-${pIdx + 1}`);
    }

    // Per-page audio if no master audio exists
    let pageAudioHref: string | undefined = masterAudioHref;
    const pageAudioAsset = assets.pageAudios?.[pIdx];
    if (includeAudio && !masterAudioHref && pageAudioAsset) {
      pageAudioHref = `audio/folio-${pIdx + 1}.${pageAudioAsset.ext}`;
      entries.push({
        path: `OEBPS/${pageAudioHref}`,
        data: pageAudioAsset.buffer,
        method: "store",
      });
      manifestItems.push(
        `<item id="audio-${pIdx + 1}" href="${pageAudioHref}" media-type="${pageAudioAsset.mimeType}" />`
      );
    }

    // Embed individual turn audio clips if neither master nor page audio exists
    const turnClipsForPage = assets.turnAudios?.[pIdx] || [];
    const turnAudioHrefs: Array<string | undefined> = [];
    if (includeAudio && !pageAudioHref) {
      for (let lIdx = 0; lIdx < (page.dialogueLines || []).length; lIdx++) {
        const clip = turnClipsForPage[lIdx];
        if (clip) {
          const href = `audio/turn-${pIdx + 1}-${lIdx + 1}.${clip.ext}`;
          turnAudioHrefs.push(href);
          entries.push({
            path: `OEBPS/${href}`,
            data: clip.buffer,
            method: "store",
          });
          manifestItems.push(
            `<item id="audio-${pIdx + 1}-${lIdx + 1}" href="${href}" media-type="${clip.mimeType}" />`
          );
        } else {
          turnAudioHrefs.push(undefined);
        }
      }
    }

    const lines = page.dialogueLines || [];
    const turnsHtml = lines
      .map((line, lIdx) => {
        const prevSpeaker = lIdx > 0 ? lines[lIdx - 1]?.speaker : null;
        const showRubric = Boolean(line.isDialogue) && line.speaker !== prevSpeaker;
        const turnId = `turn-${pIdx + 1}-${lIdx + 1}`;
        return `  <div class="turn-block">
    ${showRubric ? `<p class="turn-rubric">${escapeXml(line.speakerLabel || line.speaker)}</p>` : ""}
    <p class="turn-text" id="${turnId}">${escapeXml(line.text)}</p>
  </div>`;
      })
      .join("\n");

    const folioHeaderLeft = book.bookHeaderLeft || `BOOK ${book.roman || "I"} · ${book.author}`;
    const folioLabel = page.folioLabel || `FOLIO ${book.roman || "I"}.${pIdx + 1}`;
    const plateLabel = `PLATE ${sceneRoman} OF ${totalRoman}`;

    const pageBody = `
<header class="running-bar">
  <span>${escapeXml(folioHeaderLeft)}</span>
  <span>${escapeXml(page.chapterTitle || "CHAPTER I")}</span>
</header>
${
  plateImgHref
    ? `<figure class="plate-mat">
  <img src="${plateImgHref}" alt="${escapeXml(page.imageCaption || book.title)}" />
  <figcaption class="plate-caption-row">
    <span class="plate-number">${escapeXml(plateLabel)}</span>
    <span class="plate-caption">${escapeXml(page.imageCaption || book.title)}</span>
  </figcaption>
</figure>`
    : ""
}
<section epub:type="chapter">
${turnsHtml}
</section>
<footer class="folio-footer">
  <span>${escapeXml(page.sceneLabel || `SCENE ${sceneRoman}`)}</span>
  <span>${escapeXml(folioLabel)}</span>
</footer>`;

    entries.push({
      path: `OEBPS/${folioFile}`,
      data: wrapXhtmlDoc(`${book.title} — ${folioLabel}`, "folio-page", pageBody),
      method: "deflate",
    });

    // Build SMIL 3.0 Media Overlay document for this folio
    const smilPars: string[] = [];
    let folioOverlayDur = 0;

    for (let lIdx = 0; lIdx < lines.length; lIdx++) {
      const line = lines[lIdx];
      const turnId = `turn-${pIdx + 1}-${lIdx + 1}`;
      const clipHref = pageAudioHref || turnAudioHrefs[lIdx];
      if (!includeAudio || !clipHref) continue;

      const isTurnClip = !pageAudioHref && Boolean(turnAudioHrefs[lIdx]);
      const startSec = isTurnClip ? 0 : Math.max(0, line.startSec ?? 0);
      const endSec = isTurnClip
        ? Math.max(0.5, line.durationSeconds ?? 3)
        : Math.max(startSec + 0.25, line.endSec ?? startSec + 3);
      folioOverlayDur += endSec - startSec;

      smilPars.push(`      <par id="par-${pIdx + 1}-${lIdx + 1}">
        <text src="../${folioFile}#${turnId}" />
        <audio src="../${clipHref}" clipBegin="${formatSmilTime(startSec)}" clipEnd="${formatSmilTime(endSec)}" />
      </par>`);
    }

    if (smilPars.length > 0) {
      hasAudioOverlays = true;
      totalSmilDuration += folioOverlayDur;
      const smilId = `smil-${pIdx + 1}`;
      const smilHref = `smil/${folioId}.smil`;
      const smilXml = `<?xml version="1.0" encoding="utf-8"?>
<smil xmlns="http://www.w3.org/ns/SMIL" xmlns:epub="http://www.idpf.org/2007/ops" version="3.0">
  <body>
    <seq id="seq-${pIdx + 1}" epub:textref="../${folioFile}">
${smilPars.join("\n")}
    </seq>
  </body>
</smil>
`;
      entries.push({
        path: `OEBPS/${smilHref}`,
        data: smilXml,
        method: "deflate",
      });
      manifestItems.push(
        `<item id="${folioId}" href="${folioFile}" media-type="application/xhtml+xml" media-overlay="${smilId}" />`
      );
      manifestItems.push(
        `<item id="${smilId}" href="${smilHref}" media-type="application/smil+xml" />`
      );
      metaExtra.push(
        `<meta property="media:duration" refines="#${smilId}">${formatSmilTime(folioOverlayDur)}</meta>`
      );
    } else {
      manifestItems.push(
        `<item id="${folioId}" href="${folioFile}" media-type="application/xhtml+xml" />`
      );
    }

    spineItems.push(`<itemref idref="${folioId}" />`);
    tocItems.push({
      href: folioFile,
      label: `${folioLabel} — ${page.imageCaption || page.chapterTitle || book.title}`,
    });
  }

  if (hasAudioOverlays) {
    metaExtra.push(`<meta property="media:duration">${formatSmilTime(totalSmilDuration)}</meta>`);
    metaExtra.push(`<meta property="media:active-class">-epub-media-overlay-active</meta>`);
  }

  // 7. EPUB 3.3 Navigation Document (nav.xhtml)
  const navBody = `
<nav epub:type="toc" id="toc">
  <p class="kicker">Table of Contents</p>
  <h1 class="book-title" style="font-size:1.7em;">${escapeXml(book.title)}</h1>
  <ol>
${tocItems.map((item) => `    <li><a href="${escapeXml(item.href)}">${escapeXml(item.label)}</a></li>`).join("\n")}
  </ol>
</nav>
<nav epub:type="landmarks" id="landmarks" hidden="hidden">
  <ol>
    <li><a epub:type="toc" href="nav.xhtml">Table of Contents</a></li>
    ${includeTitleLeaf ? `<li><a epub:type="titlepage" href="title.xhtml">Title Leaf</a></li>` : ""}
    <li><a epub:type="bodymatter" href="folio-1.xhtml">Start Reading</a></li>
  </ol>
</nav>`;
  entries.push({
    path: "OEBPS/nav.xhtml",
    data: wrapXhtmlDoc(`${book.title} — Contents`, "folio-page", navBody),
    method: "deflate",
  });

  // 8. Package Document (OEBPS/package.opf)
  const packageOpf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">${escapeXml(bookUid)}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator>${escapeXml(book.author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:date>${escapeXml(book.year || "2026")}</dc:date>
    <dc:publisher>The Folio &amp; Voice Press</dc:publisher>
    <dc:description>${escapeXml(`${book.title} — ${book.subtitle || "Illustrated Audiobook Edition"}`)}</dc:description>
    <meta property="dcterms:modified">${modifiedIso}</meta>
    ${metaExtra.join("\n    ")}
  </metadata>
  <manifest>
    ${manifestItems.join("\n    ")}
  </manifest>
  <spine>
    ${spineItems.join("\n    ")}
  </spine>
</package>
`;
  entries.push({
    path: "OEBPS/package.opf",
    data: packageOpf,
    method: "deflate",
  });

  const buffer = buildZipArchive(entries);
  return {
    buffer,
    filename: `${slug}.epub`,
    byteLength: buffer.length,
    pageCount: book.pages.length,
    imageCount,
    hasAudioOverlays,
    durationSeconds: Number((book.totalDurationSeconds || totalSmilDuration || 0).toFixed(2)),
  };
}

/**
 * Fetches allowlisted/inline assets and compiles a complete downloadable EPUB 3.3 archive.
 */
export async function compileEpub3(
  rawBook: Storybook,
  options: EpubExportOptions = {}
): Promise<CompiledEpubResult> {
  const book = ensureExportTimeline(rawBook);
  const includeAudio = options.includeAudio !== false;
  const plateStyle = options.plateStyle || "auto";

  const coverUrl =
    book.charSheetImageUrl ||
    book.coverImageDataUrl ||
    book.coverImageUrl ||
    pickPageImageUrl(book, 0, plateStyle);

  const [coverImage, masterAudio, ...pageImages] = await Promise.all([
    resolveAssetBytes(coverUrl, "image", 8 * 1024 * 1024),
    includeAudio
      ? resolveAssetBytes(
          book.masterAudioUrl || book.fullAudiobookDataUrl || book.fullAudiobookUrl,
          "audio",
          16 * 1024 * 1024
        )
      : Promise.resolve(null),
    ...book.pages.map((_, pIdx) =>
      resolveAssetBytes(pickPageImageUrl(book, pIdx, plateStyle), "image", 8 * 1024 * 1024)
    ),
  ]);

  let pageAudios: Array<{ buffer: Buffer; mimeType: string; ext: string } | undefined> | undefined;
  let turnAudios: Array<Array<{ buffer: Buffer; mimeType: string; ext: string } | undefined>> | undefined;

  if (includeAudio && !masterAudio) {
    pageAudios = (
      await Promise.all(
        book.pages.map((p) => resolveAssetBytes(p.audioDataUrl || p.audioUrl, "audio", 8 * 1024 * 1024))
      )
    ).map((x) => x ?? undefined);

    const anyPageAudio = pageAudios.some(Boolean);
    if (!anyPageAudio) {
      turnAudios = await Promise.all(
        book.pages.map(async (p) => {
          const resolved = await Promise.all(
            (p.dialogueLines || []).map((l) => resolveAssetBytes(l.audioDataUrl, "audio", 4 * 1024 * 1024))
          );
          return resolved.map((x) => x ?? undefined);
        })
      );
    }
  }

  return buildEpub3FromAssets(
    book,
    {
      coverImage: coverImage ?? undefined,
      pageImages: pageImages.map((x) => x ?? undefined),
      masterAudio: masterAudio ?? undefined,
      pageAudios,
      turnAudios,
    },
    options
  );
}
