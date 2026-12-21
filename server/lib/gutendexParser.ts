export interface GutendexCatalogBook {
  gutenbergId: number;
  title: string;
  author: string;
  year?: string;
  subjects: string[];
  bookshelves: string[];
  downloadCount: number;
  coverUrl?: string;
  hasPlainText: boolean;
  languages: string[];
}

export interface GutendexCatalogResponse {
  source: "gutendex" | "curated";
  count: number;
  page: number;
  hasNext: boolean;
  hasPrev: boolean;
  notice?: string;
  results: GutendexCatalogBook[];
}

export interface ParsedFullBookChapter {
  chapterNumber: number;
  roman: string;
  chapterTitle: string;
  wordCount: number;
  illustration?: {
    url: string;
    sourceUrl: string;
    label: string;
    title: string;
    alt: string;
    attribution: string;
    blendMode: "multiply" | "normal";
    isChapterSpecific: boolean;
  };
  pages: Array<{
    isChapterStart: boolean;
    paragraphs: string[];
  }>;
}

export interface ParsedFullBookJson {
  bookId: string;
  title: string;
  author: string;
  year: string;
  gutenbergId: number;
  sourceNote: string;
  narratorVoiceName: string;
  dialogueVoices: string[];
  totalChapters: number;
  continuationPages: number;
  continuationWords: number;
  chapters: ParsedFullBookChapter[];
}

const ALLOWED_GUTENBERG_HOSTS = new Set(["www.gutenberg.org", "gutenberg.org"]);

export function validateGutenbergId(raw: unknown): number | null {
  const str = String(raw ?? "").trim();
  if (!/^[1-9]\d{0,6}$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num < 1 || num > 9_999_999) return null;
  return num;
}

export function sanitizeGutenbergCoverUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return undefined;
    if (!ALLOWED_GUTENBERG_HOSTS.has(parsed.hostname.toLowerCase())) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Normalizes Gutenberg "Last, First Middle" author format into natural reading order.
 */
export function normalizeGutenbergAuthor(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Unknown Author";
  const parts = cleaned.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 2) {
    return `${parts[1]} ${parts[0]}`.replace(/\s+/g, " ").trim();
  }
  if (parts.length >= 3) {
    // e.g. "Doyle, Arthur Conan, Sir" -> "Sir Arthur Conan Doyle"
    const honorific = parts[2];
    if (/^(sir|lady|lord|dr\.?|st\.?|saint)$/i.test(honorific)) {
      return `${honorific} ${parts[1]} ${parts[0]}`.replace(/\s+/g, " ").trim();
    }
    return `${parts[1]} ${parts[0]}`.replace(/\s+/g, " ").trim();
  }
  return cleaned;
}

export function toRomanNumeral(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return "I";
  const pairs: Array<[number, string]> = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let n = Math.min(3999, Math.floor(num));
  let out = "";
  for (const [val, sym] of pairs) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out || "I";
}

function cleanSubjectLabel(raw: string): string {
  return raw
    .replace(/^Category:\s*/i, "")
    .replace(/\s*--\s*/g, " · ")
    .trim();
}

