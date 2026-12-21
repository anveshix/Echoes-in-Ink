import type { Storybook } from "../types.ts";
import { expandFullBookPages, type FullBookJson } from "../utils/fullBook.ts";

/**
 * Registry mapping classic book IDs to their lazy-loaded unabridged public-domain JSON editions.
 */
export const FULL_BOOK_URLS: Record<string, string> = {
  "01_pride_and_prejudice": "./assets/books/pride_and_prejudice_full.json",
  "02_hound_of_the_baskervilles": "./assets/books/hound_of_the_baskervilles_full.json",
  "03_alice_in_wonderland": "./assets/books/alice_in_wonderland_full.json",
  "04_the_time_machine": "./assets/books/time_machine_full.json",
  "05_tom_sawyer": "./assets/books/tom_sawyer_full.json",
  "06_the_prophet": "./assets/books/the_prophet_full.json",
  "07_siddhartha": "./assets/books/siddhartha_full.json",
};

const CURATED_GUTENBERG_URLS: Record<number, { cacheKey: string; url: string }> = {
  2500: {
    cacheKey: "07_siddhartha",
    url: "./assets/books/siddhartha_full.json",
  },
};

const fullBookCache = new Map<string, FullBookJson>();
const inflightRequests = new Map<string, Promise<FullBookJson | null>>();

export function hasFullBookAvailable(
  bookId: string,
  gutenbergId?: number
): boolean {
  if (Object.prototype.hasOwnProperty.call(FULL_BOOK_URLS, bookId)) {
    return true;
  }
  return (
    typeof gutenbergId === "number" &&
    Number.isSafeInteger(gutenbergId) &&
    gutenbergId >= 1 &&
    gutenbergId <= 9_999_999
  );
}

function buildDynamicGutenbergBookUrl(baseBook: Storybook): string | null {
  const gid = baseBook.gutenbergId;
  if (
    typeof gid !== "number" ||
    !Number.isSafeInteger(gid) ||
    gid < 1 ||
    gid > 9_999_999
  ) {
    return null;
  }
  const params = new URLSearchParams();
  if (baseBook.title) params.set("title", baseBook.title.slice(0, 140));
  if (baseBook.author) params.set("author", baseBook.author.slice(0, 100));
  if (baseBook.year) params.set("year", baseBook.year.slice(0, 32));
  if (
    baseBook.coverImageUrl &&
    /^https:\/\/(www\.)?gutenberg\.org\//i.test(baseBook.coverImageUrl)
  ) {
    params.set("coverUrl", baseBook.coverImageUrl);
  }
  const qs = params.toString();
  return `/api/gutenberg/book/${gid}${qs ? `?${qs}` : ""}`;
}

async function fetchFullBookJson(
  cacheKey: string,
  url: string
): Promise<FullBookJson | null> {
  const cached = fullBookCache.get(cacheKey);
  if (cached) return cached;

  const inflight = inflightRequests.get(cacheKey);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const data = (await response.json()) as FullBookJson;
      if (!data || !Array.isArray(data.chapters) || data.chapters.length === 0) {
        return null;
      }
      fullBookCache.set(cacheKey, data);
      return data;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(cacheKey);
    }
  })();

  inflightRequests.set(cacheKey, promise);
  return promise;
}

/**
 * Lazily load and expand an unabridged edition onto a base Storybook object.
 * Supports both bundled classic JSON files and on-demand Project Gutenberg
 * editions imported from the Gutendex catalog.
 */
export async function loadExpandedStorybook(baseBook: Storybook): Promise<Storybook> {
  if (baseBook.isFullBookLoaded) return baseBook;

  const staticUrl = FULL_BOOK_URLS[baseBook.id];
  if (staticUrl) {
    const fullJson = await fetchFullBookJson(baseBook.id, staticUrl);
    if (!fullJson) return baseBook;
    return expandFullBookPages(baseBook, fullJson);
  }

  const curatedByGutenberg =
    typeof baseBook.gutenbergId === "number"
      ? CURATED_GUTENBERG_URLS[baseBook.gutenbergId]
      : undefined;
  if (curatedByGutenberg) {
    const fullJson = await fetchFullBookJson(
      curatedByGutenberg.cacheKey,
      curatedByGutenberg.url
    );
    if (fullJson) {
      return expandFullBookPages(baseBook, fullJson);
    }
  }

  const dynamicUrl = buildDynamicGutenbergBookUrl(baseBook);
  if (!dynamicUrl || !baseBook.gutenbergId) return baseBook;

  const fullJson = await fetchFullBookJson(`gutenberg-${baseBook.gutenbergId}`, dynamicUrl);
  if (!fullJson) return baseBook;

  return expandFullBookPages(baseBook, fullJson);
}
