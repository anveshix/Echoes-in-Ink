import type { DialogueLine, Storybook, StorybookPage, StorybookPalette } from "../../src/types";

// Public-domain plates come from Wikimedia Commons (Google's demo server is no longer used).
export const ALLOWED_ASSET_HOST = "upload.wikimedia.org";
export const ALLOWED_ASSET_PATH_PREFIX = "/wikipedia/commons/";

export const ALLOWED_IMAGE_MIME_MAP: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

export const ALLOWED_AUDIO_MIME_MAP: Record<string, string> = {
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "video/mp4": "m4a",
};

export const DEFAULT_PALETTE: StorybookPalette = {
  paper: "#F6F2EA",
  card: "#EFE9DC",
  ink: "#1E1B18",
  muted: "#7A7267",
  accent: "#4A6B53",
  rule: "#D5CBB8",
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  }
  return fallback;
}

export function normalizePalette(palette?: Partial<StorybookPalette>): StorybookPalette {
  return {
    paper: sanitizeHexColor(palette?.paper, DEFAULT_PALETTE.paper),
    card: sanitizeHexColor(palette?.card, DEFAULT_PALETTE.card),
    ink: sanitizeHexColor(palette?.ink, DEFAULT_PALETTE.ink),
    muted: sanitizeHexColor(palette?.muted, DEFAULT_PALETTE.muted),
    accent: sanitizeHexColor(palette?.accent, DEFAULT_PALETTE.accent),
    rule: sanitizeHexColor(palette?.rule, DEFAULT_PALETTE.rule),
  };
}

export function mixHexColors(hexA: string, hexB: string, weightA: number): string {
  const a = sanitizeHexColor(hexA, DEFAULT_PALETTE.ink);
  const b = sanitizeHexColor(hexB, DEFAULT_PALETTE.paper);
  const w = Math.max(0, Math.min(1, weightA));
  const parse = (h: string) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const toHex = (n: number) =>
    Math.round(Math.max(0, Math.min(255, n)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${toHex(r1 * w + r2 * (1 - w))}${toHex(g1 * w + g2 * (1 - w))}${toHex(b1 * w + b2 * (1 - w))}`;
}

export function escapeXml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeFilename(raw: unknown, fallback = "storybook"): string {
  const cleaned = String(raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

export function formatSmilTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pad3 = (n: number) => String(n).padStart(3, "0");
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}.${pad3(ms)}`;
}

export function formatDurationLabel(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function validateRemoteAssetUrl(rawUrl: unknown): URL | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.hostname.toLowerCase() !== ALLOWED_ASSET_HOST) return null;
    if (!parsed.pathname.startsWith(ALLOWED_ASSET_PATH_PREFIX)) return null;
    if (parsed.pathname.includes("..") || parsed.search || parsed.hash) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseDataUrl(
  rawUrl: unknown,
  kind: "image" | "audio",
  maxBytes = 12 * 1024 * 1024
): { buffer: Buffer; mimeType: string; ext: string } | null {
  if (typeof rawUrl !== "string" || !rawUrl.startsWith("data:")) return null;
  const commaIdx = rawUrl.indexOf(",");
  if (commaIdx < 0) return null;
  const header = rawUrl.slice(5, commaIdx);
  if (!/;base64$/i.test(header)) return null;
  const rawMime = header.split(";")[0].trim().toLowerCase();
  const map = kind === "image" ? ALLOWED_IMAGE_MIME_MAP : ALLOWED_AUDIO_MIME_MAP;
  const ext = map[rawMime];
  if (!ext) return null;
  const base64Payload = rawUrl.slice(commaIdx + 1).replace(/\s+/g, "");
  if (!base64Payload || !/^[A-Za-z0-9+/=]+$/.test(base64Payload)) return null;
  const estimatedBytes = Math.floor((base64Payload.length * 3) / 4);
  if (estimatedBytes > maxBytes) return null;
  const buffer = Buffer.from(base64Payload, "base64");
  if (buffer.length === 0 || buffer.length > maxBytes) return null;
  const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime === "video/mp4" ? "audio/mp4" : rawMime;
  return { buffer, mimeType: normalizedMime, ext };
}

export function inferExtFromUrl(urlPath: string, mimeType: string, kind: "image" | "audio"): string {
  const cleanMime = mimeType.split(";")[0].trim().toLowerCase();
  const map = kind === "image" ? ALLOWED_IMAGE_MIME_MAP : ALLOWED_AUDIO_MIME_MAP;
  if (map[cleanMime]) return map[cleanMime];
  const lower = urlPath.toLowerCase();
  if (kind === "image") {
    if (lower.endsWith(".png")) return "png";
    if (lower.endsWith(".webp")) return "webp";
    return "jpg";
  }
  if (lower.endsWith(".mp3")) return "mp3";
  if (lower.endsWith(".wav")) return "wav";
  if (lower.endsWith(".aac")) return "aac";
  return "m4a";
}

export function mimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "aac":
      return "audio/aac";
    case "m4a":
    case "mp4":
    default:
      return "audio/mp4";
  }
}

