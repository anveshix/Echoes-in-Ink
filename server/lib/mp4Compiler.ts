import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { Storybook } from "../../src/types";
import {
  buildMp4CueSegments,
  ensureExportTimeline,
  mixHexColors,
  normalizePalette,
  pickPageImageUrl,
  resolveAssetBytes,
  sanitizeFilename,
  wrapTextLines,
  type Mp4CueSegment,
} from "./exportUtils";

const execFileAsync = promisify(execFile);

export type Mp4ResolutionPreset = "720p" | "1080p" | "square";

export interface Mp4ExportOptions {
  resolution?: Mp4ResolutionPreset;
  includeTitleCard?: boolean;
  includeAudio?: boolean;
  highlightNarration?: boolean;
  plateStyle?: "diorama" | "watercolour" | "auto";
}

export interface CompiledMp4Result {
  buffer: Buffer;
  filename: string;
  byteLength: number;
  width: number;
  height: number;
  durationSeconds: number;
  segmentCount: number;
  hasAudioTrack: boolean;
}

const FONT_REGULAR = "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf";
const FONT_ITALIC = "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf";
const FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf";
const FONT_FALLBACK = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf";

function pickFont(preferred: string): string {
  if (fs.existsSync(preferred)) return preferred;
  if (fs.existsSync(FONT_FALLBACK)) return FONT_FALLBACK;
  return FONT_REGULAR;
}

function escapeFilterValue(val: string): string {
  return val.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function hexToFfmpeg(hex: string, alpha?: number): string {
  const clean = hex.startsWith("#") ? `0x${hex.slice(1)}` : `0x${hex}`;
  if (typeof alpha === "number") {
    const a = Math.max(0, Math.min(1, alpha)).toFixed(2);
    return `${clean}@${a}`;
  }
  return clean;
}

function getDimensions(preset: Mp4ResolutionPreset): { width: number; height: number } {
  switch (preset) {
    case "1080p":
      return { width: 1920, height: 1080 };
    case "square":
      return { width: 1080, height: 1080 };
    case "720p":
    default:
      return { width: 1280, height: 720 };
  }
}

interface FilterWriter {
  ops: string[];
  textCounter: number;
  writeTextFile: (content: string) => string;
  drawBox: (x: number, y: number, w: number, h: number, color: string, fill?: boolean, thickness?: number) => void;
  drawText: (opts: {
    text: string;
    x: string | number;
    y: string | number;
    font: string;
    size: number;
    color: string;
  }) => void;
}

function createFilterWriter(tmpDir: string, prefix: string): FilterWriter {
  const ops: string[] = [];
  let textCounter = 0;

  const writeTextFile = (content: string): string => {
    const fileName = `${prefix}_t${String(textCounter++).padStart(3, "0")}.txt`;
    const fullPath = path.join(tmpDir, fileName);
    const sanitized = content.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
    fs.writeFileSync(fullPath, sanitized, "utf8");
    return fullPath;
  };

  const drawBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    fill = true,
    thickness = 1
  ) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.max(1, Math.round(w));
    const rh = Math.max(1, Math.round(h));
    const t = fill ? "fill" : String(Math.max(1, Math.round(thickness)));
    ops.push(`drawbox=x=${rx}:y=${ry}:w=${rw}:h=${rh}:color=${hexToFfmpeg(color)}:t=${t}`);
  };

  const drawText = (opts: {
    text: string;
    x: string | number;
    y: string | number;
    font: string;
    size: number;
    color: string;
  }) => {
    if (!opts.text || !opts.text.trim()) return;
    const textPath = writeTextFile(opts.text);
    const xExpr = typeof opts.x === "number" ? String(Math.round(opts.x)) : opts.x;
    const yExpr = typeof opts.y === "number" ? String(Math.round(opts.y)) : opts.y;
    const fontSize = Math.max(10, Math.round(opts.size));
    ops.push(
      `drawtext=fontfile='${escapeFilterValue(opts.font)}':textfile='${escapeFilterValue(
        textPath
      )}':expansion=none:x=${xExpr}:y=${yExpr}:fontsize=${fontSize}:fontcolor=${hexToFfmpeg(
        opts.color
      )}`
    );
  };

  return {
    ops,
    get textCounter() {
      return textCounter;
    },
    writeTextFile,
    drawBox,
    drawText,
  };
}

