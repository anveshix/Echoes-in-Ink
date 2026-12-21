import type { Storybook, StorybookPalette } from "../types";
import { createFutureSkillArtworkSet } from "./futureSkillPlates";

export type ShelfStatus = "to-read" | "reading" | "read";
export type ShelfCategory = "classic" | "future-skill" | "custom";

export interface CoverSwatch {
  id: string;
  label: string;
  cloth: string;
  spine: string;
  foil: string;
  ink: string;
}

export const SHELF_COVER_SWATCHES: CoverSwatch[] = [
  {
    id: "prussian",
    label: "Prussian Ink",
    cloth: "#0f2463",
    spine: "#0a1845",
    foil: "#e9aa00",
    ink: "#e8ecea",
  },
  {
    id: "overprint",
    label: "Overprint Green",
    cloth: "#0b5c45",
    spine: "#073d2e",
    foil: "#f2d680",
    ink: "#f2f5f3",
  },
  {
    id: "rose",
    label: "Rose Madder",
    cloth: "#8e1c3f",
    spine: "#611129",
    foil: "#f5e3b8",
    ink: "#faf5f2",
  },
  {
    id: "viridian",
    label: "Viridian",
    cloth: "#0a6452",
    spine: "#064336",
    foil: "#e9aa00",
    ink: "#eef4f2",
  },
  {
    id: "ochre",
    label: "Warm Ochre",
    cloth: "#8c6112",
    spine: "#5d400a",
    foil: "#fff3cc",
    ink: "#fcf8ef",
  },
  {
    id: "sage",
    label: "Regency Sage",
    cloth: "#3d5845",
    spine: "#2b3f31",
    foil: "#efe9dc",
    ink: "#f6f2ea",
  },
  {
    id: "saffron",
    label: "Sandalwood Ochre",
    cloth: "#7a4b1e",
    spine: "#523112",
    foil: "#f4d58d",
    ink: "#faf4e8",
  },
];

export interface ShelfBook {
  id: string;
  title: string;
  author: string;
  pages: number;
  category: ShelfCategory;
  status: ShelfStatus;
  rating: number; // 0..5
  review: string;
  coverId: string;
  summary: string;
  tier?: string;
  numberLabel?: string;
  evidence?: string;
  durability?: number; // 1..5
  classicBookId?: string;
  libraryBookId?: string; // complete public-domain book in public/books/<id>/
  gutenbergId?: number;   // Project Gutenberg / Gutendex public-domain book ID
  coverImageUrl?: string; // Validated https://www.gutenberg.org/... cover plate
  year?: string;
  createdAt?: number;
}

const ALLOWED_GUTENBERG_COVER_HOSTS = new Set([
  "www.gutenberg.org",
  "gutenberg.org",
]);

