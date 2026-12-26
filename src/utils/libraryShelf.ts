// Stage 3 (build) — fix R1: complete public-domain books (public/books/<id>/) on the shelf.
import type { Storybook } from "../types";
import { buildInitialShelfBooks, resolveShelfBookStorybook, type ShelfBook } from "../data/bookshelf";
import { libraryShelfBooks, loadLibraryBook } from "./bookLoader";

/** The classics plus every complete book built by tools/book-pipeline. */
export function initialShelfBooks(classics: Storybook[]): ShelfBook[] {
  const shelf = buildInitialShelfBooks(classics);
  const ids = new Set(shelf.map((b) => b.id));
  for (const b of libraryShelfBooks()) if (!ids.has(b.id)) shelf.push(b);
  return shelf;
}

/** What to open for a shelf book: a complete book loads page by page; others resolve as before. */
export async function openShelfBook(
  book: ShelfBook,
  library: Storybook[],
  load: (id: string) => Promise<Storybook> = (id) => loadLibraryBook(id),
): Promise<{ storybook: Storybook; titleCard: boolean }> {
  if (book.libraryBookId) return { storybook: await load(book.libraryBookId), titleCard: false };
  return {
    storybook: resolveShelfBookStorybook(book, library),
    titleCard: book.category === "classic" && Boolean(book.classicBookId),
  };
}