export function normalizeGutendexBook(raw: any): GutendexCatalogBook | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.copyright === true) return null;
  const gutenbergId = validateGutenbergId(raw.id);
  if (!gutenbergId) return null;

  const title = typeof raw.title === "string"
    ? raw.title.replace(/\s+/g, " ").trim().slice(0, 140)
    : "";
  if (!title) return null;

  const rawAuthors = Array.isArray(raw.authors) ? raw.authors : [];
  const primaryAuthor = rawAuthors[0];
  const author =
    primaryAuthor && typeof primaryAuthor.name === "string"
      ? normalizeGutenbergAuthor(primaryAuthor.name)
      : "Unknown Author";

  const deathYear =
    typeof primaryAuthor?.death_year === "number" ? primaryAuthor.death_year : null;
  const birthYear =
    typeof primaryAuthor?.birth_year === "number" ? primaryAuthor.birth_year : null;
  const year =
    birthYear && deathYear
      ? `${birthYear}–${deathYear}`
      : deathYear
      ? String(deathYear)
      : undefined;

  const formats = raw.formats && typeof raw.formats === "object" ? raw.formats : {};
  const coverUrl = sanitizeGutenbergCoverUrl(formats["image/jpeg"]);
  const hasPlainText = Boolean(
    formats["text/plain; charset=utf-8"] ||
      formats["text/plain; charset=us-ascii"] ||
      formats["text/plain"]
  );

  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects
        .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
        .slice(0, 4)
        .map(cleanSubjectLabel)
    : [];

  const bookshelves = Array.isArray(raw.bookshelves)
    ? raw.bookshelves
        .filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
        .slice(0, 4)
        .map(cleanSubjectLabel)
    : [];

  const languages = Array.isArray(raw.languages)
    ? raw.languages.filter((l: unknown): l is string => typeof l === "string").slice(0, 3)
    : ["en"];

  const downloadCount =
    typeof raw.download_count === "number" && Number.isFinite(raw.download_count)
      ? Math.max(0, Math.round(raw.download_count))
      : 0;

  return {
    gutenbergId,
    title,
    author,
    year,
    subjects,
    bookshelves,
    downloadCount,
    coverUrl,
    hasPlainText,
    languages,
  };
}

