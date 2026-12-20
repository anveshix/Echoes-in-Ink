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
};

const fullBookCache = new Map<string, FullBookJson>();
const inflightRequests = new Map<string, Promise<FullBookJson | null>>();

export function hasFullBookAvailable(bookId: string): boolean {
  return Object.prototype.hasOwnProperty.call(FULL_BOOK_URLS, bookId);
}

async function fetchFullBookJson(bookId: string): Promise<FullBookJson | null> {
  const url = FULL_BOOK_URLS[bookId];
  if (!url) return null;

  const cached = fullBookCache.get(bookId);
  if (cached) return cached;

  const inflight = inflightRequests.get(bookId);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const data = (await response.json()) as FullBookJson;
      if (!data || !Array.isArray(data.chapters) || data.chapters.length === 0) {
        return null;
      }
      fullBookCache.set(bookId, data);
      return data;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(bookId);
    }
  })();

  inflightRequests.set(bookId, promise);
  return promise;
}

/**
 * Lazily load and expand an unabridged edition onto a base Storybook object.
 * Falls back safely to `baseBook` if unavailable or offline.
 */
export async function loadExpandedStorybook(baseBook: Storybook): Promise<Storybook> {
  if (baseBook.isFullBookLoaded) return baseBook;
  if (!hasFullBookAvailable(baseBook.id)) return baseBook;

  const fullJson = await fetchFullBookJson(baseBook.id);
  if (!fullJson) return baseBook;

  return expandFullBookPages(baseBook, fullJson);
}