export function sanitizeGutenbergCoverUrl(raw?: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return undefined;
    if (!ALLOWED_GUTENBERG_COVER_HOSTS.has(parsed.hostname.toLowerCase())) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function normalizeGutenbergId(raw?: unknown): number | undefined {
  if (typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 1 && raw <= 9_999_999) {
    return raw;
  }
  if (typeof raw === "string" && /^[1-9]\d{0,6}$/.test(raw.trim())) {
    const parsed = Number(raw.trim());
    if (Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 9_999_999) {
      return parsed;
    }
  }
  return undefined;
}

export const SHELF_STATUS_LABELS: Record<ShelfStatus, string> = {
  "to-read": "To read",
  reading: "Reading",
  read: "Read",
};

export const FUTURE_SKILLS_DEFAULT_BOOKS: ShelfBook[] = [];

export function suggestCoverId(title: string, author = ""): string {
  const seed = `${title.trim().toLowerCase()}::${author.trim().toLowerCase()}`;
  if (!seed || seed === "::") return SHELF_COVER_SWATCHES[0].id;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return SHELF_COVER_SWATCHES[hash % SHELF_COVER_SWATCHES.length].id;
}

export function getCoverSwatch(coverId?: string): CoverSwatch {
  return (
    SHELF_COVER_SWATCHES.find((s) => s.id === coverId) || SHELF_COVER_SWATCHES[0]
  );
}

export function formatStarString(rating: number, max = 5): string {
  const clamped = Math.max(0, Math.min(max, Math.round(rating || 0)));
  return "★".repeat(clamped) + "☆".repeat(max - clamped);
}

export function buildClassicShelfEntries(library: Storybook[]): ShelfBook[] {
  const coverMap = ["sage", "ochre", "rose", "prussian", "viridian", "overprint", "saffron"];
  return library.map((book, idx) => ({
    id: `classic-${book.id}`,
    title: book.title,
    author: book.author,
    pages: Math.max(120, (book.pages?.length || 3) * 64),
    category: "classic",
    status: idx === 0 ? "reading" : "to-read",
    rating: 5,
    review: "",
    coverId: coverMap[idx % coverMap.length],
    summary:
      book.subtitle && book.settingFooterRight
        ? `${book.subtitle} — ${book.settingFooterRight}`
        : book.mood || "Illustrated multi-voice classic edition.",
    numberLabel: `Vol. ${book.roman || idx + 1}`,
    tier: "Classic Folio",
    evidence: `${book.pages?.length || 3} folios · audio scored`,
    durability: 5,
    classicBookId: book.id,
    gutenbergId: normalizeGutenbergId(book.gutenbergId),
    year: book.year || "1813",
  }));
}

export function buildInitialShelfBooks(library: Storybook[]): ShelfBook[] {
  return [...buildClassicShelfEntries(library), ...FUTURE_SKILLS_DEFAULT_BOOKS];
}

export interface AddShelfBookInput {
  title: string;
  author: string;
  pages?: number | string;
  coverId?: string;
  status?: ShelfStatus;
  rating?: number;
  review?: string;
  summary?: string;
  gutenbergId?: number;
  coverImageUrl?: string;
  year?: string;
  tier?: string;
}

export function createShelfBook(input: AddShelfBookInput): ShelfBook {
  const title = input.title.trim().slice(0, 120);
  if (!title) {
    throw new Error("A book title is required.");
  }
  const author = (input.author || "").trim().slice(0, 80) || "Unknown Author";
  const gutenbergId = normalizeGutenbergId(input.gutenbergId);
  const coverImageUrl = sanitizeGutenbergCoverUrl(input.coverImageUrl);
  const parsedPages = Number(input.pages);
  const pages =
    Number.isFinite(parsedPages) && parsedPages > 0
      ? Math.min(5000, Math.round(parsedPages))
      : gutenbergId
      ? 240
      : 160;
  const rating = Math.max(0, Math.min(5, Math.round(Number(input.rating) || 0)));
  const status: ShelfStatus =
    input.status === "reading" || input.status === "read" ? input.status : "to-read";
  const coverId = input.coverId
    ? getCoverSwatch(input.coverId).id
    : suggestCoverId(title, author);
  const review = (input.review || "").trim().slice(0, 600);
  const summary =
    (input.summary || "").trim().slice(0, 220) ||
    review.slice(0, 120) ||
    (gutenbergId
      ? `Complete public-domain edition by ${author} via Project Gutenberg (#${gutenbergId}).`
      : `Added to your shelf by ${author}.`);
  const year = (input.year || "").trim().slice(0, 32) || (gutenbergId ? "Public Domain" : String(new Date().getFullYear()));
  const tier = (input.tier || "").trim().slice(0, 60) || (gutenbergId ? "Public Domain · Gutenberg" : "Personal Shelf");

  return {
    id: gutenbergId
      ? `gutenberg-${gutenbergId}`
      : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author,
    pages,
    category: "custom",
    status,
    rating,
    review,
    coverId,
    summary,
    tier,
    numberLabel: gutenbergId ? `PG #${gutenbergId}` : `${pages} pp`,
    evidence: gutenbergId ? "Full unabridged text · Gutendex" : SHELF_STATUS_LABELS[status],
    durability: rating > 0 ? rating : gutenbergId ? 5 : 4,
    gutenbergId,
    coverImageUrl,
    year,
    createdAt: Date.now(),
  };
}

export function moveShelfBook(
  books: ShelfBook[],
  bookId: string,
  direction: -1 | 1
): ShelfBook[] {
  const idx = books.findIndex((b) => b.id === bookId);
  if (idx === -1) return books;
  const target = idx + direction;
  if (target < 0 || target >= books.length) return books;
  const next = books.slice();
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return next;
}

export type ShelfFilter = "all" | "classic" | "future-skill" | "to-read" | "reading" | "read";

export function filterShelfBooks(books: ShelfBook[], filter: ShelfFilter): ShelfBook[] {
  switch (filter) {
    case "classic":
      return books.filter((b) => b.category === "classic");
    case "future-skill":
      return books.filter((b) => b.category === "future-skill" || b.category === "custom");
    case "to-read":
      return books.filter((b) => b.status === "to-read");
    case "reading":
      return books.filter((b) => b.status === "reading");
    case "read":
      return books.filter((b) => b.status === "read");
    case "all":
    default:
      return books;
  }
}

interface SkillFolioScript {
  subtitle: string;
  genreFooterLeft: string;
  settingFooterRight: string;
  captions: [string, string, string];
  chapters: Array<{
    chapterTitle: string;
    sceneLabel: string;
    folioLabel: string;
    imageCaption: string;
    narrativeText: string;
    turns: Array<{
      speaker: "Narrator" | "Archivist" | "Practitioner";
      speakerLabel: string;
      voiceRoleLabel: string;
      isDialogue: boolean;
      voiceName: "Kore" | "Charon" | "Aoede";
      text: string;
      durationSeconds: number;
    }>;
  }>;
}

const FUTURE_SKILL_SCRIPTS: Record<string, SkillFolioScript> = {};

function buildCustomSkillScript(book: ShelfBook, stars: string): SkillFolioScript {
  const reviewNote =
    book.review.trim() ||
    "No margin review has been inscribed yet. Return to The Bookshelf anytime to add your reflection, rating, and status.";
  const isGutenberg = Boolean(book.gutenbergId);
  const openingNarrative = isGutenberg
    ? `Preparing the complete unabridged Project Gutenberg edition (#${book.gutenbergId}) of ${book.title} by ${book.author}. Full chapters, narration, and chamber ambience will open momentarily.`
    : book.summary;
  return {
    subtitle: isGutenberg
      ? `Project Gutenberg #${book.gutenbergId} · Unabridged Edition`
      : book.tier || "Personal Library Edition",
    genreFooterLeft: (book.evidence || SHELF_STATUS_LABELS[book.status]).toUpperCase(),
    settingFooterRight: isGutenberg
      ? `PUBLIC DOMAIN  ·  PG #${book.gutenbergId}`
      : `${book.pages} PAGES  ·  ${stars}`,
    captions: [
      `Plate I — ${book.title} Study Desk`,
      `Plate II — Archival Folio Diagram`,
      `Plate III — Reader’s Observatory`,
    ],
    chapters: [
      {
        chapterTitle: isGutenberg ? "PREPARING EDITION" : "CHAPTER I · OVERVIEW",
        sceneLabel: "SCENE I",
        folioLabel: "FOLIO I.1",
        imageCaption: book.title,
        narrativeText: openingNarrative,
        turns: [
          {
            speaker: "Narrator",
            speakerLabel: "NARRATOR",
            voiceRoleLabel: isGutenberg ? "Public Domain Edition" : "Library Introduction",
            isDialogue: false,
            voiceName: "Kore",
            text: isGutenberg
              ? openingNarrative
              : `${book.title} by ${book.author}. ${book.summary}`,
            durationSeconds: 6.0,
          },
          {
            speaker: "Archivist",
            speakerLabel: "ARCHIVIST",
            voiceRoleLabel: "Shelf Record",
            isDialogue: true,
            voiceName: "Charon",
            text: `${book.tier || "Personal Shelf"}${book.numberLabel ? ` · ${book.numberLabel}` : ""}. Current status: ${SHELF_STATUS_LABELS[book.status]}. Length: ${book.pages} pages.`,
            durationSeconds: 5.8,
          },
        ],
      },
      {
        chapterTitle: "CHAPTER II · MARGIN NOTES",
        sceneLabel: "SCENE II",
        folioLabel: "FOLIO I.2",
        imageCaption: `Notes on ${book.title}`,
        narrativeText: reviewNote,
        turns: [
          {
            speaker: "Narrator",
            speakerLabel: "NARRATOR",
            voiceRoleLabel: "Personal Reflection",
            isDialogue: false,
            voiceName: "Kore",
            text: `Reader rating: ${book.rating > 0 ? `${book.rating} out of 5 stars` : "Unrated"}.`,
            durationSeconds: 4.5,
          },
          {
            speaker: "Practitioner",
            speakerLabel: "MARGIN NOTE",
            voiceRoleLabel: "Inscribed Review",
            isDialogue: true,
            voiceName: "Aoede",
            text: reviewNote,
            durationSeconds: 5.8,
          },
        ],
      },
      {
        chapterTitle: "CHAPTER III · READING LEDGER",
        sceneLabel: "SCENE III",
        folioLabel: "FOLIO I.3",
        imageCaption: `${book.author} — Closing Plate`,
        narrativeText:
          "Every volume on your Echoes in Ink shelf opens in the same fine-press folio reader with synchronized narration, drop caps, and scored chamber ambience.",
        turns: [
          {
            speaker: "Narrator",
            speakerLabel: "NARRATOR",
            voiceRoleLabel: "Edition Colophon",
            isDialogue: false,
            voiceName: "Kore",
            text: `Shelved locally under ${book.author}. Return to The Bookshelf anytime to rearrange order, refine your review, or compare against the classics.`,
            durationSeconds: 6.2,
          },
        ],
      },
    ],
  };
}

/**
 * Turns a Future Skill or custom ShelfBook into a completely isolated 3-folio
 * edition with bespoke fine-press archival engravings, distinct multi-voice
 * script, and NO inherited Pride & Prejudice audio or images.
 */
export function shelfBookToStorybook(
  book: ShelfBook,
  _fallbackBook?: Storybook
): Storybook {
  const swatch = getCoverSwatch(book.coverId);
  const stars = formatStarString(book.durability || book.rating || 4);
  const palette: StorybookPalette = {
    paper: "#F6F2EA",
    card: "#EFE9DC",
    ink: "#1E1B18",
    muted: "#6B645A",
    accent: swatch.cloth,
    rule: "#D5CBB8",
    coverCloth: swatch.cloth,
    coverSpine: swatch.spine,
  };

  const script =
    FUTURE_SKILL_SCRIPTS[book.id] || buildCustomSkillScript(book, stars);
  const art = createFutureSkillArtworkSet({
    bookId: book.id,
    title: book.title,
    palette,
    captions: script.captions,
  });

  const sceneUrls = [art.scene1Url, art.scene2Url, art.scene3Url];

  const validatedGutenbergId = normalizeGutenbergId(book.gutenbergId);
  const validatedCoverUrl = sanitizeGutenbergCoverUrl(book.coverImageUrl);

  return {
    id: `shelf-reader-${book.id}`,
    roman: book.numberLabel || "I",
    bookHeaderLeft: `${(book.tier || "LIBRARY EDITION").toUpperCase()}  ·  ${book.author.toUpperCase()}`,
    year: book.year || (validatedGutenbergId ? "Public Domain" : "2026"),
    genreFooterLeft: script.genreFooterLeft,
    settingFooterRight: script.settingFooterRight,
    title: book.title,
    subtitle: script.subtitle,
    author: book.author,
    palette,
    gutenbergId: validatedGutenbergId,
    charSheetImageUrl: art.charSheetImageUrl,
    coverImageUrl: validatedCoverUrl || art.scene1Url,
    // Intentionally omit masterAudioUrl & backgroundMusicUrl so this edition never
    // inherits Pride & Prejudice's MP4/MP3 and instead uses speechSynthesis + its
    // own distinct Web Audio chamber score.
    sourceType: validatedGutenbergId ? "classic-adaptation" : "original-story",
    visualStyle: "Fine-press pen-and-ink & archival watercolour engraving",
    mood: book.summary,
    musicPrompt: `Gentle acoustic chamber ambience tailored to ${book.title}`,
    coverImagePrompt: `Editorial fine-press ink engraving representing ${book.title}`,
    modelsUsed: {
      orchestrator: "echoes-in-ink-folio",
      cli: validatedGutenbergId ? "gutendex-public-domain" : "local-edition",
      writer: validatedGutenbergId ? "project-gutenberg" : "editorial-archive",
      illustrator: "fine-press-engraving",
      narrator: "browser-speech-synthesis",
      composer: "chamber-web-audio",
    },
    characters: [
      {
        id: `${book.id}-narrator`,
        name: "Narrator",
        role: "Folio Introduction & Prose",
        description: "Calm editorial voice guiding each folio",
        voiceName: "Kore",
        voiceStyle: "Clear literary narration",
      },
      {
        id: `${book.id}-archivist`,
        name: "Archivist",
        role: "Evidence & Standing",
        description: "Measured baritone citing primary sources",
        voiceName: "Charon",
        voiceStyle: "Warm analytical baritone",
      },
      {
        id: `${book.id}-practitioner`,
        name: "Practitioner",
        role: "Field Craft & Reflection",
        description: "Warm applied perspective & margin notes",
        voiceName: "Aoede",
        voiceStyle: "Conversational studio mentor",
      },
    ],
    pages: script.chapters.map((chapter, idx) => {
      const sceneUrl = sceneUrls[idx % sceneUrls.length];
      const studyUrl = sceneUrls[(idx + 1) % sceneUrls.length];
      const thirdUrl = sceneUrls[(idx + 2) % sceneUrls.length];
      const captionPrimary = script.captions[idx % script.captions.length];
      const captionStudy = script.captions[(idx + 1) % script.captions.length];
      const captionThird = script.captions[(idx + 2) % script.captions.length];
      const isLastWithReview = idx === script.chapters.length - 1 && book.review.trim().length > 0;
      const dialogueLines = isLastWithReview
        ? [
            ...chapter.turns,
            {
              speaker: "Practitioner" as const,
              speakerLabel: "READER REVIEW",
              voiceRoleLabel: "Inscribed Note",
              isDialogue: true,
              voiceName: "Aoede" as const,
              text: `“${book.review.trim()}”`,
              durationSeconds: 5.5,
            },
          ]
        : chapter.turns;

      const sceneRoman = idx === 0 ? "I" : idx === 1 ? "II" : "III";
      const describePlate = (url: string, fallbackCaption: string, isPrimary: boolean) => {
        if (url === art.charSheetImageUrl) {
          return {
            plateLabel: isPrimary ? `PLATE ${sceneRoman} OF III` : "CHARACTER SHEET",
            title: `${book.title} — Cast & Character Study`,
          };
        }
        if (url === art.scene1Url) {
          return {
            plateLabel: isPrimary ? `PLATE ${sceneRoman} OF III` : "DIORAMA VIEW",
            title: script.captions[0],
          };
        }
        return {
          plateLabel: isPrimary ? `PLATE ${sceneRoman} OF III` : "STUDY VIEW",
          title: fallbackCaption,
        };
      };
      const primaryMeta = describePlate(sceneUrl, captionPrimary, true);
      const studyMeta = describePlate(studyUrl, captionStudy, false);
      const thirdMeta = describePlate(thirdUrl, captionThird, false);
      return {
        pageNumber: idx + 1,
        sceneIdx: idx,
        sceneLabel: chapter.sceneLabel,
        folioLabel: chapter.folioLabel,
        chapterTitle: chapter.chapterTitle,
        imageCaption: chapter.imageCaption,
        illustrationPrompt: `Editorial fine-press ink engraving for ${book.title} — ${chapter.imageCaption}`,
        imageUrl: sceneUrl,
        dioramaUrl: art.scene1Url,
        dropCap: chapter.narrativeText.charAt(0),
        narrativeText: chapter.narrativeText,
        plates: [
          {
            plateNumberRoman: sceneRoman,
            plateLabel: primaryMeta.plateLabel,
            title: primaryMeta.title,
            illustrationPrompt: `Fine-press plate for ${book.title}: ${primaryMeta.title}`,
            imageUrl: sceneUrl,
          },
          {
            plateNumberRoman: sceneRoman,
            plateLabel: studyMeta.plateLabel,
            title: studyMeta.title,
            illustrationPrompt: `Archival watercolour study for ${book.title}: ${studyMeta.title}`,
            imageUrl: studyUrl,
          },
          {
            plateNumberRoman: sceneRoman,
            plateLabel: thirdMeta.plateLabel,
            title: thirdMeta.title,
            illustrationPrompt: `Fine-press reference plate for ${book.title}: ${thirdMeta.title}`,
            imageUrl: thirdUrl,
          },
        ],
        dialogueLines,
        useSpeechNarration: validatedGutenbergId ? true : undefined,
      };
    }),
  };
}

/**
 * Strictly resolves a clicked ShelfBook to its exact matching Storybook:
 * classics resolve solely by `classicBookId` against `library`; Future Skills
 * and custom volumes build their own isolated 3-folio edition.
 */
export function resolveShelfBookStorybook(
  book: ShelfBook,
  library: Storybook[]
): Storybook {
  if (book.category === "classic" && book.classicBookId) {
    const matched = library.find((item) => item.id === book.classicBookId);
    if (matched) return matched;
  }
  const normalizedGid = normalizeGutenbergId(book.gutenbergId);
  if (normalizedGid) {
    const curatedByGutenberg = library.find(
      (item) => normalizeGutenbergId(item.gutenbergId) === normalizedGid
    );
    if (curatedByGutenberg) return curatedByGutenberg;
  }
  return shelfBookToStorybook(book);
}

/**
 * Merges persisted shelf metadata safely so stale/corrupted localStorage entries
 * can never overwrite built-in IDs, classicBookId routing links, or categories.
 */
export function sanitizeShelfBooksFromStorage(
  initial: ShelfBook[],
  saved: {
    order?: string[];
    overrides?: Record<string, Partial<Pick<ShelfBook, "status" | "rating" | "review">>>;
    customBooks?: ShelfBook[];
  } | null
): ShelfBook[] {
  if (!saved) return initial;

  const isValidStatus = (v: unknown): v is ShelfStatus =>
    v === "to-read" || v === "reading" || v === "read";

  const mergedMap = new Map<string, ShelfBook>();
  for (const book of initial) {
    const ov = saved.overrides?.[book.id];
    if (ov && typeof ov === "object") {
      mergedMap.set(book.id, {
        ...book,
        status: isValidStatus(ov.status) ? ov.status : book.status,
        rating:
          typeof ov.rating === "number" && Number.isFinite(ov.rating)
            ? Math.max(0, Math.min(5, Math.round(ov.rating)))
            : book.rating,
        review:
          typeof ov.review === "string"
            ? ov.review.slice(0, 600)
            : book.review,
      });
    } else {
      mergedMap.set(book.id, book);
    }
  }

  const curatedGutenbergToId = new Map<number, string>();
  for (const book of initial) {
    const gid = normalizeGutenbergId(book.gutenbergId);
    if (gid) curatedGutenbergToId.set(gid, book.id);
  }

  for (const rawCustom of saved.customBooks || []) {
    if (!rawCustom || typeof rawCustom.id !== "string" || typeof rawCustom.title !== "string") {
      continue;
    }
    if (mergedMap.has(rawCustom.id)) continue; // Never shadow built-in books
    const validGutenbergId = normalizeGutenbergId(rawCustom.gutenbergId);
    // If a curated Classic now covers this Project Gutenberg ID (e.g. Siddhartha #2500),
    // automatically upgrade to the curated Classic instead of keeping a stale SVG duplicate.
    if (validGutenbergId && curatedGutenbergToId.has(validGutenbergId)) {
      const curatedId = curatedGutenbergToId.get(validGutenbergId)!;
      const existingCurated = mergedMap.get(curatedId);
      if (existingCurated && !saved.overrides?.[curatedId]) {
        mergedMap.set(curatedId, {
          ...existingCurated,
          status: isValidStatus(rawCustom.status) ? rawCustom.status : existingCurated.status,
          review:
            typeof rawCustom.review === "string" && rawCustom.review.trim()
              ? rawCustom.review.slice(0, 600)
              : existingCurated.review,
        });
      }
      continue;
    }
    const validCoverUrl = sanitizeGutenbergCoverUrl(rawCustom.coverImageUrl);
    mergedMap.set(rawCustom.id, {
      ...rawCustom,
      category: "custom",
      classicBookId: undefined,
      gutenbergId: validGutenbergId,
      coverImageUrl: validCoverUrl,
      status: isValidStatus(rawCustom.status) ? rawCustom.status : "to-read",
      rating:
        typeof rawCustom.rating === "number" && Number.isFinite(rawCustom.rating)
          ? Math.max(0, Math.min(5, Math.round(rawCustom.rating)))
          : 0,
      review: typeof rawCustom.review === "string" ? rawCustom.review.slice(0, 600) : "",
      pages:
        typeof rawCustom.pages === "number" && Number.isFinite(rawCustom.pages) && rawCustom.pages > 0
          ? Math.min(5000, Math.round(rawCustom.pages))
          : 160,
    });
  }

  const ordered: ShelfBook[] = [];
  for (const id of saved.order || []) {
    const found = mergedMap.get(id);
    if (found) {
      ordered.push(found);
      mergedMap.delete(id);
    }
  }
  for (const rest of mergedMap.values()) {
    ordered.push(rest);
  }
  return ordered;
}

export const SHELF_STORAGE_KEY = "echoes_in_ink_shelf_v2";

export function loadPersistedShelfState(): {
  order?: string[];
  overrides?: Record<string, Partial<Pick<ShelfBook, "status" | "rating" | "review">>>;
  customBooks?: ShelfBook[];
} | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SHELF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      order: Array.isArray(parsed.order) ? parsed.order.filter((x: unknown) => typeof x === "string") : undefined,
      overrides:
        parsed.overrides && typeof parsed.overrides === "object" && !Array.isArray(parsed.overrides)
          ? parsed.overrides
          : undefined,
      customBooks: Array.isArray(parsed.customBooks)
        ? parsed.customBooks.filter((b: any) => b && typeof b.id === "string" && typeof b.title === "string")
        : undefined,
    };
  } catch {
    return null;
  }
}

export function savePersistedShelfState(books: ShelfBook[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const order = books.map((b) => b.id);
    const overrides: Record<string, Partial<Pick<ShelfBook, "status" | "rating" | "review">>> = {};
    const customBooks: ShelfBook[] = [];
    for (const b of books) {
      if (b.category === "custom") {
        customBooks.push(b);
      } else {
        overrides[b.id] = {
          status: b.status,
          rating: b.rating,
          review: b.review,
        };
      }
    }
    window.localStorage.setItem(
      SHELF_STORAGE_KEY,
      JSON.stringify({ order, overrides, customBooks })
    );
  } catch {
    // Ignore storage quota or iframe restrictions gracefully
  }
}