export function wrapTextLines(text: string, maxChars: number): string[] {
  const safeMax = Math.max(12, Math.floor(maxChars));
  const clean = String(text ?? "").replace(/\r/g, "").trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n+/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= safeMax) {
        current += ` ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function sanitizeExportStorybook(raw: unknown): Storybook {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid storybook payload.");
  }
  const src = raw as Record<string, any>;
  const title = String(src.title ?? "").trim().slice(0, 160);
  if (!title) {
    throw new Error("Storybook title is required.");
  }
  const rawPages = Array.isArray(src.pages) ? src.pages.slice(0, 12) : [];
  if (rawPages.length === 0) {
    throw new Error("Storybook must contain at least one folio page.");
  }

  const pages: StorybookPage[] = rawPages.map((p: any, pIdx: number) => {
    const rawLines = Array.isArray(p?.dialogueLines) ? p.dialogueLines.slice(0, 40) : [];
    const dialogueLines: DialogueLine[] = rawLines.map((l: any) => ({
      speaker: String(l?.speaker ?? "Narrator").trim().slice(0, 80) || "Narrator",
      speakerLabel: String(l?.speakerLabel ?? l?.speaker ?? "NARRATOR").trim().slice(0, 80) || "NARRATOR",
      voiceRoleLabel: l?.voiceRoleLabel ? String(l.voiceRoleLabel).trim().slice(0, 80) : undefined,
      isDialogue: Boolean(l?.isDialogue),
      voiceName: String(l?.voiceName ?? "Kore").trim().slice(0, 40) || "Kore",
      text: String(l?.text ?? "").trim().slice(0, 2000),
      plateIndex: typeof l?.plateIndex === "number" ? Math.max(0, Math.min(10, Math.floor(l.plateIndex))) : undefined,
      startSec: typeof l?.startSec === "number" && Number.isFinite(l.startSec) ? Math.max(0, l.startSec) : undefined,
      endSec: typeof l?.endSec === "number" && Number.isFinite(l.endSec) ? Math.max(0, l.endSec) : undefined,
      durationSeconds:
        typeof l?.durationSeconds === "number" && Number.isFinite(l.durationSeconds)
          ? Math.max(0.4, Math.min(600, l.durationSeconds))
          : undefined,
      audioDataUrl: typeof l?.audioDataUrl === "string" ? l.audioDataUrl : undefined,
    }));

    const plates = Array.isArray(p?.plates)
      ? p.plates.slice(0, 6).map((pl: any, i: number) => ({
          plateNumberRoman: String(pl?.plateNumberRoman ?? ["I", "II", "III", "IV", "V", "VI"][i] ?? "I").slice(0, 8),
          plateLabel: pl?.plateLabel ? String(pl.plateLabel).trim().slice(0, 48) : undefined,
          title: String(pl?.title ?? p?.imageCaption ?? title).trim().slice(0, 140),
          illustrationPrompt: String(pl?.illustrationPrompt ?? "").slice(0, 1200),
          imageUrl: typeof pl?.imageUrl === "string" ? pl.imageUrl : undefined,
          imageDataUrl: typeof pl?.imageDataUrl === "string" ? pl.imageDataUrl : undefined,
          dioramaUrl: typeof pl?.dioramaUrl === "string" ? pl.dioramaUrl : undefined,
        }))
      : undefined;

    return {
      pageNumber: typeof p?.pageNumber === "number" ? p.pageNumber : pIdx + 1,
      sceneIdx: typeof p?.sceneIdx === "number" ? p.sceneIdx : pIdx,
      sceneLabel: p?.sceneLabel ? String(p.sceneLabel).trim().slice(0, 40) : undefined,
      folioLabel: p?.folioLabel ? String(p.folioLabel).trim().slice(0, 40) : undefined,
      chapterTitle: String(p?.chapterTitle ?? "CHAPTER I").trim().slice(0, 80),
      narrativeText: String(p?.narrativeText ?? "").trim().slice(0, 6000),
      dialogueLines,
      plates,
      illustrationPrompt: String(p?.illustrationPrompt ?? "").slice(0, 1200),
      imageCaption: String(p?.imageCaption ?? title).trim().slice(0, 140),
      imageUrl: typeof p?.imageUrl === "string" ? p.imageUrl : undefined,
      imageDataUrl: typeof p?.imageDataUrl === "string" ? p.imageDataUrl : undefined,
      dioramaUrl: typeof p?.dioramaUrl === "string" ? p.dioramaUrl : undefined,
      audioUrl: typeof p?.audioUrl === "string" ? p.audioUrl : undefined,
      audioDataUrl: typeof p?.audioDataUrl === "string" ? p.audioDataUrl : undefined,
      startSec: typeof p?.startSec === "number" && Number.isFinite(p.startSec) ? Math.max(0, p.startSec) : undefined,
      endSec: typeof p?.endSec === "number" && Number.isFinite(p.endSec) ? Math.max(0, p.endSec) : undefined,
      durationSeconds:
        typeof p?.durationSeconds === "number" && Number.isFinite(p.durationSeconds)
          ? Math.max(0.5, Math.min(1800, p.durationSeconds))
          : undefined,
    };
  });

  const characters = Array.isArray(src.characters)
    ? src.characters.slice(0, 16).map((c: any, idx: number) => ({
        id: String(c?.id ?? `char_${idx}`).slice(0, 64),
        name: String(c?.name ?? "Narrator").trim().slice(0, 80),
        role: String(c?.role ?? "Voice").trim().slice(0, 100),
        description: String(c?.description ?? "").trim().slice(0, 400),
        voiceName: String(c?.voiceName ?? "Kore").trim().slice(0, 40),
        voiceStyle: String(c?.voiceStyle ?? "").trim().slice(0, 200),
      }))
    : [];

  return {
    id: sanitizeFilename(src.id ?? title, "storybook"),
    roman: src.roman ? String(src.roman).trim().slice(0, 8) : "I",
    bookHeaderLeft: src.bookHeaderLeft ? String(src.bookHeaderLeft).trim().slice(0, 120) : undefined,
    year: src.year ? String(src.year).trim().slice(0, 16) : "2026",
    genreFooterLeft: src.genreFooterLeft ? String(src.genreFooterLeft).trim().slice(0, 80) : undefined,
    settingFooterRight: src.settingFooterRight ? String(src.settingFooterRight).trim().slice(0, 80) : undefined,
    title,
    subtitle: String(src.subtitle ?? "Chapter I").trim().slice(0, 120),
    author: String(src.author ?? "Folio & Voice Press").trim().slice(0, 120),
    palette: normalizePalette(src.palette),
    visualStyle: String(src.visualStyle ?? "").slice(0, 400),
    mood: String(src.mood ?? "").slice(0, 200),
    musicPrompt: String(src.musicPrompt ?? "").slice(0, 400),
    charSheetPrompt: typeof src.charSheetPrompt === "string" ? src.charSheetPrompt.slice(0, 1200) : undefined,
    charSheetImageUrl: typeof src.charSheetImageUrl === "string" ? src.charSheetImageUrl : undefined,
    coverImagePrompt: String(src.coverImagePrompt ?? "").slice(0, 1200),
    coverImageUrl: typeof src.coverImageUrl === "string" ? src.coverImageUrl : undefined,
    coverImageDataUrl: typeof src.coverImageDataUrl === "string" ? src.coverImageDataUrl : undefined,
    backgroundMusicUrl: typeof src.backgroundMusicUrl === "string" ? src.backgroundMusicUrl : undefined,
    backgroundMusicDataUrl: typeof src.backgroundMusicDataUrl === "string" ? src.backgroundMusicDataUrl : undefined,
    masterAudioUrl: typeof src.masterAudioUrl === "string" ? src.masterAudioUrl : undefined,
    fullAudiobookUrl: typeof src.fullAudiobookUrl === "string" ? src.fullAudiobookUrl : undefined,
    fullAudiobookDataUrl: typeof src.fullAudiobookDataUrl === "string" ? src.fullAudiobookDataUrl : undefined,
    titleCardEndSec:
      typeof src.titleCardEndSec === "number" && Number.isFinite(src.titleCardEndSec)
        ? Math.max(0.5, Math.min(12, src.titleCardEndSec))
        : 2.6,
    totalDurationSeconds:
      typeof src.totalDurationSeconds === "number" && Number.isFinite(src.totalDurationSeconds)
        ? Math.max(1, Math.min(1800, src.totalDurationSeconds))
        : undefined,
    modelsUsed: {
      orchestrator: String(src.modelsUsed?.orchestrator ?? "").slice(0, 120),
      cli: String(src.modelsUsed?.cli ?? "").slice(0, 120),
      writer: String(src.modelsUsed?.writer ?? "").slice(0, 120),
      illustrator: String(src.modelsUsed?.illustrator ?? "").slice(0, 120),
      narrator: String(src.modelsUsed?.narrator ?? "").slice(0, 120),
      composer: String(src.modelsUsed?.composer ?? "").slice(0, 120),
    },
    characters,
    pages,
  };
}

export function ensureExportTimeline(book: Storybook): Storybook {
  const firstTurn = book.pages?.[0]?.dialogueLines?.[0];
  if (typeof firstTurn?.startSec === "number" && typeof firstTurn?.endSec === "number") {
    const lastPage = book.pages[book.pages.length - 1];
    const lastLine = lastPage?.dialogueLines?.[lastPage.dialogueLines.length - 1];
    const fallbackTotal = (lastLine?.endSec ?? lastPage?.endSec ?? 30) + 1.2;
    return {
      ...book,
      titleCardEndSec: book.titleCardEndSec ?? 2.6,
      totalDurationSeconds: Math.max(book.totalDurationSeconds || 0, fallbackTotal),
    };
  }

  const titleEnd = book.titleCardEndSec ?? 2.6;
  let cursor = titleEnd + 2.2;

  const pages = (book.pages || []).map((page, pIdx) => {
    const folioStart = pIdx === 0 ? titleEnd : cursor;
    if (pIdx > 0) cursor += 0.75;
    const lines = (page.dialogueLines || []).map((line) => {
      const dur = Math.max(1.6, Number(line.durationSeconds || Math.max(2.4, (line.text || "").length / 15)));
      const startSec = Number(cursor.toFixed(3));
      const endSec = Number((cursor + dur).toFixed(3));
      cursor = endSec + (line.isDialogue ? 0.36 : 0.48);
      return {
        ...line,
        durationSeconds: dur,
        startSec,
        endSec,
      };
    });
    const folioEnd = Number((cursor + 0.45).toFixed(3));
    cursor = folioEnd;
    return {
      ...page,
      sceneIdx: typeof page.sceneIdx === "number" ? page.sceneIdx : pIdx,
      startSec: Number(folioStart.toFixed(3)),
      endSec: folioEnd,
      dialogueLines: lines,
    };
  });

  return {
    ...book,
    titleCardEndSec: titleEnd,
    totalDurationSeconds: Number(Math.max(book.totalDurationSeconds || 0, cursor + 1.2).toFixed(2)),
    pages,
  };
}

export interface Mp4CueSegment {
  kind: "title" | "folio";
  durationSec: number;
  startSec: number;
  endSec: number;
  pageIdx: number;
  /** -1 = pre-speech (all future), 0..N-1 = active turn, 999 = post-speech (all past) */
  activeLineIdx: number;
  progress: number;
}

export function buildMp4CueSegments(
  rawBook: Storybook,
  options: { includeTitleCard?: boolean; highlightNarration?: boolean } = {}
): Mp4CueSegment[] {
  const book = ensureExportTimeline(rawBook);
  const includeTitleCard = options.includeTitleCard !== false;
  const highlightNarration = options.highlightNarration !== false;
  const titleEnd = book.titleCardEndSec ?? 2.6;
  const totalDur = book.totalDurationSeconds ?? 30;
  const segments: Mp4CueSegment[] = [];

  if (includeTitleCard && titleEnd > 0.2) {
    segments.push({
      kind: "title",
      durationSec: Number(titleEnd.toFixed(3)),
      startSec: 0,
      endSec: Number(titleEnd.toFixed(3)),
      pageIdx: 0,
      activeLineIdx: -1,
      progress: 0,
    });
  }

  let cursor = includeTitleCard ? titleEnd : 0;
  const denom = Math.max(1, totalDur - (includeTitleCard ? titleEnd : 0));

  for (let pIdx = 0; pIdx < book.pages.length; pIdx++) {
    const page = book.pages[pIdx];
    const lines = page.dialogueLines || [];
    const folioStart = pIdx === 0 ? cursor : Math.max(cursor, page.startSec ?? cursor);
    const nextPageStart = pIdx < book.pages.length - 1 ? book.pages[pIdx + 1]?.startSec : undefined;
    const folioEnd = Math.max(
      folioStart + 0.5,
      typeof nextPageStart === "number" ? nextPageStart : Math.max(page.endSec ?? totalDur, totalDur)
    );

    if (!highlightNarration || lines.length === 0) {
      const dur = Number((folioEnd - cursor).toFixed(3));
      if (dur >= 0.2) {
        segments.push({
          kind: "folio",
          durationSec: dur,
          startSec: cursor,
          endSec: folioEnd,
          pageIdx: pIdx,
          activeLineIdx: 0,
          progress: Math.max(0, Math.min(1, ((cursor + dur * 0.5) - titleEnd) / denom)),
        });
        cursor = folioEnd;
      }
      continue;
    }

    const firstLineStart = lines[0]?.startSec ?? folioStart;
    if (firstLineStart > cursor + 0.15) {
      const dur = Number((firstLineStart - cursor).toFixed(3));
      segments.push({
        kind: "folio",
        durationSec: dur,
        startSec: cursor,
        endSec: firstLineStart,
        pageIdx: pIdx,
        activeLineIdx: -1,
        progress: Math.max(0, Math.min(1, (cursor - titleEnd) / denom)),
      });
      cursor = firstLineStart;
    }

    for (let lIdx = 0; lIdx < lines.length; lIdx++) {
      const line = lines[lIdx];
      const nextStart = lIdx < lines.length - 1 ? lines[lIdx + 1]?.startSec : undefined;
      const segEnd =
        lIdx < lines.length - 1
          ? Math.max(cursor + 0.25, typeof nextStart === "number" ? nextStart : line.endSec ?? cursor + 2)
          : Math.max(cursor + 0.25, line.endSec ?? folioEnd);

      const clampedEnd = Math.min(folioEnd, segEnd);
      const dur = Number((clampedEnd - cursor).toFixed(3));
      if (dur >= 0.12) {
        segments.push({
          kind: "folio",
          durationSec: dur,
          startSec: cursor,
          endSec: clampedEnd,
          pageIdx: pIdx,
          activeLineIdx: lIdx,
          progress: Math.max(0, Math.min(1, (clampedEnd - titleEnd) / denom)),
        });
        cursor = clampedEnd;
      }
    }

    if (folioEnd > cursor + 0.15) {
      const dur = Number((folioEnd - cursor).toFixed(3));
      segments.push({
        kind: "folio",
        durationSec: dur,
        startSec: cursor,
        endSec: folioEnd,
        pageIdx: pIdx,
        activeLineIdx: 999,
        progress: Math.max(0, Math.min(1, (folioEnd - titleEnd) / denom)),
      });
      cursor = folioEnd;
    }
  }

  if (segments.length === 0) {
    segments.push({
      kind: "folio",
      durationSec: 5,
      startSec: 0,
      endSec: 5,
      pageIdx: 0,
      activeLineIdx: 0,
      progress: 1,
    });
  }

  return segments;
}

export async function resolveAssetBytes(
  rawUrl: unknown,
  kind: "image" | "audio",
  maxBytes = 12 * 1024 * 1024
): Promise<{ buffer: Buffer; mimeType: string; ext: string } | null> {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;

  const dataParsed = parseDataUrl(rawUrl, kind, maxBytes);
  if (dataParsed) return dataParsed;

  const allowedUrl = validateRemoteAssetUrl(rawUrl);
  if (!allowedUrl) return null;

  try {
    const resp = await fetch(allowedUrl.toString(), {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!resp.ok) return null;
    const contentLen = Number(resp.headers.get("content-length") || 0);
    if (contentLen > maxBytes) return null;

    const arrayBuf = await resp.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > maxBytes) return null;
    const buffer = Buffer.from(arrayBuf);
    const upstreamMime = String(resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const ext = inferExtFromUrl(allowedUrl.pathname, upstreamMime, kind);
    return {
      buffer,
      mimeType: mimeForExt(ext),
      ext,
    };
  } catch {
    return null;
  }
}

export function pickPageImageUrl(
  book: Storybook,
  pageIdx: number,
  preference: "diorama" | "watercolour" | "auto" = "auto"
): string | undefined {
  const page = book.pages[pageIdx];
  if (!page) return book.coverImageDataUrl || book.coverImageUrl;

  const plates = page.plates || [];
  if (preference === "watercolour") {
    const wc = plates.find(
      (pl) =>
        /watercolour|scene|plate/i.test(pl.title || "") &&
        !/diorama|character/i.test(pl.imageUrl || "")
    );
    if (wc?.imageDataUrl || wc?.imageUrl) return wc.imageDataUrl || wc.imageUrl;
    if (plates[1]?.imageDataUrl || plates[1]?.imageUrl) return plates[1].imageDataUrl || plates[1].imageUrl;
  }
  if (preference === "diorama") {
    if (page.dioramaUrl) return page.dioramaUrl;
    const dio = plates.find((pl) => /diorama/i.test(pl.imageUrl || "") || pl.dioramaUrl);
    if (dio?.dioramaUrl || dio?.imageUrl) return dio.dioramaUrl || dio.imageUrl;
  }

  return (
    page.dioramaUrl ||
    page.imageDataUrl ||
    page.imageUrl ||
    plates[0]?.imageDataUrl ||
    plates[0]?.imageUrl ||
    book.coverImageDataUrl ||
    book.coverImageUrl
  );
}