export const CURATED_GUTENDEX_CATALOG: GutendexCatalogBook[] = [
  {
    gutenbergId: 84,
    title: "Frankenstein; Or, The Modern Prometheus",
    author: "Mary Wollstonecraft Shelley",
    year: "1818",
    subjects: ["Gothic fiction", "Science fiction"],
    bookshelves: ["Fiction", "Sci-Fi"],
    downloadCount: 182729,
    coverUrl: "https://www.gutenberg.org/cache/epub/84/pg84.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 2701,
    title: "Moby-Dick; Or, The Whale",
    author: "Herman Melville",
    year: "1851",
    subjects: ["Adventure stories", "Sea stories"],
    bookshelves: ["Adventure", "Fiction"],
    downloadCount: 172569,
    coverUrl: "https://www.gutenberg.org/cache/epub/2701/pg2701.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1661,
    title: "The Adventures of Sherlock Holmes",
    author: "Arthur Conan Doyle",
    year: "1892",
    subjects: ["Detective and mystery stories", "Short stories"],
    bookshelves: ["Mystery", "Fiction"],
    downloadCount: 96353,
    coverUrl: "https://www.gutenberg.org/cache/epub/1661/pg1661.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 345,
    title: "Dracula",
    author: "Bram Stoker",
    year: "1897",
    subjects: ["Gothic fiction", "Horror tales"],
    bookshelves: ["Mystery", "Fiction"],
    downloadCount: 89410,
    coverUrl: "https://www.gutenberg.org/cache/epub/345/pg345.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 64317,
    title: "The Great Gatsby",
    author: "F. Scott Fitzgerald",
    year: "1925",
    subjects: ["Psychological fiction", "Jazz Age"],
    bookshelves: ["Fiction", "History"],
    downloadCount: 84200,
    coverUrl: "https://www.gutenberg.org/cache/epub/64317/pg64317.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 2680,
    title: "Meditations",
    author: "Marcus Aurelius",
    year: "180 CE",
    subjects: ["Stoics", "Ethics", "Philosophy"],
    bookshelves: ["Philosophy", "History"],
    downloadCount: 79850,
    coverUrl: "https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 174,
    title: "The Picture of Dorian Gray",
    author: "Oscar Wilde",
    year: "1890",
    subjects: ["Gothic fiction", "Philosophical fiction"],
    bookshelves: ["Fiction", "Philosophy"],
    downloadCount: 76500,
    coverUrl: "https://www.gutenberg.org/cache/epub/174/pg174.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 2500,
    title: "Siddhartha",
    author: "Hermann Hesse",
    year: "1922",
    subjects: ["Spiritual life", "Philosophical fiction"],
    bookshelves: ["Philosophy", "Fiction"],
    downloadCount: 71400,
    coverUrl: "https://www.gutenberg.org/cache/epub/2500/pg2500.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1260,
    title: "Jane Eyre: An Autobiography",
    author: "Charlotte Brontë",
    year: "1847",
    subjects: ["Bildungsromans", "Love stories"],
    bookshelves: ["Fiction"],
    downloadCount: 68900,
    coverUrl: "https://www.gutenberg.org/cache/epub/1260/pg1260.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 132,
    title: "The Art of War",
    author: "Sunzi",
    year: "5th c. BCE",
    subjects: ["Military art and science", "Strategy"],
    bookshelves: ["Philosophy", "History"],
    downloadCount: 64300,
    coverUrl: "https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1184,
    title: "The Count of Monte Cristo",
    author: "Alexandre Dumas",
    year: "1844",
    subjects: ["Adventure stories", "Historical fiction"],
    bookshelves: ["Adventure", "Fiction", "History"],
    downloadCount: 61800,
    coverUrl: "https://www.gutenberg.org/cache/epub/1184/pg1184.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 120,
    title: "Treasure Island",
    author: "Robert Louis Stevenson",
    year: "1883",
    subjects: ["Pirates", "Adventure stories"],
    bookshelves: ["Adventure", "Fiction"],
    downloadCount: 58900,
    coverUrl: "https://www.gutenberg.org/cache/epub/120/pg120.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1727,
    title: "The Odyssey",
    author: "Homer",
    year: "8th c. BCE",
    subjects: ["Epic poetry", "Classical mythology"],
    bookshelves: ["Poetry", "Adventure", "History"],
    downloadCount: 56200,
    coverUrl: "https://www.gutenberg.org/cache/epub/1727/pg1727.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 2554,
    title: "Crime and Punishment",
    author: "Fyodor Dostoyevsky",
    year: "1866",
    subjects: ["Psychological fiction", "Detective and mystery stories"],
    bookshelves: ["Fiction", "Philosophy", "Mystery"],
    downloadCount: 54700,
    coverUrl: "https://www.gutenberg.org/cache/epub/2554/pg2554.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 514,
    title: "Little Women",
    author: "Louisa May Alcott",
    year: "1868",
    subjects: ["Domestic fiction", "Coming of age"],
    bookshelves: ["Fiction"],
    downloadCount: 52100,
    coverUrl: "https://www.gutenberg.org/cache/epub/514/pg514.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 164,
    title: "Twenty Thousand Leagues Under the Sea",
    author: "Jules Verne",
    year: "1870",
    subjects: ["Science fiction", "Sea stories"],
    bookshelves: ["Sci-Fi", "Adventure"],
    downloadCount: 48600,
    coverUrl: "https://www.gutenberg.org/cache/epub/164/pg164.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 103,
    title: "Around the World in Eighty Days",
    author: "Jules Verne",
    year: "1872",
    subjects: ["Voyages around the world", "Adventure stories"],
    bookshelves: ["Adventure", "Fiction"],
    downloadCount: 44800,
    coverUrl: "https://www.gutenberg.org/cache/epub/103/pg103.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 5200,
    title: "Metamorphosis",
    author: "Franz Kafka",
    year: "1915",
    subjects: ["Psychological fiction", "Modernist fiction"],
    bookshelves: ["Fiction", "Philosophy"],
    downloadCount: 43200,
    coverUrl: "https://www.gutenberg.org/cache/epub/5200/pg5200.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 205,
    title: "Walden, and On The Duty Of Civil Disobedience",
    author: "Henry David Thoreau",
    year: "1854",
    subjects: ["Wilderness areas", "Philosophy", "Nature"],
    bookshelves: ["Philosophy", "History"],
    downloadCount: 41900,
    coverUrl: "https://www.gutenberg.org/cache/epub/205/pg205.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 45,
    title: "Anne of Green Gables",
    author: "L. M. Montgomery",
    year: "1908",
    subjects: ["Coming of age", "Pastoral fiction"],
    bookshelves: ["Fiction"],
    downloadCount: 40500,
    coverUrl: "https://www.gutenberg.org/cache/epub/45/pg45.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1232,
    title: "The Prince",
    author: "Niccolò Machiavelli",
    year: "1532",
    subjects: ["Political science", "Philosophy"],
    bookshelves: ["Philosophy", "History"],
    downloadCount: 39200,
    coverUrl: "https://www.gutenberg.org/cache/epub/1232/pg1232.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 1322,
    title: "Leaves of Grass",
    author: "Walt Whitman",
    year: "1855",
    subjects: ["American poetry", "Free verse"],
    bookshelves: ["Poetry"],
    downloadCount: 36700,
    coverUrl: "https://www.gutenberg.org/cache/epub/1322/pg1322.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 36,
    title: "The War of the Worlds",
    author: "H. G. Wells",
    year: "1898",
    subjects: ["Science fiction", "Martians"],
    bookshelves: ["Sci-Fi", "Adventure"],
    downloadCount: 35400,
    coverUrl: "https://www.gutenberg.org/cache/epub/36/pg36.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
  {
    gutenbergId: 768,
    title: "Wuthering Heights",
    author: "Emily Brontë",
    year: "1847",
    subjects: ["Gothic fiction", "Yorkshire"],
    bookshelves: ["Fiction"],
    downloadCount: 34800,
    coverUrl: "https://www.gutenberg.org/cache/epub/768/pg768.cover.medium.jpg",
    hasPlainText: true,
    languages: ["en"],
  },
];

export function filterCuratedCatalog(opts: {
  search?: string;
  topic?: string;
  page?: number;
  pageSize?: number;
  notice?: string;
}): GutendexCatalogResponse {
  const q = (opts.search || "").trim().toLowerCase();
  const topic = (opts.topic || "").trim().toLowerCase();
  const page = Math.max(1, opts.page || 1);
  const pageSize = Math.max(1, Math.min(32, opts.pageSize || 16));

  const filtered = CURATED_GUTENDEX_CATALOG.filter((book) => {
    if (topic) {
      const hay = [...book.subjects, ...book.bookshelves].join(" ").toLowerCase();
      if (!hay.includes(topic)) return false;
    }
    if (q) {
      const hay = `${book.title} ${book.author} ${book.subjects.join(" ")} ${book.gutenbergId}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const start = (page - 1) * pageSize;
  const results = filtered.slice(start, start + pageSize);
  return {
    source: "curated",
    count: filtered.length,
    page,
    hasNext: start + pageSize < filtered.length,
    hasPrev: page > 1,
    notice: opts.notice,
    results,
  };
}

function stripGutenbergBoilerplate(raw: string): string {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\uFEFF/g, "");
  const startMatch = normalized.match(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
  const endMatch = normalized.match(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);

  let body = normalized;
  if (startMatch && typeof startMatch.index === "number") {
    body = body.slice(startMatch.index + startMatch[0].length);
  }
  if (endMatch && typeof endMatch.index === "number") {
    const endIdx = body.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\*\*\*/i);
    if (endIdx !== -1) {
      body = body.slice(0, endIdx);
    }
  }
  return body.trim();
}

function cleanParagraph(raw: string): string {
  return raw
    .replace(/\[Illustration[^\]]*\]/gi, " ")
    .replace(/\[Footnote[^\]]*\]/gi, " ")
    .replace(/\b_([^_\n]{1,120})_\b/g, "$1")
    .replace(/_/g, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function splitLongParagraph(p: string, maxWords = 135): string[] {
  if (countWords(p) <= maxWords) return [p];
  const sentences = p.match(/[^.!?]+[.!?]+["”’)]*|\S+$/g) || [p];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    const piece = s.trim();
    if (!piece) continue;
    if (!cur) {
      cur = piece;
    } else if (countWords(cur + " " + piece) <= maxWords) {
      cur = `${cur} ${piece}`;
    } else {
      out.push(cur);
      cur = piece;
    }
  }
  if (cur) out.push(cur);

  // Hard fallback if a single Victorian sentence exceeds maxWords
  return out.flatMap((chunk) => {
    if (countWords(chunk) <= maxWords + 15) return [chunk];
    const words = chunk.split(/\s+/);
    const pieces: string[] = [];
    for (let i = 0; i < words.length; i += maxWords) {
      pieces.push(words.slice(i, i + maxWords).join(" "));
    }
    return pieces;
  });
}

function paginateParagraphs(
  paragraphs: string[],
  targetWords = 115,
  maxWords = 148,
  maxParas = 4
): Array<{ isChapterStart: boolean; paragraphs: string[] }> {
  const expanded = paragraphs.flatMap((p) => splitLongParagraph(p, 130));
  const pages: Array<{ isChapterStart: boolean; paragraphs: string[] }> = [];
  let bucket: string[] = [];
  let bucketWords = 0;

  for (const p of expanded) {
    const wc = countWords(p);
    if (
      bucket.length > 0 &&
      (bucketWords + wc > maxWords || bucket.length >= maxParas || bucketWords >= targetWords)
    ) {
      pages.push({ isChapterStart: pages.length === 0, paragraphs: bucket });
      bucket = [p];
      bucketWords = wc;
    } else {
      bucket.push(p);
      bucketWords += wc;
    }
  }
  if (bucket.length > 0) {
    pages.push({ isChapterStart: pages.length === 0, paragraphs: bucket });
  }
  return pages;
}

const CHAPTER_HEADING_RE =
  /^(?:CHAPTER|Chapter|BOOK|Book|PART|Part|LETTER|Letter|STAVE|Stave|CANTO|Canto|ACT|Act|SECTION|Section|VOLUME|Volume)\s+(?:[IVXLCDM]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE|FIRST|SECOND|THIRD|FOURTH|FIFTH)(?:\b|[.:—–-])/;

const STANDALONE_ROMAN_RE = /^[IVXLCDM]{1,7}\.?$/;

function looksLikeChapterHeading(block: string): boolean {
  if (block.length > 95 || block.length < 1) return false;
  if (/\n/.test(block) && block.split("\n").length > 3) return false;
  const firstLine = block.split("\n")[0].trim();
  if (CHAPTER_HEADING_RE.test(firstLine)) return true;
  if (STANDALONE_ROMAN_RE.test(firstLine) && block.split("\n").length <= 2) return true;
  if (/^(?:PROLOGUE|EPILOGUE|PREFACE|INTRODUCTION|CONCLUSION)\.?$/i.test(firstLine)) return true;
  return false;
}

/**
 * Parses a raw Project Gutenberg plain-text file into our canonical FullBookJson format
 * so any of the 70,000+ Gutendex titles opens in the Classic Folio Reader with chapter jumps,
 * drop caps, balanced pagination, narration, and archival cover art.
 */
export function parseGutenbergPlainTextToFullBook(
  rawText: string,
  meta: {
    gutenbergId: number;
    title: string;
    author: string;
    year?: string;
    coverUrl?: string;
  }
): ParsedFullBookJson {
  const body = stripGutenbergBoilerplate(rawText);
  const rawBlocks = body
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  // Group into raw chapters by detecting chapter headings with substantial prose between them
  const rawSections: Array<{ title: string; paragraphs: string[] }> = [];
  let current: { title: string; paragraphs: string[] } | null = null;
  let preambleParas: string[] = [];

  for (const block of rawBlocks) {
    if (/^(?:Produced by|Transcribed by|E-text prepared by|Updated editions will replace)/i.test(block)) {
      continue;
    }
    if (/^CONTENTS\.?$/i.test(block.trim())) {
      continue;
    }
    if (looksLikeChapterHeading(block)) {
      const heading = cleanParagraph(block).replace(/\.$/, "").toUpperCase().slice(0, 72);
      // If previous section had 0 prose paragraphs, it was likely a Table of Contents line — replace it
      if (current && current.paragraphs.length === 0) {
        current = { title: heading, paragraphs: [] };
      } else {
        if (current && current.paragraphs.length > 0) {
          rawSections.push(current);
        }
        current = { title: heading, paragraphs: [] };
      }
      continue;
    }

    const cleaned = cleanParagraph(block);
    if (!cleaned || /^[*=~-]{3,}$/.test(cleaned)) continue;
    if (cleaned.length < 3 && !/[a-zA-Z0-9]/.test(cleaned)) continue;

    if (current) {
      current.paragraphs.push(cleaned);
    } else {
      preambleParas.push(cleaned);
    }
  }

  if (current && current.paragraphs.length > 0) {
    rawSections.push(current);
  }

  // Filter out tiny frontmatter stubs (e.g. a 1-line title echo) if real chapters exist
  let finalSections = rawSections.filter(
    (s) => s.paragraphs.reduce((acc, p) => acc + countWords(p), 0) >= 35
  );

  // If no chapter structure was detected (e.g. an essay or short story), build balanced ~1,800-word parts
  if (finalSections.length === 0) {
    const allParas = [
      ...preambleParas,
      ...rawSections.flatMap((s) => s.paragraphs),
    ].filter((p) => countWords(p) > 0);

    finalSections = [];
    let partParas: string[] = [];
    let partWords = 0;
    for (const p of allParas) {
      const wc = countWords(p);
      if (partParas.length > 0 && partWords + wc > 1800) {
        finalSections.push({
          title: `PART ${toRomanNumeral(finalSections.length + 1)}`,
          paragraphs: partParas,
        });
        partParas = [p];
        partWords = wc;
      } else {
        partParas.push(p);
        partWords += wc;
      }
    }
    if (partParas.length > 0) {
      finalSections.push({
        title:
          finalSections.length === 0
            ? "CHAPTER I"
            : `PART ${toRomanNumeral(finalSections.length + 1)}`,
        paragraphs: partParas,
      });
    }
  }

  // Guard against empty parse
  if (finalSections.length === 0) {
    finalSections = [
      {
        title: "CHAPTER I",
        paragraphs: [`${meta.title} by ${meta.author} (Project Gutenberg #${meta.gutenbergId}).`],
      },
    ];
  }

  // Cap pathological 400+ micro-section texts so browser rendering remains snappy
  if (finalSections.length > 150) {
    const merged: Array<{ title: string; paragraphs: string[] }> = [];
    const groupSize = Math.ceil(finalSections.length / 100);
    for (let i = 0; i < finalSections.length; i += groupSize) {
      const slice = finalSections.slice(i, i + groupSize);
      merged.push({
        title: slice[0].title,
        paragraphs: slice.flatMap((s) => s.paragraphs),
      });
    }
    finalSections = merged;
  }

  const safeCover = sanitizeGutenbergCoverUrl(meta.coverUrl);
  const sourceUrl = `https://www.gutenberg.org/ebooks/${meta.gutenbergId}`;
  const chapters: ParsedFullBookChapter[] = [];
  let totalPages = 0;
  let totalWords = 0;

  finalSections.forEach((sec, idx) => {
    const roman = toRomanNumeral(idx + 1);
    const pages = paginateParagraphs(sec.paragraphs);
    if (pages.length === 0) return;
    pages[0].isChapterStart = idx !== 0;

    const wordCount = sec.paragraphs.reduce((acc, p) => acc + countWords(p), 0);
    chapters.push({
      chapterNumber: idx + 1,
      roman,
      chapterTitle: sec.title,
      wordCount,
      illustration: safeCover
        ? {
            url: safeCover,
            sourceUrl,
            label: `CH. ${roman}`,
            title: `${meta.title} · Gutenberg #${meta.gutenbergId}`,
            alt: `Public-domain edition cover for ${meta.title} by ${meta.author}.`,
            attribution: `Project Gutenberg #${meta.gutenbergId} · Public domain`,
            blendMode: "normal",
            isChapterSpecific: true,
          }
        : undefined,
      pages,
    });
    totalPages += pages.length;
    totalWords += wordCount;
  });

  return {
    bookId: `gutenberg_${meta.gutenbergId}`,
    title: meta.title,
    author: meta.author,
    year: meta.year || "Public Domain",
    gutenbergId: meta.gutenbergId,
    sourceNote: `Unabridged public-domain text imported via Gutendex & Project Gutenberg #${meta.gutenbergId}.`,
    narratorVoiceName: "Kore",
    dialogueVoices: ["Orus", "Aoede"],
    totalChapters: chapters.length,
    continuationPages: totalPages,
    continuationWords: totalWords,
    chapters,
  };
}
