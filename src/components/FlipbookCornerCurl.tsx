import React from "react";
import type { FlipDirection } from "../utils/flipbook";

interface FlipbookCornerCurlProps {
  direction: FlipDirection;
  label: string;
  hintText?: string;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Tactile bottom-corner paper dog-ear button for turning flipbook pages.
 * Renders a resting curled triangle that gently lifts on hover/focus with a
 * realistic folded-paper underside highlight and cast shadow.
 */
export default function FlipbookCornerCurl({
  direction,
  label,
  hintText,
  disabled = false,
  onClick,
}: FlipbookCornerCurlProps) {
  const isNext = direction === "next";
  const badgeText = hintText ?? (isNext ? "Next" : "Prev");

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onClick();
      }}
      disabled={disabled}
      aria-label={label}
      title={label}
      data-testid={isNext ? "flip-corner-next" : "flip-corner-prev"}
      className={`flipbook-corner-btn ${isNext ? "is-next" : "is-prev"}`}
    >
      {/* Revealed underlying leaf hint shown as the corner lifts */}
      <span className="flipbook-corner-under" aria-hidden="true">
        <span className="flipbook-corner-hint">{badgeText}</span>
      </span>
      {/* Folded triangular paper flap with light/shadow gradient */}
      <span className="flipbook-corner-flap" aria-hidden="true" />
      {/* Subtle diagonal shadow cast by the curled corner */}
      <span className="flipbook-corner-shadow" aria-hidden="true" />
    </button>
  );
}
