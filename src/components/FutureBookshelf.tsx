import React, { useEffect, useMemo, useState } from "react";
import {
  type AddShelfBookInput,
  SHELF_COVER_SWATCHES,
  SHELF_STATUS_LABELS,
  type ShelfBook,
  type ShelfFilter,
  type ShelfStatus,
  filterShelfBooks,
  formatStarString,
  getCoverSwatch,
  suggestCoverId,
} from "../data/bookshelf";
import { EchoesInInkMark } from "./EchoesInInkMark";
import { GutendexCatalogPanel } from "./GutendexCatalogPanel";

export type AddModalTab = "catalog" | "custom";

export interface FutureBookshelfProps {
  books: ShelfBook[];
  addModalOpen: boolean;
  addModalInitialTab?: AddModalTab;
  onOpenAddModal: (tab?: AddModalTab) => void;
  onCloseAddModal: () => void;
  onAddBook: (input: AddShelfBookInput) => void;
  onAddAndReadBook?: (input: AddShelfBookInput) => void;
  onUpdateBook: (
    bookId: string,
    patch: Partial<Pick<ShelfBook, "status" | "rating" | "review">>
  ) => void;
  onMoveBook: (bookId: string, direction: -1 | 1) => void;
  onRemoveBook: (bookId: string) => void;
  onOpenBookInReader: (book: ShelfBook) => void;
  compact?: boolean;
  onOpenCommission?: () => void;
  onOpenExport?: () => void;
}

const FILTER_TABS: Array<{ id: ShelfFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "classic", label: "Classics" },
  { id: "future-skill", label: "Added" },
  { id: "to-read", label: "To read" },
  { id: "reading", label: "Reading" },
  { id: "read", label: "Read" },
];

const STATUS_OPTIONS: ShelfStatus[] = ["to-read", "reading", "read"];

function StarPicker({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="shelf-star-picker" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange(value === star ? 0 : star)}
            aria-label={`Rate ${star} out of 5`}
            aria-pressed={active}
            className={`shelf-star-btn ${active ? "is-filled" : ""}`}
          >
            {active ? "★" : "☆"}
          </button>
        );
      })}
      <span className="shelf-star-caption">
        {value > 0 ? `${value} / 5` : "Unrated"}
      </span>
    </div>
  );
}

function getBookMonogram(title: string): string {
  const words = title
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(the|and|of|a|an|in)$/i.test(w));
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return title.trim().slice(0, 2).toUpperCase() || "EI";
}

function hashBookId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) >>> 0;
  }
  return h;
}

function getSpineHeightPx(pages: number, bookId: string, compact = false): number {
  const seed = hashBookId(bookId);
  if (compact) {
    const base = 116 + (seed % 18);
    const pageBonus = Math.min(16, Math.round(pages / 36));
    return Math.min(148, base + pageBonus);
  }
  const base = 188 + (seed % 28);
  const pageBonus = Math.min(26, Math.round(pages / 24));
  return Math.min(242, base + pageBonus);
}

function getSpineWidthPx(pages: number, compact = false): number {
  if (compact) {
    return Math.max(36, Math.min(48, 32 + Math.round(pages / 20)));
  }
  return Math.max(48, Math.min(68, 42 + Math.round(pages / 14)));
}