async function renderTitleCardPng(opts: {
  book: Storybook;
  width: number;
  height: number;
  coverImgPath?: string;
  outPath: string;
  tmpDir: string;
}): Promise<void> {
  const { book, width, height, coverImgPath, outPath, tmpDir } = opts;
  const pal = normalizePalette(book.palette);
  const fReg = pickFont(FONT_REGULAR);
  const fItal = pickFont(FONT_ITALIC);
  const fBold = pickFont(FONT_BOLD);
  const s = width / 1280;
  const isSquare = width === height;

  const fw = createFilterWriter(tmpDir, "title");
  const outerPad = Math.round(28 * s);
  const innerPad = Math.round(6 * s);

  // Outer & inner hairline frames
  fw.drawBox(outerPad, outerPad, width - outerPad * 2, height - outerPad * 2, pal.rule, false, 1);
  fw.drawBox(
    outerPad + innerPad,
    outerPad + innerPad,
    width - (outerPad + innerPad) * 2,
    height - (outerPad + innerPad) * 2,
    pal.rule,
    false,
    1
  );

  const kicker = `BOOK ${book.roman || "I"}  ·  ${(book.genreFooterLeft || "ILLUSTRATED EDITION").toUpperCase()}`;
  const titleY = isSquare ? Math.round(height * 0.14) : Math.round(height * 0.10);
  fw.drawText({
    text: kicker,
    x: "(w-text_w)/2",
    y: titleY,
    font: fReg,
    size: Math.round(13 * s),
    color: pal.accent,
  });

  const displayTitle = book.title.length > 34 ? `${book.title.slice(0, 32)}…` : book.title;
  fw.drawText({
    text: displayTitle,
    x: "(w-text_w)/2",
    y: titleY + Math.round(28 * s),
    font: fBold,
    size: Math.round((isSquare ? 42 : 48) * s),
    color: pal.ink,
  });

  const byline = `${book.author.toUpperCase()}  ·  ${book.year || "2026"}`;
  fw.drawText({
    text: byline,
    x: "(w-text_w)/2",
    y: titleY + Math.round(92 * s),
    font: fReg,
    size: Math.round(14 * s),
    color: pal.muted,
  });

  // Fine-press horizontal rule + center gem
  const ruleW = Math.round(width * 0.34);
  const ruleY = titleY + Math.round(122 * s);
  fw.drawBox((width - ruleW) / 2, ruleY, ruleW, 1, pal.rule, true);
  fw.drawBox(width / 2 - 3, ruleY - 3, 7, 7, pal.accent, true);

  const subtitle = `${book.subtitle || "Chapter I"}${
    book.settingFooterRight ? ` — ${book.settingFooterRight}` : ""
  }`;
  fw.drawText({
    text: subtitle,
    x: "(w-text_w)/2",
    y: ruleY + Math.round(16 * s),
    font: fItal,
    size: Math.round(20 * s),
    color: pal.ink,
  });

  // Matted 16:9 character reference plate
  const matW = Math.round(isSquare ? width * 0.72 : width * 0.44);
  const matPad = Math.round(10 * s);
  const imgW = matW - matPad * 2;
  const imgH = Math.round((imgW * 9) / 16);
  const matH = imgH + matPad * 2;
  const matX = Math.round((width - matW) / 2);
  const matY = ruleY + Math.round(58 * s);

  fw.drawBox(matX, matY, matW, matH, pal.card, true);
  fw.drawBox(matX, matY, matW, matH, pal.rule, false, 1);

  const castY = matY + matH + Math.round(28 * s);
  fw.drawText({
    text: "ILLUSTRATED EDITION  ·  MULTI-VOICE AUDIOBOOK",
    x: "(w-text_w)/2",
    y: castY,
    font: fReg,
    size: Math.round(11 * s),
    color: pal.muted,
  });

  const castLine = (book.characters || [])
    .slice(0, 4)
    .map((c) => `${c.name} (${c.voiceName})`)
    .join("  ·  ");
  if (castLine) {
    fw.drawText({
      text: castLine,
      x: "(w-text_w)/2",
      y: castY + Math.round(22 * s),
      font: fItal,
      size: Math.round(16 * s),
      color: pal.ink,
    });
  }

  let filterScript: string;
  const args: string[] = [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${hexToFfmpeg(pal.paper)}:s=${width}x${height}:d=1`,
  ];

  if (coverImgPath && fs.existsSync(coverImgPath)) {
    args.push("-i", coverImgPath);
    const drawOps = fw.ops.join(",");
    filterScript = [
      `[0:v]${drawOps}[base]`,
      `[1:v]scale=${imgW}:${imgH}:force_original_aspect_ratio=increase,crop=${imgW}:${imgH}[pic]`,
      `[base][pic]overlay=${matX + matPad}:${matY + matPad},drawbox=x=${matX + matPad}:y=${
        matY + matPad
      }:w=${imgW}:h=${imgH}:color=${hexToFfmpeg(pal.rule)}:t=1[out]`,
    ].join(";\n");
  } else {
    filterScript = `[0:v]${fw.ops.join(",")}[out]`;
  }

  const scriptPath = path.join(tmpDir, "title_filter.txt");
  fs.writeFileSync(scriptPath, filterScript, "utf8");

  args.push(
    "-filter_complex_script",
    scriptPath,
    "-map",
    "[out]",
    "-frames:v",
    "1",
    "-update",
    "1",
    outPath
  );

  await execFileAsync("ffmpeg", args, { timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
}

async function renderFolioFramePng(opts: {
  book: Storybook;
  segment: Mp4CueSegment;
  segIdx: number;
  width: number;
  height: number;
  pageImgPath?: string;
  outPath: string;
  tmpDir: string;
}): Promise<void> {
  const { book, segment, segIdx, width, height, pageImgPath, outPath, tmpDir } = opts;
  const pal = normalizePalette(book.palette);
  const fReg = pickFont(FONT_REGULAR);
  const fItal = pickFont(FONT_ITALIC);
  const fBold = pickFont(FONT_BOLD);
  const isSquare = width === height;
  const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

  const page = book.pages[segment.pageIdx] || book.pages[0];
  const lines = page.dialogueLines || [];
  const sceneIdx = typeof page.sceneIdx === "number" ? page.sceneIdx : segment.pageIdx;
  const sceneRoman = roman[sceneIdx] || String(segment.pageIdx + 1);
  const totalRoman = roman[Math.max(0, book.pages.length - 1)] || String(book.pages.length);

  const pastInk = mixHexColors(pal.ink, pal.paper, 0.50);
  const futureInk = mixHexColors(pal.ink, pal.paper, 0.38);
  const pastAccent = mixHexColors(pal.accent, pal.paper, 0.55);
  const futureAccent = mixHexColors(pal.accent, pal.paper, 0.42);

  const resolvedActiveLine =
    segment.activeLineIdx >= 0 && segment.activeLineIdx < lines.length
      ? lines[segment.activeLineIdx]
      : undefined;

  const speakerName = resolvedActiveLine
    ? (resolvedActiveLine.speakerLabel || resolvedActiveLine.speaker || "NARRATOR").toUpperCase()
    : "NARRATOR";
  const speakerRole = resolvedActiveLine
    ? resolvedActiveLine.voiceRoleLabel ||
      (resolvedActiveLine.isDialogue ? "Character Dialogue" : "Literary Narration")
    : "Literary Narration";
  const speakerColor = resolvedActiveLine?.isDialogue ? pal.accent : pal.muted;

  const fw = createFilterWriter(tmpDir, `s${segIdx}`);
  const s = width / 1280;

  let imgX = 0;
  let imgY = 0;
  let imgW = 0;
  let imgH = 0;

  if (!isSquare) {
    // Canonical 52.917% / 47.083% two-page open folio spread
    const padX = Math.round(34 * s);
    const topY = Math.round(34 * s);
    const botY = height - Math.round(34 * s);
    const innerW = width - padX * 2;
    const spineX = Math.round(width * 0.52917);

    // Outer top & bottom horizontal rules + center spine hairline
    fw.drawBox(padX, topY, innerW, 1, pal.rule, true);
    fw.drawBox(padX, botY, innerW, 1, pal.rule, true);
    fw.drawBox(spineX, topY, 1, botY - topY, pal.rule, true);

    // Left page geometry
    const leftX = padX;
    const leftRight = spineX - Math.round(30 * s);
    const leftW = leftRight - leftX;
    const hdrLineY = topY + Math.round(36 * s);
    const ftrLineY = botY - Math.round(36 * s);

    fw.drawBox(leftX, hdrLineY, leftW, 1, pal.rule, true);
    fw.drawBox(leftX, ftrLineY, leftW, 1, pal.rule, true);

    const bookHdrLeft = (
      book.bookHeaderLeft || `BOOK ${book.roman || "I"}  ·  ${book.author.toUpperCase()}`
    ).toUpperCase();
    fw.drawText({
      text: bookHdrLeft,
      x: leftX,
      y: topY + Math.round(13 * s),
      font: fReg,
      size: Math.round(11.5 * s),
      color: pal.muted,
    });
    const yrStr = book.year || "2026";
    fw.drawText({
      text: yrStr,
      x: `${leftRight}-text_w`,
      y: topY + Math.round(13 * s),
      font: fReg,
      size: Math.round(11.5 * s),
      color: pal.muted,
    });

    // Matted 16:9 plate card centered vertically on left page
    const matPad = Math.round(10 * s);
    const matW = leftW;
    imgW = matW - matPad * 2;
    imgH = Math.round((imgW * 9) / 16);
    const captionAreaH = Math.round(34 * s);
    const matH = imgH + matPad * 2 + captionAreaH;
    const matX = leftX;
    const matY = Math.round(hdrLineY + (ftrLineY - hdrLineY - matH) / 2);
    imgX = matX + matPad;
    imgY = matY + matPad;

    fw.drawBox(matX, matY, matW, matH, pal.card, true);
    fw.drawBox(matX, matY, matW, matH, pal.rule, false, 1);

    fw.drawText({
      text: `PLATE ${sceneRoman} OF ${totalRoman}`,
      x: imgX + Math.round(2 * s),
      y: imgY + imgH + Math.round(12 * s),
      font: fReg,
      size: Math.round(11 * s),
      color: pal.accent,
    });
    const capText = (page.imageCaption || book.title).slice(0, 44);
    fw.drawText({
      text: capText,
      x: `${imgX + imgW - Math.round(2 * s)}-text_w`,
      y: imgY + imgH + Math.round(9 * s),
      font: fItal,
      size: Math.round(15 * s),
      color: pal.ink,
    });

    fw.drawText({
      text: (book.genreFooterLeft || "ILLUSTRATED FOLIO").toUpperCase(),
      x: leftX,
      y: ftrLineY + Math.round(12 * s),
      font: fReg,
      size: Math.round(11 * s),
      color: pal.muted,
    });
    fw.drawText({
      text: (book.settingFooterRight || "").toUpperCase(),
      x: `${leftRight}-text_w`,
      y: ftrLineY + Math.round(12 * s),
      font: fReg,
      size: Math.round(11 * s),
      color: pal.muted,
    });

    // Right page geometry
    const rightX = spineX + Math.round(30 * s);
    const rightRight = width - padX;
    const rightW = rightRight - rightX;

    fw.drawBox(rightX, hdrLineY, rightW, 1, pal.rule, true);
    fw.drawBox(rightX, ftrLineY, rightW, 1, pal.rule, true);

    fw.drawText({
      text: book.title.toUpperCase().slice(0, 38),
      x: rightX,
      y: topY + Math.round(13 * s),
      font: fReg,
      size: Math.round(11.5 * s),
      color: pal.muted,
    });
    fw.drawText({
      text: (page.chapterTitle || "CHAPTER I").toUpperCase(),
      x: `${rightRight}-text_w`,
      y: topY + Math.round(13 * s),
      font: fReg,
      size: Math.round(11.5 * s),
      color: pal.muted,
    });

    // Active Speaker Subheader Band
    const speakerLineY = hdrLineY + Math.round(42 * s);
    fw.drawBox(rightX, speakerLineY, rightW, 1, pal.rule, true);
    fw.drawText({
      text: `${speakerName}  —  ${speakerRole}`,
      x: rightX,
      y: hdrLineY + Math.round(14 * s),
      font: fReg,
      size: Math.round(13 * s),
      color: speakerColor,
    });

    // Reading progress filament along right-page footer rule
    const progW = Math.max(4, Math.round(rightW * Math.max(0, Math.min(1, segment.progress))));
    fw.drawBox(rightX, ftrLineY - 1, progW, 2, pal.accent, true);

    fw.drawText({
      text: (page.sceneLabel || `SCENE ${sceneRoman}`).toUpperCase(),
      x: rightX,
      y: ftrLineY + Math.round(12 * s),
      font: fReg,
      size: Math.round(11 * s),
      color: pal.muted,
    });
    fw.drawText({
      text: (page.folioLabel || `FOLIO ${book.roman || "I"}.${segment.pageIdx + 1}`).toUpperCase(),
      x: `${rightRight}-text_w`,
      y: ftrLineY + Math.round(12 * s),
      font: fReg,
      size: Math.round(11 * s),
      color: pal.muted,
    });

    // 3-State Literary Body Text with automatic sizing so all turns fit cleanly inside the folio
    const bodyTop = speakerLineY + Math.round(28 * s);
    const bodyBottom = ftrLineY - Math.round(20 * s);
    const availH = bodyBottom - bodyTop;

    const totalChars = lines.reduce((sum, l) => sum + (l.text || "").length + 30, 0);
    const fontSize = totalChars > 720 ? 15 * s : totalChars > 520 ? 16.5 * s : totalChars > 360 ? 18 * s : 19.5 * s;
    const lineH = Math.round(fontSize * 1.44);
    const maxCharsPerLine = Math.max(36, Math.floor((rightW / (fontSize * 0.46))));
    const turnGap = Math.round(fontSize * 0.65);

    let yCursor = bodyTop;
    for (let lIdx = 0; lIdx < lines.length; lIdx++) {
      if (yCursor > bodyBottom - lineH) break;
      const line = lines[lIdx];
      const prevSpeaker = lIdx > 0 ? lines[lIdx - 1]?.speaker : null;
      const showRubric = Boolean(line.isDialogue) && line.speaker !== prevSpeaker;

      const state =
        segment.activeLineIdx === -1
          ? "future"
          : segment.activeLineIdx === 999
          ? "past"
          : lIdx === segment.activeLineIdx
          ? "active"
          : lIdx < segment.activeLineIdx
          ? "past"
          : "future";

      const textColor = state === "active" ? pal.ink : state === "past" ? pastInk : futureInk;
      const rubricColor = state === "active" ? pal.accent : state === "past" ? pastAccent : futureAccent;

      if (showRubric) {
        fw.drawText({
          text: (line.speakerLabel || line.speaker || "").toUpperCase(),
          x: rightX,
          y: yCursor,
          font: fBold,
          size: Math.round(10.5 * s),
          color: rubricColor,
        });
        yCursor += Math.round(18 * s);
      }

      const wrapped = wrapTextLines(line.text || "", maxCharsPerLine);
      for (const wLine of wrapped) {
        if (yCursor > bodyBottom - lineH * 0.7) break;
        fw.drawText({
          text: wLine,
          x: rightX,
          y: yCursor,
          font: fReg,
          size: Math.round(fontSize),
          color: textColor,
        });
        yCursor += lineH;
      }
      yCursor += turnGap;
      if (availH < 100) break;
    }
  } else {
    // Square 1080x1080 social format: Header -> Matted 16:9 Plate -> Highlighted Turn -> Footer
    const pad = 48;
    const innerW = width - pad * 2;
    fw.drawBox(pad, pad, innerW, 1, pal.rule, true);
    fw.drawBox(pad, pad + 44, innerW, 1, pal.rule, true);
    fw.drawBox(pad, height - pad - 44, innerW, 1, pal.rule, true);
    fw.drawBox(pad, height - pad, innerW, 1, pal.rule, true);

    fw.drawText({
      text: book.title.toUpperCase().slice(0, 38),
      x: pad,
      y: pad + 15,
      font: fReg,
      size: 14,
      color: pal.muted,
    });
    fw.drawText({
      text: (page.folioLabel || `FOLIO ${book.roman || "I"}.${segment.pageIdx + 1}`).toUpperCase(),
      x: `${width - pad}-text_w`,
      y: pad + 15,
      font: fReg,
      size: 14,
      color: pal.muted,
    });

    const matPad = 14;
    const matW = innerW;
    imgW = matW - matPad * 2;
    imgH = Math.round((imgW * 9) / 16);
    const matH = imgH + matPad * 2 + 40;
    const matX = pad;
    const matY = pad + 68;
    imgX = matX + matPad;
    imgY = matY + matPad;

    fw.drawBox(matX, matY, matW, matH, pal.card, true);
    fw.drawBox(matX, matY, matW, matH, pal.rule, false, 1);

    fw.drawText({
      text: `PLATE ${sceneRoman} OF ${totalRoman}`,
      x: imgX,
      y: imgY + imgH + 14,
      font: fReg,
      size: 13,
      color: pal.accent,
    });
    fw.drawText({
      text: (page.imageCaption || book.title).slice(0, 48),
      x: `${imgX + imgW}-text_w`,
      y: imgY + imgH + 11,
      font: fItal,
      size: 18,
      color: pal.ink,
    });

    const progW = Math.max(4, Math.round(innerW * Math.max(0, Math.min(1, segment.progress))));
    fw.drawBox(pad, height - pad - 45, progW, 2, pal.accent, true);

    const textTop = matY + matH + 34;
    const activeTurn = resolvedActiveLine || lines[0];
    if (activeTurn) {
      fw.drawText({
        text: `${speakerName}  —  ${speakerRole}`,
        x: pad,
        y: textTop,
        font: fBold,
        size: 14,
        color: speakerColor,
      });
      const wrapped = wrapTextLines(activeTurn.text || "", 58).slice(0, 5);
      let yCur = textTop + 34;
      for (const wLine of wrapped) {
        fw.drawText({
          text: wLine,
          x: pad,
          y: yCur,
          font: fReg,
          size: 27,
          color: pal.ink,
        });
        yCur += 40;
      }
    }

    fw.drawText({
      text: (book.author || "").toUpperCase(),
      x: pad,
      y: height - pad - 29,
      font: fReg,
      size: 13,
      color: pal.muted,
    });
    fw.drawText({
      text: (page.sceneLabel || `SCENE ${sceneRoman}`).toUpperCase(),
      x: `${width - pad}-text_w`,
      y: height - pad - 29,
      font: fReg,
      size: 13,
      color: pal.muted,
    });
  }

  let filterScript: string;
  const args: string[] = [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=${hexToFfmpeg(pal.paper)}:s=${width}x${height}:d=1`,
  ];

  if (pageImgPath && fs.existsSync(pageImgPath)) {
    args.push("-i", pageImgPath);
    filterScript = [
      `[0:v]${fw.ops.join(",")}[base]`,
      `[1:v]scale=${imgW}:${imgH}:force_original_aspect_ratio=increase,crop=${imgW}:${imgH}[pic]`,
      `[base][pic]overlay=${imgX}:${imgY},drawbox=x=${imgX}:y=${imgY}:w=${imgW}:h=${imgH}:color=${hexToFfmpeg(
        pal.rule
      )}:t=1[out]`,
    ].join(";\n");
  } else {
    filterScript = `[0:v]${fw.ops.join(",")}[out]`;
  }

  const scriptPath = path.join(tmpDir, `s${segIdx}_filter.txt`);
  fs.writeFileSync(scriptPath, filterScript, "utf8");

  args.push(
    "-filter_complex_script",
    scriptPath,
    "-map",
    "[out]",
    "-frames:v",
    "1",
    "-update",
    "1",
    outPath
  );

  await execFileAsync("ffmpeg", args, { timeout: 30_000, maxBuffer: 8 * 1024 * 1024 });
}

