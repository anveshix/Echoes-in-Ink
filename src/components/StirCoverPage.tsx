import React, { useEffect, useState } from "react";
import { EchoesInInkMark } from "./EchoesInInkMark";
import { StirInkCoverCanvas } from "./StirInkCoverCanvas";

const PIGMENT_SWATCHES = [
  { id: "prussian", label: "Prussian", hex: "#0f2463" },
  { id: "overprint", label: "Overprint", hex: "#0b5c45" },
  { id: "rose", label: "Rose", hex: "#a31c44" },
  { id: "viridian", label: "Viridian", hex: "#0a6452" },
  { id: "ochre", label: "Ochre", hex: "#b57b00" },
];

export interface StirCoverPageProps {
  onBrowseShelf: () => void;
  onOpenReader: () => void;
  onOpenCommission: () => void;
  onOpenAddBook: () => void;
  bookCount: number;
}

export function StirCoverPage({
  onBrowseShelf,
  onOpenReader,
  onOpenCommission,
  onOpenAddBook,
  bookCount,
}: StirCoverPageProps) {
  const [headline, setHeadline] = useState("Echoes in Ink");
  const [pigmentHex, setPigmentHex] = useState(PIGMENT_SWATCHES[0].hex);
  const [thickness, setThickness] = useState(0.52);
  const [settleTrigger, setSettleTrigger] = useState(0);
  const [stirred, setStirred] = useState(false);

  const displayHeadline = headline.trim() || "Echoes in Ink";

  const handleSettle = () => {
    setSettleTrigger((c) => c + 1);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "Escape" && !isEditing) {
        setSettleTrigger((c) => c + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section
      id="cover"
      className="stir-cover-shell"
      aria-label="Echoes in Ink Cover"
    >
      {/* 3-Zone Top Navigation Bar */}
      <header className="stir-topbar">
        <a
          href="#cover"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="stir-brand"
        >
          <EchoesInInkMark
            size={28}
            inkColor="#0f2463"
            accentColor="#e9aa00"
          />
          <span className="stir-brand-name">Echoes in Ink</span>
        </a>

        <nav className="stir-nav" aria-label="Primary navigation">
          <a
            href="#cover"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="stir-nav-link is-current"
          >
            Cover
          </a>
          <button
            type="button"
            onClick={onBrowseShelf}
            className="stir-nav-link"
          >
            Bookshelf
          </button>
          <button
            type="button"
            onClick={onOpenReader}
            className="stir-nav-link"
          >
            Reader
          </button>
          <button
            type="button"
            onClick={onOpenCommission}
            className="stir-nav-link"
          >
            Commission
          </button>
        </nav>

        <div className="stir-topbar-actions">
          <button
            type="button"
            onClick={onOpenAddBook}
            className="stir-add-btn"
          >
            + Add book
          </button>
        </div>
      </header>

      {/* Interactive Stir the Page Hero Canvas Stage */}
      <div
        className="stir-stage"
        style={{ "--stir-active-pigment": pigmentHex } as React.CSSProperties}
      >
        <StirInkCoverCanvas
          pigmentColor={pigmentHex}
          thickness={thickness}
          settleTrigger={settleTrigger}
          onInteract={() => setStirred(true)}
          onSettled={() => setStirred(false)}
        />

        {/* Editorial Margin Folio Index */}
        <div className="stir-margin-row" aria-hidden="true">
          <span>NO. 01 · PRINT &amp; VOICE EDITION</span>
          <span>
            {bookCount} VOLUMES SHELVED · DRAG TO STIR · TAP TO DROP
          </span>
        </div>

        {/* Center Overprint Headline Composition */}
        <div className="stir-composition">
          <div className="stir-sun-disc" aria-hidden="true" />

          <div className="stir-eyebrow">
            <EchoesInInkMark
              size={22}
              inkColor={pigmentHex}
              accentColor="#e9aa00"
            />
            <span>Illustrated Audiobooks · Future Skills Library</span>
          </div>

          <div className="stir-headline-wrap">
            <h1
              className="stir-headline stir-headline-base"
              style={{ color: pigmentHex }}
            >
              {displayHeadline}
            </h1>
            <span
              aria-hidden="true"
              className="stir-headline stir-headline-overprint"
              style={{ color: "#0b5c45" }}
            >
              {displayHeadline}
            </span>
          </div>

          <p className="stir-lead">
            Drag across the wet paper to stir live ink, then step down to the
            shelf where enduring future skills sit beside voiced classics.
          </p>

          <div className="stir-hero-ctas" data-stir-control="true">
            <button
              type="button"
              onClick={onBrowseShelf}
              className="stir-cta-primary"
            >
              Explore the bookshelf ↓
            </button>
            <button
              type="button"
              onClick={onOpenReader}
              className="stir-cta-secondary"
            >
              Open Reader →
            </button>
          </div>
        </div>

        {/* Print-Style Bottom Control Ledger */}
        <div className="stir-control-ledger" data-stir-control="true">
          <div className="stir-control-group">
            <span className="stir-control-label">Pigment</span>
            <div
              className="stir-swatch-row"
              role="radiogroup"
              aria-label="Ink pigment color"
            >
              {PIGMENT_SWATCHES.map((sw) => {
                const active = pigmentHex === sw.hex;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`${sw.label} ink`}
                    title={sw.label}
                    onClick={() => setPigmentHex(sw.hex)}
                    className={`stir-swatch ${active ? "is-active" : ""}`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="stir-control-group stir-gauge-group">
            <label htmlFor="thick" className="stir-control-label">
              Nib Gauge
            </label>
            <input
              id="thick"
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={thickness}
              onChange={(e) => setThickness(Number(e.target.value))}
              className="stir-ruled-range"
            />
          </div>

          <div className="stir-control-group stir-words-group">
            <label htmlFor="words" className="stir-control-label">
              Title Press
            </label>
            <input
              id="words"
              type="text"
              maxLength={24}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Type a new headline"
              className="stir-words-input"
            />
          </div>

          <div className="stir-control-group stir-settle-group">
            <button
              id="settle"
              type="button"
              onClick={handleSettle}
              className="stir-settle-btn"
              title="Rewind stirred ink (Esc)"
            >
              {stirred ? "Settle ink" : "Clear sheet"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
