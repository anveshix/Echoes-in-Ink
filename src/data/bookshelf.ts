import type { Storybook } from "../types";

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
  year?: string;
  createdAt?: number;
}

export const SHELF_STATUS_LABELS: Record<ShelfStatus, string> = {
  "to-read": "To read",
  reading: "Reading",
  read: "Read",
};

export const FUTURE_SKILLS_DEFAULT_BOOKS: ShelfBook[] = [
  {
    id: "skill-ai-literacy",
    title: "AI literacy",
    author: "Future Skills Library",
    pages: 148,
    category: "future-skill",
    status: "reading",
    rating: 4,
    review: "",
    coverId: "prussian",
    tier: "Tier B",
    numberLabel: "No. 14",
    evidence: "Evidence A · strong",
    durability: 4,
    summary: "Know what AI can and cannot do, how it is trained and where it errs.",
    year: "2026",
  },
  {
    id: "skill-pedagogical-design",
    title: "Pedagogical design and mentoring",
    author: "Future Skills Library",
    pages: 212,
    category: "future-skill",
    status: "read",
    rating: 5,
    review: "Enduring craft for teachers, researchers, and team leads.",
    coverId: "overprint",
    tier: "Tier A",
    numberLabel: "No. 10",
    evidence: "Evidence B · supported",
    durability: 5,
    summary: "Explain clearly, sequence learning and coach people.",
    year: "2026",
  },
  {
    id: "skill-epistemic-judgment",
    title: "Epistemic judgment and verification",
    author: "Future Skills Library",
    pages: 164,
    category: "future-skill",
    status: "to-read",
    rating: 4,
    review: "",
    coverId: "rose",
    tier: "Tier A",
    numberLabel: "No. 04",
    evidence: "Evidence A · strong",
    durability: 5,
    summary: "Check primary sources, weigh uncertainty and spot confident errors.",
    year: "2026",
  },
  {
    id: "skill-systems-synthesis",
    title: "Systems thinking and synthesis",
    author: "Future Skills Library",
    pages: 196,
    category: "future-skill",
    status: "to-read",
    rating: 4,
    review: "",
    coverId: "viridian",
    tier: "Tier B",
    numberLabel: "No. 09",
    evidence: "Evidence B · supported",
    durability: 4,
    summary: "Map feedback loops, connect fields and distill complex trade-offs.",
    year: "2026",
  },
  {
    id: "skill-problem-framing",
    title: "Questioning and problem framing",
    author: "Future Skills Library",
    pages: 132,
    category: "future-skill",
    status: "reading",
    rating: 5,
    review: "",
    coverId: "ochre",
    tier: "Tier A",
    numberLabel: "No. 02",
    evidence: "Evidence A · strong",
    durability: 5,
    summary: "Turn vague ambiguity into testable questions worth solving.",
    year: "2026",
  },
];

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
  const coverMap = ["sage", "ochre", "rose", "prussian", "viridian"];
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
}