export function FutureBookshelf({
  books,
  addModalOpen,
  addModalInitialTab = "catalog",
  onOpenAddModal,
  onCloseAddModal,
  onAddBook,
  onAddAndReadBook,
  onUpdateBook,
  onMoveBook,
  onRemoveBook,
  onOpenBookInReader,
  compact = false,
  onOpenCommission,
  onOpenExport,
}: FutureBookshelfProps) {
  const [filter, setFilter] = useState<ShelfFilter>("all");
  const [arranging, setArranging] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [bindingMessage, setBindingMessage] = useState<string | null>(null);
  const [activeAddTab, setActiveAddTab] = useState<AddModalTab>(addModalInitialTab);

  useEffect(() => {
    if (addModalOpen) {
      setActiveAddTab(addModalInitialTab);
    }
  }, [addModalOpen, addModalInitialTab]);

  const existingGutenbergIds = useMemo(() => {
    const ids = new Set<number>();
    for (const b of books) {
      if (typeof b.gutenbergId === "number" && b.gutenbergId > 0) {
        ids.add(b.gutenbergId);
      }
    }
    return ids;
  }, [books]);

  // Add a book form state
  const [formTitle, setFormTitle] = useState("");
  const [formAuthor, setFormAuthor] = useState("");
  const [formPages, setFormPages] = useState("180");
  const [formCoverId, setFormCoverId] = useState<string>("");
  const [formStatus, setFormStatus] = useState<ShelfStatus>("to-read");
  const [formRating, setFormRating] = useState<number>(4);
  const [formReview, setFormReview] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const visibleBooks = useMemo(
    () => filterShelfBooks(books, filter),
    [books, filter]
  );

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) || null,
    [books, selectedBookId]
  );

  const suggestedCoverId = useMemo(
    () => suggestCoverId(formTitle, formAuthor),
    [formTitle, formAuthor]
  );

  const effectiveCoverId = formCoverId || suggestedCoverId;
  const effectiveSwatch = getCoverSwatch(effectiveCoverId);

  useEffect(() => {
    if (!bindingMessage) return;
    const t = window.setTimeout(() => setBindingMessage(null), 1600);
    return () => window.clearTimeout(t);
  }, [bindingMessage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (addModalOpen) onCloseAddModal();
        else if (selectedBookId) setSelectedBookId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addModalOpen, selectedBookId, onCloseAddModal]);

  const handleToggleArrange = () => {
    setArranging((prev) => {
      const next = !prev;
      if (next && filter !== "all") {
        setFilter("all");
      }
      return next;
    });
  };

  const resetAddForm = () => {
    setFormTitle("");
    setFormAuthor("");
    setFormPages("180");
    setFormCoverId("");
    setFormStatus("to-read");
    setFormRating(4);
    setFormReview("");
    setFormError(null);
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError("Please enter a book title.");
      return;
    }
    setFormError(null);
    onAddBook({
      title: formTitle.trim(),
      author: formAuthor.trim() || "Unknown Author",
      pages: Number(formPages) || 160,
      coverId: effectiveCoverId,
      status: formStatus,
      rating: formRating,
      review: formReview.trim(),
    });
    setBindingMessage("Binding your books…");
    resetAddForm();
    onCloseAddModal();
    setFilter("all");
  };

  const handleMove = (bookId: string, dir: -1 | 1) => {
    onMoveBook(bookId, dir);
    setBindingMessage("Arranging your shelf…");
  };

  const handleRemove = (bookId: string) => {
    onRemoveBook(bookId);
    setSelectedBookId(null);
  };

  const filterCounts = useMemo(() => {
    return {
      all: books.length,
      classic: filterShelfBooks(books, "classic").length,
      "future-skill": filterShelfBooks(books, "future-skill").length,
      "to-read": filterShelfBooks(books, "to-read").length,
      reading: filterShelfBooks(books, "reading").length,
      read: filterShelfBooks(books, "read").length,
    };
  }, [books]);

  return (
    <section
      id="bookshelf"
      className={`shelf-section ${compact ? "is-compact" : ""}`}
      aria-label="Echoes in Ink Bookshelf"
    >
      <div className="shelf-inner">
        {/* Section Masthead */}
        <div className="shelf-masthead">
          <div className="shelf-masthead-copy">
            <div className="shelf-kicker">
              <EchoesInInkMark
                size={compact ? 16 : 18}
                inkColor="#0f2463"
                accentColor="#e9aa00"
              />
              <span>Classic Audiobooks · Illustrated Editions</span>
            </div>
            <h2 className="shelf-heading">The Bookshelf</h2>
            {!compact && (
              <p className="shelf-subheading">
                The original illustrated multi-voice classic library. Select any
                volume to read notes, rate, or open directly in the flipbook
                reader.
              </p>
            )}
          </div>

          <div className="shelf-masthead-actions">
            <button
              type="button"
              onClick={() => onOpenAddModal("catalog")}
              className="shelf-action-btn"
              data-testid="open-gutendex-catalog"
            >
              {compact ? "Catalog" : "Browse Catalog"}
            </button>
            <button
              type="button"
              onClick={handleToggleArrange}
              aria-pressed={arranging}
              className={`shelf-action-btn ${arranging ? "is-active" : ""}`}
            >
              {arranging ? "Done" : compact ? "Arrange" : "Arrange the shelf"}
            </button>
            <button
              type="button"
              onClick={() => {
                resetAddForm();
                onOpenAddModal("custom");
              }}
              className="shelf-primary-btn"
            >
              {compact ? "+ Add" : "+ Add a book"}
            </button>
          </div>
        </div>

        {/* Filter Segmented Bar + Transient Binding Message */}
        <div className="shelf-toolbar">
          <div
            className="shelf-filter-group"
            role="tablist"
            aria-label="Filter books on shelf"
          >
            {FILTER_TABS.filter(
              (tab) => tab.id !== "future-skill" || filterCounts["future-skill"] > 0
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`shelf-filter-tab ${active ? "is-active" : ""}`}
                >
                  {tab.label}
                  <span className="shelf-filter-count">
                    {filterCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          {bindingMessage && (
            <span className="shelf-binding-note" role="status" aria-live="polite">
              {bindingMessage}
            </span>
          )}
        </div>

        {/* Empty State */}
        {visibleBooks.length === 0 ? (
          <div className="shelf-empty-state">
            <EchoesInInkMark
              size={34}
              inkColor="#0f2463"
              accentColor="#e9aa00"
            />
            <p className="shelf-empty-title">
              {books.length === 0
                ? "No books yet. Press + to add one."
                : "No volumes match this shelf view."}
            </p>
            <div className="shelf-empty-actions">
              {books.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="shelf-action-btn"
                >
                  Show all books
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenAddModal("catalog")}
                className="shelf-action-btn"
              >
                Browse Public Domain Catalog
              </button>
              <button
                type="button"
                onClick={() => {
                  resetAddForm();
                  onOpenAddModal("custom");
                }}
                className="shelf-primary-btn"
              >
                + Add a book
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Physical Standing Cloth-Bound Spines Ledge */}
            <div className="shelf-case" aria-label="Standing book spines">
              <div className="shelf-spines-track">
                {visibleBooks.map((book, idx) => {
                  const swatch = getCoverSwatch(book.coverId);
                  const height = getSpineHeightPx(book.pages, book.id, compact);
                  const width = getSpineWidthPx(book.pages, compact);
                  const isSelected = selectedBookId === book.id;
                  return (
                    <button
                      key={book.id}
                      type="button"
                      data-book-id={book.id}
                      data-book-category={book.category}
                      onClick={() => setSelectedBookId(book.id)}
                      className={`shelf-spine ${isSelected ? "is-selected" : ""}`}
                      style={
                        {
                          width: `${width}px`,
                          height: `${height}px`,
                          background: `linear-gradient(90deg, ${swatch.spine} 0%, ${swatch.cloth} 28%, ${swatch.cloth} 78%, ${swatch.spine} 100%)`,
                          color: swatch.ink,
                          "--spine-foil": swatch.foil,
                        } as React.CSSProperties
                      }
                      aria-label={`Inspect ${book.title} by ${book.author}`}
                      title={`${book.title} — ${book.author}`}
                    >
                      <span className="shelf-spine-band shelf-spine-band-top" />
                      <span className="shelf-spine-title">{book.title}</span>
                      <span className="shelf-spine-index">
                        {book.numberLabel || `${idx + 1}`}
                      </span>
                      <span className="shelf-spine-band shelf-spine-band-bottom" />
                    </button>
                  );
                })}
              </div>
              <div className="shelf-ledge" aria-hidden="true" />
            </div>

            {/* Editorial Catalog Cards Grid */}
            <div className="shelf-grid">
              {visibleBooks.map((book, idx) => {
                const swatch = getCoverSwatch(book.coverId);
                const fullIndex = books.findIndex((b) => b.id === book.id);
                const isFirst = fullIndex <= 0;
                const isLast = fullIndex >= books.length - 1;
                const durabilityStars = formatStarString(
                  book.durability || book.rating || 4
                );
                const monogram = getBookMonogram(book.title);

                return (
                  <article
                    key={book.id}
                    data-book-id={book.id}
                    data-book-category={book.category}
                    className={`shelf-card ${
                      selectedBookId === book.id ? "is-selected" : ""
                    }`}
                  >
                    <button
                      type="button"
                      data-book-id={book.id}
                      onClick={() => setSelectedBookId(book.id)}
                      aria-label={`Inspect ${book.title} by ${book.author}`}
                      className="shelf-card-hit"
                    >
                      {/* Hardcover Front Plate Preview */}
                      <div
                        className="shelf-cover-plate"
                        style={{
                          backgroundColor: swatch.cloth,
                          color: swatch.ink,
                          borderLeft: `6px solid ${swatch.spine}`,
                        }}
                      >
                        <div
                          className="shelf-cover-frame"
                          style={{ borderColor: swatch.foil }}
                        >
                          <span
                            className="shelf-cover-num"
                            style={{ color: swatch.foil }}
                          >
                            {book.numberLabel || `NO. ${idx + 1}`}
                          </span>
                          <span className="shelf-cover-monogram">
                            {monogram}
                          </span>
                          <span className="shelf-cover-author">
                            {book.author}
                          </span>
                        </div>
                      </div>

                      {/* Zero-Pill Editorial Metadata */}
                      <div className="shelf-card-body">
                        <div className="shelf-card-meta">
                          <span>
                            {book.tier || "Library Edition"}
                            {book.numberLabel ? ` · ${book.numberLabel}` : ""}
                          </span>
                          <span>·</span>
                          <span>{SHELF_STATUS_LABELS[book.status]}</span>
                        </div>

                        <h3 className="shelf-card-title">{book.title}</h3>

                        <div className="shelf-card-evidence">
                          <span>{book.evidence || `${book.pages} pages`}</span>
                          {book.category === "classic" ? (
                            <span>{book.pages} pp</span>
                          ) : (
                            <span
                              aria-label={`Durability ${book.durability || 4} out of 5`}
                            >
                              Durability {durabilityStars}
                            </span>
                          )}
                        </div>

                        <p className="shelf-card-summary">{book.summary}</p>
                      </div>
                    </button>

                    <div className="shelf-card-footer">
                      <span className="shelf-card-rating">
                        {book.rating > 0
                          ? formatStarString(book.rating)
                          : "Unrated"}
                      </span>

                      <div className="shelf-card-actions">
                        {arranging && filter === "all" ? (
                          <div className="shelf-arrange-controls">
                            <button
                              type="button"
                              onClick={() => handleMove(book.id, -1)}
                              disabled={isFirst}
                              aria-label={`Move ${book.title} earlier`}
                              className="shelf-move-btn"
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMove(book.id, 1)}
                              disabled={isLast}
                              aria-label={`Move ${book.title} later`}
                              className="shelf-move-btn"
                            >
                              →
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-book-id={book.id}
                            aria-label={`Read and listen to ${book.title}`}
                            onClick={() => onOpenBookInReader(book)}
                            className="shelf-open-link"
                          >
                            Read &amp; Listen →
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {compact && (onOpenCommission || onOpenExport) && (
          <div className="shelf-compact-footer">
            {onOpenCommission && (
              <button
                type="button"
                onClick={onOpenCommission}
                className="shelf-compact-foot-link is-accent"
              >
                Commission Book VIII →
              </button>
            )}
            {onOpenExport && (
              <button
                type="button"
                onClick={onOpenExport}
                className="shelf-compact-foot-link"
              >
                Export Studio (EPUB3 · MP4)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Volume Inspector Modal */}
      {selectedBook && (
        <div
          className="shelf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="shelf-inspector-title"
          onClick={() => setSelectedBookId(null)}
        >
          <div
            className="shelf-modal-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shelf-modal-head">
              <div>
                <div className="shelf-modal-kicker">
                  {selectedBook.tier || "Library Edition"}
                  {selectedBook.numberLabel
                    ? ` · ${selectedBook.numberLabel}`
                    : ""}
                  {selectedBook.year ? ` · ${selectedBook.year}` : ""}
                </div>
                <h3 id="shelf-inspector-title" className="shelf-modal-title">
                  {selectedBook.title}
                </h3>
                <p className="shelf-modal-author">
                  {selectedBook.author} · {selectedBook.pages} pages
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBookId(null)}
                className="shelf-close-btn"
                aria-label="Close volume details"
              >
                ×
              </button>
            </div>

            <div className="shelf-inspector-body">
              <div
                className="shelf-inspector-cover"
                style={{
                  backgroundColor: getCoverSwatch(selectedBook.coverId).cloth,
                  color: getCoverSwatch(selectedBook.coverId).ink,
                  borderLeft: `8px solid ${getCoverSwatch(selectedBook.coverId).spine}`,
                }}
              >
                <div
                  className="shelf-cover-frame"
                  style={{
                    borderColor: getCoverSwatch(selectedBook.coverId).foil,
                  }}
                >
                  <EchoesInInkMark
                    size={28}
                    inkColor={getCoverSwatch(selectedBook.coverId).ink}
                    accentColor={getCoverSwatch(selectedBook.coverId).foil}
                  />
                  <span className="shelf-inspector-cover-title">
                    {selectedBook.title}
                  </span>
                  <span className="shelf-cover-author">
                    {selectedBook.author}
                  </span>
                </div>
              </div>

              <div className="shelf-inspector-fields">
                <p className="shelf-inspector-summary">
                  {selectedBook.summary}
                </p>

                <div className="shelf-inspector-facts">
                  <span>
                    {selectedBook.evidence || "Shelf volume"}
                  </span>
                  <span>
                    Durability{" "}
                    {formatStarString(
                      selectedBook.durability || selectedBook.rating || 4
                    )}
                  </span>
                </div>

                <div className="shelf-field">
                  <span className="shelf-field-label">Status</span>
                  <div
                    className="shelf-status-group"
                    role="radiogroup"
                    aria-label="Reading status"
                  >
                    {STATUS_OPTIONS.map((status) => {
                      const active = selectedBook.status === status;
                      return (
                        <button
                          key={status}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            onUpdateBook(selectedBook.id, { status })
                          }
                          className={`shelf-status-btn ${
                            active ? "is-active" : ""
                          }`}
                        >
                          {SHELF_STATUS_LABELS[status]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="shelf-field">
                  <span className="shelf-field-label">Your rating</span>
                  <StarPicker
                    value={selectedBook.rating}
                    onChange={(rating) =>
                      onUpdateBook(selectedBook.id, { rating })
                    }
                    label="Your rating"
                  />
                </div>

                <div className="shelf-field">
                  <label
                    htmlFor="inspector-review"
                    className="shelf-field-label"
                  >
                    Review
                  </label>
                  <textarea
                    id="inspector-review"
                    rows={3}
                    maxLength={600}
                    value={selectedBook.review}
                    onChange={(e) =>
                      onUpdateBook(selectedBook.id, { review: e.target.value })
                    }
                    placeholder="Leave a margin note or reflection on this volume…"
                    className="shelf-textarea"
                  />
                </div>
              </div>
            </div>

            <div className="shelf-modal-foot">
              <div>
                {selectedBook.category === "custom" && (
                  <button
                    type="button"
                    onClick={() => handleRemove(selectedBook.id)}
                    className="shelf-danger-link"
                  >
                    Remove from shelf
                  </button>
                )}
              </div>
              <div className="shelf-modal-foot-right">
                <button
                  type="button"
                  onClick={() => setSelectedBookId(null)}
                  className="shelf-action-btn"
                >
                  Close
                </button>
                <button
                  type="button"
                  data-book-id={selectedBook.id}
                  aria-label={`Read and listen to ${selectedBook.title} in folio reader`}
                  onClick={() => {
                    const target = selectedBook;
                    setSelectedBookId(null);
                    onOpenBookInReader(target);
                  }}
                  className="shelf-primary-btn"
                >
                  Read &amp; Listen in Folio →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* + Add a Book & Public Domain Catalog Modal */}
      {addModalOpen && (
        <div
          className="shelf-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-book-title"
          onClick={onCloseAddModal}
        >
          <div
            className={`shelf-modal-panel ${
              activeAddTab === "catalog" ? "shelf-catalog-modal" : "shelf-add-modal"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shelf-modal-head">
              <div>
                <div className="shelf-modal-kicker">
                  {activeAddTab === "catalog"
                    ? "Project Gutenberg · Gutendex Public Domain Archive"
                    : "Echoes in Ink · Personal Shelf"}
                </div>
                <h3 id="add-book-title" className="shelf-modal-title">
                  {activeAddTab === "catalog"
                    ? "Public Domain Catalog"
                    : "Add a book"}
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseAddModal}
                className="shelf-close-btn"
                aria-label="Close add a book modal"
              >
                ×
              </button>
            </div>

            {/* Segmented Mode Switcher: Public Domain Catalog vs Custom Entry */}
            <div
              className="gutendex-mode-tabs"
              role="tablist"
              aria-label="Add book source"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeAddTab === "catalog"}
                onClick={() => setActiveAddTab("catalog")}
                className={`gutendex-mode-tab ${
                  activeAddTab === "catalog" ? "is-active" : ""
                }`}
              >
                Public Domain Catalog
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeAddTab === "custom"}
                onClick={() => setActiveAddTab("custom")}
                className={`gutendex-mode-tab ${
                  activeAddTab === "custom" ? "is-active" : ""
                }`}
              >
                Custom Book
              </button>
            </div>

            {activeAddTab === "catalog" ? (
              <GutendexCatalogPanel
                existingGutenbergIds={existingGutenbergIds}
                onAddBook={(input) => {
                  onAddBook(input);
                  setBindingMessage("Added to your shelf…");
                  setFilter("all");
                }}
                onAddAndReadBook={onAddAndReadBook}
                onClose={onCloseAddModal}
              />
            ) : (
            <form onSubmit={handleSubmitAdd}>

            <div className="shelf-add-grid">
              <div className="shelf-field">
                <label htmlFor="book-title" className="shelf-field-label">
                  Title
                </label>
                <input
                  id="book-title"
                  type="text"
                  required
                  maxLength={120}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Research Craft & Citation"
                  className="shelf-input"
                  autoFocus
                />
              </div>

              <div className="shelf-add-two">
                <div className="shelf-field">
                  <label htmlFor="book-author" className="shelf-field-label">
                    Author
                  </label>
                  <input
                    id="book-author"
                    type="text"
                    maxLength={80}
                    value={formAuthor}
                    onChange={(e) => setFormAuthor(e.target.value)}
                    placeholder="Author or press"
                    className="shelf-input"
                  />
                </div>
                <div className="shelf-field">
                  <label htmlFor="book-pages" className="shelf-field-label">
                    Pages
                  </label>
                  <input
                    id="book-pages"
                    type="number"
                    min={1}
                    max={5000}
                    value={formPages}
                    onChange={(e) => setFormPages(e.target.value)}
                    className="shelf-input"
                  />
                </div>
              </div>

              <div className="shelf-field">
                <span className="shelf-field-label">
                  Cover · Suggested: {getCoverSwatch(suggestedCoverId).label}
                </span>
                <div className="shelf-cover-picker">
                  <div
                    className="shelf-suggested-preview"
                    style={{
                      backgroundColor: effectiveSwatch.cloth,
                      borderLeft: `6px solid ${effectiveSwatch.spine}`,
                      color: effectiveSwatch.ink,
                    }}
                  >
                    <span style={{ color: effectiveSwatch.foil }}>
                      {formCoverId ? "Selected" : "Suggested"}
                    </span>
                    <strong>{formTitle.trim() || "Untitled Volume"}</strong>
                  </div>
                  <div className="shelf-cover-swatches">
                    {SHELF_COVER_SWATCHES.map((sw) => {
                      const active = effectiveCoverId === sw.id;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setFormCoverId(sw.id)}
                          aria-label={`Choose ${sw.label} cover`}
                          aria-pressed={active}
                          title={sw.label}
                          className={`shelf-cover-swatch ${
                            active ? "is-active" : ""
                          }`}
                          style={{ backgroundColor: sw.cloth }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="shelf-field">
                <span className="shelf-field-label">Status</span>
                <div
                  className="shelf-status-group"
                  role="radiogroup"
                  aria-label="New book reading status"
                >
                  {STATUS_OPTIONS.map((status) => {
                    const active = formStatus === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFormStatus(status)}
                        className={`shelf-status-btn ${
                          active ? "is-active" : ""
                        }`}
                      >
                        {SHELF_STATUS_LABELS[status]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="shelf-field">
                <span className="shelf-field-label">Your rating</span>
                <StarPicker
                  value={formRating}
                  onChange={setFormRating}
                  label="New book rating"
                />
              </div>

              <div className="shelf-field">
                <label htmlFor="book-review" className="shelf-field-label">
                  Review
                </label>
                <textarea
                  id="book-review"
                  rows={3}
                  maxLength={600}
                  value={formReview}
                  onChange={(e) => setFormReview(e.target.value)}
                  placeholder="Why this book belongs on your shelf…"
                  className="shelf-textarea"
                />
              </div>

              {formError && (
                <p className="shelf-form-error" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <div className="shelf-modal-foot">
              <span className="shelf-foot-hint">Saved locally on this device</span>
              <div className="shelf-modal-foot-right">
                <button
                  type="button"
                  onClick={onCloseAddModal}
                  className="shelf-action-btn"
                >
                  Cancel
                </button>
                <button type="submit" className="shelf-primary-btn">
                  Bind to shelf
                </button>
              </div>
            </div>
            </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
