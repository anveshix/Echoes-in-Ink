import type { DialogueLine, StoryPlate, Storybook, StorybookPage } from "../types.ts";

export interface FullBookPageJson {
  isChapterStart: boolean;
  illustration?: FullBookIllustrationJson;
  paragraphs: string[];
}

export interface FullBookIllustrationJson {
  url: string;
  sourceUrl?: string;
  label?: string;
  title?: string;
  alt?: string;
  attribution?: string;
  blendMode?: "multiply" | "normal";
  isChapterSpecific?: boolean;
}

export interface FullBookMusicJson {
  url: string;
  mood?: string;
  loop?: boolean;
  duckVolume?: number;
  attribution?: string;
  sourceUrl?: string;
  license?: string;
  sha256?: string;
}

export interface FullBookChapterJson {
  chapterNumber: number;
  roman: string;
  chapterTitle: string;
  wordCount: number;
  illustration?: FullBookIllustrationJson;
  pages: FullBookPageJson[];
}

export interface FullBookJson {
  bookId: string;
  title: string;
  author: string;
  year: string;
  gutenbergId: number;
  sourceNote?: string;
  narratorVoiceName?: string;
  dialogueVoices?: string[];
  music?: FullBookMusicJson;
  totalChapters: number;
  continuationPages: number;
  continuationWords: number;
  chapters: FullBookChapterJson[];
}

export interface ChapterIndexEntry {
  chapterTitle: string;
  startPageIdx: number;
  pageCount: number;
}

export const READING_PROGRESS_STORAGE_KEY = "echoes_in_ink_progress_v1";

/**
 * Determine whether a page should play the single mastered MP4 recording
 * (studio opening folios with defined startSec) or switch to live speechSynthesis.
 */
export function pageUsesStudioAudio(
  storybook: Pick<Storybook, "masterAudioUrl">,
  page: StorybookPage | undefined
): boolean {
  return Boolean(
    storybook.masterAudioUrl &&
      page &&
      !page.useSpeechNarration &&
      typeof page.startSec === "number"
  );
}

/**
 * Extract an ordered table of contents from the expanded book's pages,
 * grouping contiguous pages that share the same `chapterTitle`.
 */
export function buildChapterIndex(pages: StorybookPage[]): ChapterIndexEntry[] {
  const entries: ChapterIndexEntry[] = [];
  for (let idx = 0; idx < pages.length; idx++) {
    const title = (pages[idx]?.chapterTitle || "CHAPTER I").trim().toUpperCase();
    const prev = entries[entries.length - 1];
    if (prev && prev.chapterTitle === title) {
      prev.pageCount += 1;
    } else {
      entries.push({
        chapterTitle: title,
        startPageIdx: idx,
        pageCount: 1,
      });
    }
  }
  return entries;
}

function collectBasePlates(baseBook: Storybook): Array<{
  plates: StoryPlate[];
  imageCaption: string;
  illustrationPrompt: string;
  imageUrl?: string;
  dioramaUrl?: string;
}> {
  const collected: Array<{
    plates: StoryPlate[];
    imageCaption: string;
    illustrationPrompt: string;
    imageUrl?: string;
    dioramaUrl?: string;
  }> = [];

  for (const page of baseBook.pages) {
    if (page.plates && page.plates.length > 0) {
      collected.push({
        plates: page.plates,
        imageCaption: page.imageCaption,
        illustrationPrompt: page.illustrationPrompt,
        imageUrl: page.imageUrl,
        dioramaUrl: page.dioramaUrl,
      });
    }
  }
  return collected;
}