export function createShelfBook(input: AddShelfBookInput): ShelfBook {
  const title = input.title.trim().slice(0, 120);
  if (!title) {
    throw new Error("A book title is required.");
  }
  const author = (input.author || "").trim().slice(0, 80) || "Unknown Author";
  const parsedPages = Number(input.pages);
  const pages =
    Number.isFinite(parsedPages) && parsedPages > 0
      ? Math.min(5000, Math.round(parsedPages))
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
    `Added to your shelf by ${author}.`;

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author,
    pages,
    category: "custom",
    status,
    rating,
    review,
    coverId,
    summary,
    tier: "Personal Shelf",
    numberLabel: `${pages} pp`,
    evidence: SHELF_STATUS_LABELS[status],
    durability: rating > 0 ? rating : 4,
    year: String(new Date().getFullYear()),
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

/**
 * Turns a Future Skill or custom ShelfBook into a playable 3-folio edition
 * so readers can open it directly inside the existing Echoes in Ink flipbook reader.
 */
export function shelfBookToStorybook(book: ShelfBook, fallbackBook: Storybook): Storybook {
  const swatch = getCoverSwatch(book.coverId);
  const stars = formatStarString(book.durability || book.rating || 4);
  const baseImg = fallbackBook.pages?.[0]?.imageUrl;

  return {
    ...fallbackBook,
    id: `shelf-reader-${book.id}`,
    roman: book.numberLabel || "I",
    bookHeaderLeft: `${(book.tier || "LIBRARY EDITION").toUpperCase()}  ·  ${book.author.toUpperCase()}`,
    year: book.year || "2026",
    genreFooterLeft: (book.evidence || SHELF_STATUS_LABELS[book.status]).toUpperCase(),
    settingFooterRight: `${book.pages} PAGES  ·  ${stars}`,
    title: book.title,
    subtitle: book.tier || "Future Skills Monograph",
    author: book.author,
    palette: {
      paper: "#F6F2EA",
      card: "#EFE9DC",
      ink: "#1E1B18",
      muted: "#6B645A",
      accent: swatch.cloth,
      rule: "#D5CBB8",
      coverCloth: swatch.cloth,
      coverSpine: swatch.spine,
    },
    sourceType: "original-story",
    mood: book.summary,
    pages: [
      {
        pageNumber: 1,
        sceneIdx: 0,
        sceneLabel: "FOLIO I",
        folioLabel: "FOLIO I.1",
        chapterTitle: "OVERVIEW",
        imageCaption: book.title,
        illustrationPrompt: `Editorial fine-press ink engraving symbolizing ${book.title}`,
        imageUrl: baseImg,
        dioramaUrl: baseImg,
        narrativeText: book.summary,
        plates: fallbackBook.pages?.[0]?.plates,
        dialogueLines: [
          {
            speaker: "Narrator",
            speakerLabel: "NARRATOR",
            voiceRoleLabel: "Library Introduction",
            isDialogue: false,
            voiceName: "Kore",
            text: `${book.title}. ${book.summary}`,
            durationSeconds: 5.5,
          },
          {
            speaker: "Archivist",
            speakerLabel: "ARCHIVIST",
            voiceRoleLabel: "Evidence & Standing",
            isDialogue: true,
            voiceName: "Charon",
            text: `${book.tier || "Personal Shelf"}${book.numberLabel ? ` · ${book.numberLabel}` : ""}. ${book.evidence || SHELF_STATUS_LABELS[book.status]}. Durability ${stars}.`,
            durationSeconds: 5.2,
          },
        ],
      },
      {
        pageNumber: 2,
        sceneIdx: 1,
        sceneLabel: "FOLIO II",
        folioLabel: "FOLIO I.2",
        chapterTitle: "READER NOTES",
        imageCaption: book.author,
        illustrationPrompt: `Archival notebook margin study for ${book.title}`,
        imageUrl: fallbackBook.pages?.[1]?.imageUrl || baseImg,
        dioramaUrl: fallbackBook.pages?.[1]?.imageUrl || baseImg,
        narrativeText:
          book.review ||
          "This volume rests on your Echoes in Ink shelf. Return to the shelf anytime to record your rating, status, and review notes.",
        plates: fallbackBook.pages?.[1]?.plates,
        dialogueLines: [
          {
            speaker: "Narrator",
            speakerLabel: "NARRATOR",
            voiceRoleLabel: "Shelf Record",
            isDialogue: false,
            voiceName: "Kore",
            text: `Current shelf status: ${SHELF_STATUS_LABELS[book.status]}. Length: ${book.pages} pages. Reader rating: ${book.rating > 0 ? formatStarString(book.rating) : "Unrated"}.`,
            durationSeconds: 5.0,
          },
          {
            speaker: "Reader",
            speakerLabel: "MARGIN NOTE",
            voiceRoleLabel: "Personal Review",
            isDialogue: true,
            voiceName: "Aoede",
            text:
              book.review ||
              "No review inscribed yet. Press the shelf drawer to leave your reflection after reading.",
            durationSeconds: 5.0,
          },
        ],
      },
    ],
  };
}

export const SHELF_STORAGE_KEY = "echoes_in_ink_shelf_v1";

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
