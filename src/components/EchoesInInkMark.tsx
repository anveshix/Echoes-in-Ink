import React from "react";

interface EchoesInInkMarkProps {
  size?: number;
  className?: string;
  inkColor?: string;
  accentColor?: string;
}

/**
 * Custom geometric brand emblem for "Echoes in Ink":
 * a split fountain-pen nib radiating concentric ink-soundwave arcs.
 */
export function EchoesInInkMark({
  size = 28,
  className = "",
  inkColor = "currentColor",
  accentColor = "#e9aa00",
}: EchoesInInkMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, display: "block" }}
    >
      {/* Subtle echo arcs radiating outward from the ink drop */}
      <path
        d="M8.5 9.5C13.8 4.2 22.2 4.2 27.5 9.5"
        stroke={accentColor}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.9"
      />
      <path
        d="M12.2 13C15.4 9.8 20.6 9.8 23.8 13"
        stroke={inkColor}
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.48"
      />
      {/* Sculpted fountain-pen nib silhouette */}
      <path
        d="M18 30.5L11.2 19.6L14.1 13.8H21.9L24.8 19.6L18 30.5Z"
        stroke={inkColor}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      {/* Nib slit & breather eye */}
      <line
        x1="18"
        y1="30.2"
        x2="18"
        y2="20.4"
        stroke={inkColor}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="19.1" r="1.85" fill={accentColor} />
      {/* Nib ink bar at top shoulder */}
      <line
        x1="14.1"
        y1="13.8"
        x2="21.9"
        y2="13.8"
        stroke={inkColor}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