function buildParagraphLines(
  paragraphs: string[],
  chapterNumber: number,
  narratorVoiceName: string,
  narratorSpeaker: string,
  dialogueVoices: string[]
): DialogueLine[] {
  let quoteTurn = 0;
  return paragraphs.map((text, idx) => {
    const trimmed = text.trim();
    const isDialogue = /^[“"‘]/.test(trimmed);
    const voiceName = isDialogue
      ? dialogueVoices[quoteTurn++ % dialogueVoices.length] || narratorVoiceName
      : narratorVoiceName;

    return {
      speaker: isDialogue ? "Dialogue" : narratorSpeaker,
      speakerLabel: "",
      voiceRoleLabel: isDialogue ? "Character Dialogue" : "Literary Narration",
      isDialogue,
      voiceName,
      text: trimmed,
      plateIndex: 0,
      pauseAfterSeconds: idx === paragraphs.length - 1 ? 0.9 : 0.45,
      voiceStyle: `Chapter ${chapterNumber}`,
    };
  });
}

/**
 * Expand compact unabridged book JSON into full StorybookPage[] appended seamlessly
 * after the original studio-narrated opening folios.
 */
export function expandFullBookPages(
  baseBook: Storybook,
  fullBook: FullBookJson
): Storybook {
  const studioOpeningPages = baseBook.pages.filter(
    (p) => !p.useSpeechNarration
  );
  const plateSets = collectBasePlates(baseBook);
  const bookRoman = baseBook.roman || "I";
  const primaryNarrator = baseBook.characters?.find((c) => /narrat/i.test(c.role) || /narrat/i.test(c.name))
    || baseBook.characters?.[0];
  const narratorVoiceName = fullBook.narratorVoiceName || primaryNarrator?.voiceName || "Kore";
  const narratorSpeaker = primaryNarrator?.name || "Narrator";
  const dialogueVoices =
    fullBook.dialogueVoices && fullBook.dialogueVoices.length > 0
      ? fullBook.dialogueVoices
      : ["Aoede", "Charon"];

  const continuationPages: StorybookPage[] = [];
  let runningPageNumber = studioOpeningPages.length + 1;

  for (let chIdx = 0; chIdx < fullBook.chapters.length; chIdx++) {
    const chapter = fullBook.chapters[chIdx];
    const plateSet =
      plateSets.length > 0
        ? plateSets[chIdx % plateSets.length]
        : undefined;

    const buildArchivalPlate = (
      ill: FullBookIllustrationJson | undefined
    ): StoryPlate | null => {
      if (!ill?.url) return null;
      const defaultTitle = ill.isChapterSpecific
        ? `Hugh Thomson · 1894 · Ch. ${chapter.roman}`
        : `Hugh Thomson · 1894`;
      return {
        plateNumberRoman: chapter.roman,
        plateLabel:
          ill.label ||
          (ill.isChapterSpecific ? `CH. ${chapter.roman}` : `1894 PLATE`),
        title: ill.label && ill.title ? ill.title : defaultTitle,
        illustrationPrompt: ill.alt || chapter.chapterTitle,
        imageUrl: ill.url,
        sourceUrl: ill.sourceUrl,
        attribution: ill.attribution,
        isArchivalScan: true,
        blendMode: ill.blendMode,
      };
    };

    const chapterArchivalPlate = buildArchivalPlate(chapter.illustration);

    for (let pIdx = 0; pIdx < chapter.pages.length; pIdx++) {
      const compactPage = chapter.pages[pIdx];
      const hasPerPagePlate = Boolean(compactPage.illustration?.url);
      const pageArchivalPlate =
        buildArchivalPlate(compactPage.illustration) || chapterArchivalPlate;
      const isDedicatedScenePlate =
        hasPerPagePlate || Boolean(chapter.illustration?.isChapterSpecific);
      const fallbackPlates = (plateSet?.plates || []).filter(
        (pl) => pl.imageUrl && !pl.imageUrl.startsWith("data:image/svg+xml")
      );
      const pagePlates: StoryPlate[] | undefined = pageArchivalPlate
        ? isDedicatedScenePlate
          ? [pageArchivalPlate]
          : [pageArchivalPlate, ...fallbackPlates]
        : plateSet?.plates;
      const pageCaption = pageArchivalPlate
        ? pageArchivalPlate.title
        : plateSet?.imageCaption || `${baseBook.title} · ${chapter.chapterTitle}`;

      const dialogueLines = buildParagraphLines(
        compactPage.paragraphs,
        chapter.chapterNumber,
        narratorVoiceName,
        narratorSpeaker,
        dialogueVoices
      );
      const narrativeText = compactPage.paragraphs.join("\n\n");

      continuationPages.push({
        pageNumber: runningPageNumber,
        sceneIdx: chIdx,
        sceneLabel: chapter.chapterTitle,
        folioLabel: `FOLIO ${bookRoman}.${runningPageNumber}`,
        chapterTitle: chapter.chapterTitle,
        narrativeText,
        dialogueLines,
        plates: pagePlates,
        illustrationPrompt:
          pageArchivalPlate?.illustrationPrompt ||
          plateSet?.illustrationPrompt ||
          baseBook.coverImagePrompt,
        imageCaption: pageCaption,
        imageUrl:
          pageArchivalPlate?.imageUrl ||
          plateSet?.imageUrl ||
          baseBook.coverImageUrl,
        dioramaUrl: pageArchivalPlate ? undefined : plateSet?.dioramaUrl,
        isChapterStart: Boolean(compactPage.isChapterStart),
        useSpeechNarration: true,
        // Explicitly undefined so MP4 auto-timeline never seeks onto continuation pages
        startSec: undefined,
        endSec: undefined,
      });

      runningPageNumber += 1;
    }
  }

  return {
    ...baseBook,
    isFullBookLoaded: true,
    totalChapters: fullBook.totalChapters,
    backgroundMusicUrl: fullBook.music?.url || baseBook.backgroundMusicUrl,
    musicDuckVolume: fullBook.music?.duckVolume ?? baseBook.musicDuckVolume ?? 0.18,
    musicAttribution: fullBook.music?.attribution || baseBook.musicAttribution,
    pages: [...studioOpeningPages, ...continuationPages],
  };
}

/**
 * Load saved reading page index for a given book from localStorage safely.
 */
export function loadReadingProgress(bookId: string): number | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(READING_PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed?.[bookId];
    if (typeof val === "number" && Number.isInteger(val) && val >= 0) {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persist reading page index for a given book to localStorage safely.
 */
export function saveReadingProgress(bookId: string, pageIdx: number): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (!bookId || !Number.isInteger(pageIdx) || pageIdx < 0) return;
    const raw = window.localStorage.getItem(READING_PROGRESS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[bookId] = pageIdx;
    window.localStorage.setItem(READING_PROGRESS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}