async function buildMergedAudioFromTurns(
  book: Storybook,
  tmpDir: string,
  totalDur: number
): Promise<string | null> {
  const inputs: Array<{ filePath: string; startMs: number }> = [];
  let idx = 0;

  for (const page of book.pages || []) {
    for (const line of page.dialogueLines || []) {
      if (!line.audioDataUrl) continue;
      const resolved = await resolveAssetBytes(line.audioDataUrl, "audio", 4 * 1024 * 1024);
      if (!resolved) continue;
      const filePath = path.join(tmpDir, `turn_audio_${idx++}.${resolved.ext}`);
      fs.writeFileSync(filePath, resolved.buffer);
      inputs.push({
        filePath,
        startMs: Math.max(0, Math.round((line.startSec ?? 0) * 1000)),
      });
    }
  }

  if (inputs.length === 0) return null;

  const outAudio = path.join(tmpDir, "merged_turns.m4a");
  const args: string[] = ["-y"];
  for (const inp of inputs) {
    args.push("-i", inp.filePath);
  }
  const delayParts = inputs.map(
    (inp, i) => `[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${inp.startMs}|${inp.startMs}[a${i}]`
  );
  const mixInputs = inputs.map((_, i) => `[a${i}]`).join("");
  const filter = `${delayParts.join(";")};${mixInputs}amix=inputs=${inputs.length}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${Math.max(
    1,
    totalDur
  ).toFixed(2)}[outa]`;

  args.push("-filter_complex", filter, "-map", "[outa]", "-c:a", "aac", "-b:a", "160k", "-t", totalDur.toFixed(2), outAudio);

  await execFileAsync("ffmpeg", args, { timeout: 60_000, maxBuffer: 8 * 1024 * 1024 });
  return outAudio;
}

