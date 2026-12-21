import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  type AddShelfBookInput,
  getCoverSwatch,
  suggestCoverId,
} from "../data/bookshelf";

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

interface GutendexCatalogResponse {
  source: "gutendex" | "curated";
  count: number;
  page: number;
  hasNext: boolean;
  hasPrev: boolean;
  notice?: string;
  results: GutendexCatalogBook[];
}

export interface GutendexCatalogPanelProps {
  existingGutenbergIds: Set<number>;
  onAddBook: (input: AddShelfBookInput) => void;
  onAddAndReadBook?: (input: AddShelfBookInput) => void;
  onClose: () => void;
}

const CATALOG_TOPICS: Array<{ id: string; label: string }> = [
  { id: "", label: "Popular" },
  { id: "fiction", label: "Fiction" },
  { id: "philosophy", label: "Philosophy" },
  { id: "adventure", label: "Adventure" },
  { id: "mystery", label: "Mystery" },
  { id: "science fiction", label: "Sci-Fi" },
  { id: "poetry", label: "Poetry" },
  { id: "history", label: "History" },
];

function formatDownloads(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return "";
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k downloads`;
  }
  return `${count} downloads`;
}

function getBookMonogram(title: string): string {
  const words = title
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(the|and|of|a|an|in)$/i.test(w));
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return title.trim().slice(0, 2).toUpperCase() || "PG";
}

function buildShelfInputFromCatalog(book: GutendexCatalogBook): AddShelfBookInput {
  const coverId = suggestCoverId(book.title, book.author);
  const subjectSnippet = (book.subjects || []).slice(0, 2).join(" · ");
  const summary = subjectSnippet
    ? `${subjectSnippet} — Public-domain edition from Project Gutenberg (#${book.gutenbergId}).`
    : `Complete unabridged public-domain edition by ${book.author} via Project Gutenberg (#${book.gutenbergId}).`;

  return {
    title: book.title,
    author: book.author,
    pages: 240,
    coverId,
    status: "to-read",
    rating: 0,
    summary: summary.slice(0, 220),
    gutenbergId: book.gutenbergId,
    coverImageUrl: book.coverUrl,
    year: book.year || "Public Domain",
    tier: "Public Domain · Gutenberg",
  };
}

function CatalogCoverThumb({ book }: { book: GutendexCatalogBook }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const swatch = getCoverSwatch(suggestCoverId(book.title, book.author));
  const showImage = Boolean(book.coverUrl && !imgFailed);

  return (
    <div
      className="gutendex-cover-wrap"
      style={{
        backgroundColor: swatch.cloth,
        color: swatch.ink,
        borderLeft: `4px solid ${swatch.spine}`,
      }}
    >
      <div className="gutendex-cover-fallback" aria-hidden="true">
        <span className="gutendex-cover-mono" style={{ color: swatch.foil }}>
          {getBookMonogram(book.title)}
        </span>
        <span className="gutendex-cover-id">#{book.gutenbergId}</span>
      </div>
      {showImage && (
        <img
          src={book.coverUrl}
          alt={`Cover of ${book.title}`}
          referrerPolicy="no-referrer"
          className={`gutendex-cover-img ${imgLoaded ? "is-loaded" : ""}`}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
        />
      )}
    </div>
  );
}

export function GutendexCatalogPanel({
  existingGutenbergIds,
  onAddBook,
  onAddAndReadBook,
  onClose,
}: GutendexCatalogPanelProps) {
  const [searchInput, setSearchInput] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<GutendexCatalogResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justAddedId, setJustAddedId] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const loadCatalog = useCallback(
    async (opts: { search: string; topic: string; page: number }) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMsg(null);

      try {
        const params = new URLSearchParams();
        params.set("languages", "en");
        params.set("page", String(opts.page));
        if (opts.search.trim()) params.set("search", opts.search.trim());
        if (opts.topic.trim()) params.set("topic", opts.topic.trim());

        const res = await fetch(`/api/gutenberg/catalog?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Catalog returned ${res.status}`);
        }
        const json = (await res.json()) as GutendexCatalogResponse;
        if (!controller.signal.aborted) {
          setData(json);
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setErrorMsg("Unable to reach the public-domain catalog right now.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    loadCatalog({ search: submittedSearch, topic, page });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [submittedSearch, topic, page, loadCatalog]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSubmittedSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSubmittedSearch("");
    setPage(1);
  };

  const handleTopicSelect = (nextTopic: string) => {
    setTopic(nextTopic);
    setPage(1);
  };

  const handleAddClick = (book: GutendexCatalogBook) => {
    onAddBook(buildShelfInputFromCatalog(book));
    setJustAddedId(book.gutenbergId);
  };

  const handleReadNowClick = (book: GutendexCatalogBook) => {
    const input = buildShelfInputFromCatalog(book);
    if (onAddAndReadBook) {
      onAddAndReadBook(input);
    } else {
      onAddBook(input);
      onClose();
    }
  };

  const results = data?.results || [];

  return (
    <div className="gutendex-panel">
      {/* Search Bar */}
      <form
        className="gutendex-search-form"
        onSubmit={handleSearchSubmit}
        role="search"
        aria-label="Search Project Gutenberg public-domain catalog"
      >
        <div className="gutendex-search-input-wrap">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title or author (e.g. Frankenstein, Marcus Aurelius, Jane Eyre)…"
            className="shelf-input gutendex-search-input"
            aria-label="Search public-domain books"
            maxLength={120}
            autoFocus
          />
          {searchInput && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="gutendex-clear-btn"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
        <button
          type="submit"
          className="shelf-primary-btn gutendex-search-submit"
          disabled={isLoading}
        >
          Search
        </button>
      </form>

      {/* Topic Filter Strip */}
      <div
        className="gutendex-topics"
        role="tablist"
        aria-label="Browse public-domain topics"
      >
        {CATALOG_TOPICS.map((item) => {
          const active = topic === item.id;
          return (
            <button
              key={item.id || "popular"}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTopicSelect(item.id)}
              className={`gutendex-topic-btn ${active ? "is-active" : ""}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Curated Fallback Notice (non-blocking) */}
      {data?.notice && !isLoading && (
        <div className="gutendex-notice" role="status">
          <span>{data.notice}</span>
          <button
            type="button"
            onClick={() => loadCatalog({ search: submittedSearch, topic, page })}
            className="gutendex-retry-link"
          >
            Retry live search
          </button>
        </div>
      )}

      {/* Results Area */}
      <div className="gutendex-results-region" aria-live="polite">
        {isLoading ? (
          <div className="gutendex-loading">
            <span className="gutendex-loading-text">
              Browsing Project Gutenberg catalog…
            </span>
          </div>
        ) : errorMsg ? (
          <div className="gutendex-empty">
            <p>{errorMsg}</p>
            <button
              type="button"
              onClick={() => loadCatalog({ search: submittedSearch, topic, page })}
              className="shelf-action-btn"
            >
              Try again
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="gutendex-empty">
            <p>
              No copyright-free English editions matched{" "}
              <strong>“{submittedSearch || topic}”</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSubmittedSearch("");
                setTopic("");
                setPage(1);
              }}
              className="shelf-action-btn"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="gutendex-list">
            {results.map((book) => {
              const onShelf =
                existingGutenbergIds.has(book.gutenbergId) ||
                justAddedId === book.gutenbergId;
              const downloads = formatDownloads(book.downloadCount);
              const primarySubject = book.subjects?.[0]
                ? book.subjects[0].split(" -- ")[0]
                : "";

              return (
                <li
                  key={book.gutenbergId}
                  data-gutenberg-id={book.gutenbergId}
                  className="gutendex-row"
                >
                  <CatalogCoverThumb book={book} />

                  <div className="gutendex-row-body">
                    <h4 className="gutendex-row-title">{book.title}</h4>
                    <div className="gutendex-row-author">{book.author}</div>
                    <div className="gutendex-row-meta">
                      <span>PG #{book.gutenbergId}</span>
                      {downloads && (
                        <>
                          <span>·</span>
                          <span>{downloads}</span>
                        </>
                      )}
                      {primarySubject && (
                        <>
                          <span>·</span>
                          <span className="gutendex-row-subject">
                            {primarySubject}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="gutendex-row-actions">
                    <button
                      type="button"
                      onClick={() => handleAddClick(book)}
                      disabled={onShelf}
                      aria-label={
                        onShelf
                          ? `${book.title} is already on your shelf`
                          : `Add ${book.title} to your shelf`
                      }
                      className={`shelf-action-btn gutendex-add-btn ${
                        onShelf ? "is-added" : ""
                      }`}
                    >
                      {onShelf ? "On Shelf ✓" : "+ Add"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReadNowClick(book)}
                      aria-label={`Read ${book.title} now in folio reader`}
                      className="shelf-primary-btn gutendex-read-btn"
                    >
                      Read →
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pagination & Source Footer */}
      <div className="shelf-modal-foot gutendex-footer">
        <span className="shelf-foot-hint gutendex-count">
          {data
            ? `${data.count.toLocaleString()} public-domain ${
                data.source === "curated" ? "curated " : ""
              }editions · Project Gutenberg via Gutendex`
            : "Project Gutenberg public-domain archive"}
        </span>

        <div className="shelf-modal-foot-right">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={isLoading || !data?.hasPrev || page <= 1}
            className="shelf-action-btn gutendex-page-btn"
          >
            ← Prev
          </button>
          <span className="gutendex-page-indicator">Page {page}</span>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={isLoading || !data?.hasNext}
            className="shelf-action-btn gutendex-page-btn"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
