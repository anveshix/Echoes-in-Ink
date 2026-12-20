import React, { useEffect, useState } from "react";
import {
  FLOCK_SHAPES,
  FLOCK_WORLD_LIST,
  type FlockShapeId,
  type FlockWorldId,
} from "../data/flockWorlds";
import { EchoesInInkMark } from "./EchoesInInkMark";
import { FlockCoverCanvas } from "./FlockCoverCanvas";

export interface FlockCoverPageProps {
  onOpenReader: () => void;
  bookCount: number;
  settleSignal?: number;
}

export function FlockCoverPage({
  onOpenReader,
  bookCount,
  settleSignal = 0,
}: FlockCoverPageProps) {
  const [headline, setHeadline] = useState("Echoes in Ink");
  const [worldId, setWorldId] = useState<FlockWorldId>("dusk");
  const [shapeId, setShapeId] = useState<FlockShapeId>("ribbon");
  const [isNight, setIsNight] = useState(false);
  const [isFlying, setIsFlying] = useState(false);
  const [flightMode, setFlightMode] = useState<"rest" | "fly" | "land">("rest");
  const [writePulse, setWritePulse] = useState(0);

  const displayHeadline = headline.trim() || "Echoes in Ink";
  const inAir = isFlying || flightMode === "fly";

  // Clicking the top brand mark gently lands the flock
  useEffect(() => {
    if (settleSignal > 0) {
      setIsFlying(false);
    }
  }, [settleSignal]);

  // Escape always lands the flock cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "Escape" && !isEditing && isFlying) {
        setIsFlying(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFlying]);

  const handleToggleFlight = () => {
    if (isFlying) {
      setIsFlying(false);
    } else {
      setIsFlying(true);
      // Mirror fly-your-imagination-in-flock: each flight gently flips day <-> night
      setIsNight((prev) => !prev);
    }
  };

  return (
    <section
      id="cover"
      className={`flock-left-panel ${isNight ? "is-night" : "is-day"} ${
        inAir ? "is-airborne" : ""
      }`}
      aria-label="Echoes in Ink Fly Your Imagination in Flock Cover"
    >
      {/* Full-bleed Sky, Stars, Moon, Rippled Water, SVG Ground & Real Ink Grain Flock */}
      <div className="flock-left-stage">
        <FlockCoverCanvas
          headline={displayHeadline}
          worldId={worldId}
          shapeId={shapeId}
          isNight={isNight}
          isFlying={isFlying}
          writePulse={writePulse}
          onModeChange={(m) => {
            setFlightMode(m);
            if (m === "rest") setIsFlying(false);
          }}
          onLightChange={setIsNight}
          onWorldChange={setWorldId}
          onShapeChange={setShapeId}
        />

        {/* Subtle Top Editorial Margin Bar */}
        <div className="flock-top-row" data-flock-control="true">
          <span className="flock-top-kicker">
            <EchoesInInkMark
              size={15}
              inkColor="currentColor"
              accentColor="#e9aa00"
            />
            <span>NO. 01 · ECHOES IN INK · {bookCount} VOLS</span>
          </span>

          {inAir ? (
            <button
              type="button"
              onClick={() => setIsFlying(false)}
              className="flock-land-pill"
            >
              Land (Esc)
            </button>
          ) : (
            <span className="flock-top-hint">
              FLY YOUR IMAGINATION
            </span>
          )}
        </div>

        {/* Live Editable HTML Layer (fades cleanly while its own ink grains fly) */}
        <div className="flock-page-overlay">
          <div className="flock-headline-wrap">
            <h1
              className="flock-headline"
              contentEditable="plaintext-only"
              suppressContentEditableWarning
              spellCheck={false}
              aria-label="Echoes in Ink editable headline"
              onInput={(e) => {
                const next = e.currentTarget.textContent || "";
                setHeadline(next.slice(0, 32));
                if (isFlying) setWritePulse((p) => p + 1);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
            >
              Echoes in Ink
            </h1>
          </div>

          <p className="flock-lead">
            Every letter here is real text and also a flock of ink grains. Press
            the button to lift the page into the sky, click the flock to scatter
            it, and land softly again.
          </p>

          <div className="flock-hero-actions" data-flock-control="true">
            <button
              type="button"
              onClick={handleToggleFlight}
              className="flock-fly-btn"
            >
              <span>{inAir ? "Land this page" : "Fly this page"}</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="square"
                aria-hidden="true"
                className="flock-fly-arrow"
              >
                <path
                  d={
                    inAir
                      ? "M5 5l13 13M18 8v10H8"
                      : "M5 19 18 6M8 5h11v11"
                  }
                />
              </svg>
            </button>

            <span className="flock-inline-hint">
              {inAir
                ? "Click sky to scatter · Type to write in sky"
                : "Click the headline to edit"}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Bottom Flock Ledger (aligned cleanly with left panel height) */}
      <div className="flock-left-ledger" data-flock-control="true">
        <div className="flock-ledger-row">
          <div className="flock-control-group">
            <label htmlFor="flock-world" className="flock-control-label">
              World
            </label>
            <select
              id="flock-world"
              value={worldId}
              onChange={(e) => setWorldId(e.target.value as FlockWorldId)}
              className="flock-select"
            >
              {FLOCK_WORLD_LIST.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flock-control-group">
            <label htmlFor="flock-shape" className="flock-control-label">
              Flock Shape
            </label>
            <select
              id="flock-shape"
              value={shapeId}
              onChange={(e) => setShapeId(e.target.value as FlockShapeId)}
              className="flock-select"
            >
              {FLOCK_SHAPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flock-control-group flock-light-group">
            <span className="flock-control-label">Light</span>
            <button
              type="button"
              onClick={() => setIsNight((prev) => !prev)}
              aria-pressed={isNight}
              className="flock-light-btn"
            >
              {isNight ? "Night" : "Day"}
            </button>
          </div>
        </div>

        <div className="flock-ledger-actions">
          <span className="flock-ledger-hint">
            8 worlds · 9 shapes · Esc to land
          </span>
          <div className="flock-ledger-btns">
            <button
              type="button"
              onClick={handleToggleFlight}
              className="flock-action-btn"
            >
              {inAir ? "Land flock" : "Fly flock"}
            </button>
            <button
              type="button"
              onClick={onOpenReader}
              className="flock-reader-btn"
            >
              Open Reader →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