/**
 * Compiles the active storybook into a genuine H.264 / AAC `.mp4` video with
 * fine-press open-book folio frames, embedded 16:9 illustrations, 3-state
 * synchronized paragraph highlighting, and fast-start web streaming metadata.
 */
export async function compileMp4Video(
  rawBook: Storybook,
  options: Mp4ExportOptions = {}
): Promise<CompiledMp4Result> {
  const book = ensureExportTimeline(rawBook);
  const resolution: Mp4ResolutionPreset = options.resolution || "720p";
  const includeTitleCard = options.includeTitleCard !== false;
  const includeAudio = options.includeAudio !== false;
  const highlightNarration = options.highlightNarration !== false;
  const plateStyle = options.plateStyle || "auto";
  const { width, height } = getDimensions(resolution);
  const slug = sanitizeFilename(book.title, "storybook");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "folio-export-"));

  try {
    // 1. Download/decode images & audio in parallel
    const coverUrl =
      book.charSheetImageUrl ||
      book.coverImageDataUrl ||
      book.coverImageUrl ||
      pickPageImageUrl(book, 0, plateStyle);

    const [coverAsset, masterAudioAsset, bgMusicAsset, ...pageAssets] = await Promise.all([
      includeTitleCard ? resolveAssetBytes(coverUrl, "image", 8 * 1024 * 1024) : Promise.resolve(null),
      includeAudio
        ? resolveAssetBytes(
            book.masterAudioUrl || book.fullAudiobookDataUrl || book.fullAudiobookUrl,
            "audio",
            16 * 1024 * 1024
          )
        : Promise.resolve(null),
      includeAudio
        ? resolveAssetBytes(book.backgroundMusicDataUrl || book.backgroundMusicUrl, "audio", 12 * 1024 * 1024)
        : Promise.resolve(null),
      ...book.pages.map((_, pIdx) =>
        resolveAssetBytes(pickPageImageUrl(book, pIdx, plateStyle), "image", 8 * 1024 * 1024)
      ),
    ]);

    const coverImgPath = coverAsset ? path.join(tmpDir, `cover.${coverAsset.ext}`) : undefined;
    if (coverAsset && coverImgPath) {
      fs.writeFileSync(coverImgPath, coverAsset.buffer);
    }

    const pageImgPaths: Array<string | undefined> = pageAssets.map((asset, idx) => {
      if (!asset) return undefined;
      const p = path.join(tmpDir, `page_${idx}.${asset.ext}`);
      fs.writeFileSync(p, asset.buffer);
      return p;
    });

    // 2. Compute cue segments matching the synchronized audiobook timeline
    const segments = buildMp4CueSegments(book, {
      includeTitleCard,
      highlightNarration,
    });
    const totalVideoDur = segments.reduce((sum, seg) => sum + seg.durationSec, 0);

    // 3. Render static PNG frame for each cue segment
    const frameEntries: Array<{ pngPath: string; durationSec: number }> = [];
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const pngPath = path.join(tmpDir, `frame_${String(i).padStart(3, "0")}.png`);
      if (seg.kind === "title") {
        await renderTitleCardPng({
          book,
          width,
          height,
          coverImgPath,
          outPath: pngPath,
          tmpDir,
        });
      } else {
        await renderFolioFramePng({
          book,
          segment: seg,
          segIdx: i,
          width,
          height,
          pageImgPath: pageImgPaths[seg.pageIdx],
          outPath: pngPath,
          tmpDir,
        });
      }
      frameEntries.push({ pngPath, durationSec: seg.durationSec });
    }

    // 4. Write ffmpeg concat demuxer script (repeating final frame per ffmpeg spec)
    const concatLines: string[] = [];
    for (const entry of frameEntries) {
      concatLines.push(`file '${escapeFilterValue(entry.pngPath)}'`);
      concatLines.push(`duration ${entry.durationSec.toFixed(3)}`);
    }
    const lastEntry = frameEntries[frameEntries.length - 1];
    concatLines.push(`file '${escapeFilterValue(lastEntry.pngPath)}'`);
    const concatPath = path.join(tmpDir, "frames.txt");
    fs.writeFileSync(concatPath, concatLines.join("\n") + "\n", "utf8");

    // 5. Resolve soundtrack file (master audio -> merged per-turn audio -> background score)
    let audioPath: string | null = null;
    if (includeAudio) {
      if (masterAudioAsset) {
        audioPath = path.join(tmpDir, `master.${masterAudioAsset.ext}`);
        fs.writeFileSync(audioPath, masterAudioAsset.buffer);
      } else {
        audioPath = await buildMergedAudioFromTurns(book, tmpDir, totalVideoDur);
        if (!audioPath && bgMusicAsset) {
          audioPath = path.join(tmpDir, `score.${bgMusicAsset.ext}`);
          fs.writeFileSync(audioPath, bgMusicAsset.buffer);
        }
      }
    }

    // 6. Mux final H.264 / AAC MP4 with faststart
    const outMp4Path = path.join(tmpDir, `${slug}.mp4`);
    const encodeArgs: string[] = [
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatPath,
    ];

    if (audioPath) {
      encodeArgs.push("-i", audioPath);
    }

    encodeArgs.push(
      "-vf",
      "fps=12,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-tune",
      "stillimage",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p"
    );

    if (audioPath) {
      encodeArgs.push("-c:a", "aac", "-b:a", "160k", "-ar", "44100", "-shortest");
    } else {
      encodeArgs.push("-an");
    }

    encodeArgs.push("-t", Math.max(1, totalVideoDur).toFixed(2), "-movflags", "+faststart", outMp4Path);

    await execFileAsync("ffmpeg", encodeArgs, { timeout: 120_000, maxBuffer: 12 * 1024 * 1024 });

    const buffer = fs.readFileSync(outMp4Path);
    if (buffer.length === 0) {
      throw new Error("Compiled MP4 video is empty.");
    }

    return {
      buffer,
      filename: `${slug}-${resolution}.mp4`,
      byteLength: buffer.length,
      width,
      height,
      durationSeconds: Number(totalVideoDur.toFixed(2)),
      segmentCount: segments.length,
      hasAudioTrack: Boolean(audioPath),
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors on temp dir
    }
  }
}
