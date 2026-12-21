import React from "react";
import type { Storybook, StorybookPage } from "../types";
import type { FlipDirection } from "../utils/flipbook";

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

interface FlipbookTurningLeafProps {
  direction: FlipDirection;
  storybook: Storybook;
  fromPage: StorybookPage;
  toPage: StorybookPage;
  fromPageIdx: number;
  toPageIdx: number;
}

function renderMiniPlateFace(storybook: Storybook, page: StorybookPage, pageIdx: number) {
  const totalScenesRoman = ROMAN_NUMERALS[Math.max(0, storybook.pages.length - 1)] || "III";
  const sceneIdx = typeof page.sceneIdx === "number" ? page.sceneIdx : pageIdx;
  const sceneRoman = ROMAN_NUMERALS[sceneIdx] || String(pageIdx + 1);
  const imgUrl =
    page.dioramaUrl ||
    page.imageDataUrl ||
    page.imageUrl ||
    page.plates?.[0]?.imageDataUrl ||
    page.plates?.[0]?.imageUrl ||
    storybook.coverImageUrl;
  const formattedHeader = (
    storybook.bookHeaderLeft ||
    `BOOK ${storybook.roman || "I"}  ·  ${storybook.author.toUpperCase()}`
  ).replace(/\s*·\s*/g, "  ·  ");

  return (
    <div className="austen-left-page flipbook-face-inner">
      <div className="austen-running-bar">
        <span>{formattedHeader}</span>
        <span>{storybook.year || "1813"}</span>
      </div>

      <div className="austen-plate-mat">
        <div className="austen-plate-stage" style={{ cursor: "default" }}>
          {imgUrl && (
            <img
              src={imgUrl}
              referrerPolicy="no-referrer"
              alt={page.imageCaption || storybook.title}
            />
          )}
        </div>
        <div className="austen-plate-caption-row">
          <span className="austen-plate-number">
            {page.plates?.[0]?.isArchivalScan && page.plates[0].plateLabel
              ? page.plates[0].plateLabel
              : `PLATE ${sceneRoman} OF ${totalScenesRoman}`}
          </span>
          <span className="austen-plate-caption">{page.imageCaption || storybook.title}</span>
        </div>
      </div>

      <div className="austen-footer-bar">
        <span>{storybook.genreFooterLeft || "ILLUSTRATED EDITION"}</span>
        <span>{storybook.settingFooterRight || ""}</span>
      </div>
    </div>
  );
}

function renderMiniTextFace(storybook: Storybook, page: StorybookPage, pageIdx: number) {
  const lines = page.dialogueLines || [];
  const firstLine = lines[0];

  return (
    <div className="austen-right-page flipbook-face-inner">
      <div className="austen-running-bar">
        <span>{storybook.title.toUpperCase()}</span>
        <span>{page.chapterTitle || "CHAPTER I"}</span>
      </div>

      <div className="austen-speaker-band">
        <div>
          <span className="austen-speaker-name" style={{ color: "var(--folio-muted)" }}>
            {firstLine?.speakerLabel || "NARRATOR"}
          </span>
          <span className="austen-speaker-role">
            {"  —  "}
            {firstLine?.voiceRoleLabel || (firstLine?.isDialogue ? "Character Dialogue" : "Literary Narration")}
          </span>
        </div>
      </div>

      <div className="austen-folio-body">
        {lines.map((line, idx) => {
          const prevSpeaker = idx > 0 ? lines[idx - 1]?.speaker : null;
          const showRubric =
            Boolean(line.isDialogue) &&
            Boolean(line.speakerLabel) &&
            line.speaker !== prevSpeaker;
          const showDropCap =
            idx === 0 && !line.isDialogue && page.isChapterStart !== false;
          const turnStateClass = page.useSpeechNarration
            ? "state-active"
            : idx === 0
            ? "state-active"
            : "state-future";
          return (
            <div key={idx} className={`austen-turn-block ${turnStateClass}`}>
              {showRubric && (
                <div className="austen-turn-rubric">
                  {line.speakerLabel || line.speaker.toUpperCase()}
                </div>
              )}
              <p
                className={`austen-turn-text ${
                  showDropCap ? "has-drop-cap" : ""
                }`}
              >
                {line.text}
              </p>
            </div>
          );
        })}
      </div>

      <div className="austen-footer-bar">
        <span>{page.sceneLabel || `SCENE ${ROMAN_NUMERALS[pageIdx] || pageIdx + 1}`}</span>
        <span>{page.folioLabel || `FOLIO ${storybook.roman || "I"}.${pageIdx + 1}`}</span>
      </div>
    </div>
  );
}

/**
 * True double-sided 3D spine-hinged paper leaf that sweeps over the open book
 * spread during a flipbook page turn (GPU-composited transform + opacity only).
 */
export default function FlipbookTurningLeaf({
  direction,
  storybook,
  fromPage,
  toPage,
  fromPageIdx,
  toPageIdx,
}: FlipbookTurningLeafProps) {
  const isNext = direction === "next";

  return (
    <div className={`flipbook-turn-stage ${isNext ? "is-next" : "is-prev"}`} aria-hidden="true">
      {/* Dynamic cast shadow falling onto the revealed stationary page */}
      <div className={`flipbook-reveal-shadow ${isNext ? "is-next" : "is-prev"}`} />

      {/* Double-sided 3D rotating paper sheet */}
      <div className={`flipbook-leaf ${isNext ? "is-next" : "is-prev"}`}>
        <div className="flipbook-leaf-face flipbook-leaf-front">
          {isNext
            ? renderMiniTextFace(storybook, fromPage, fromPageIdx)
            : renderMiniPlateFace(storybook, fromPage, fromPageIdx)}
          <div className={`flipbook-leaf-sheen ${isNext ? "is-front-next" : "is-front-prev"}`} />
        </div>
        <div className="flipbook-leaf-face flipbook-leaf-back">
          {isNext
            ? renderMiniPlateFace(storybook, toPage, toPageIdx)
            : renderMiniTextFace(storybook, toPage, toPageIdx)}
          <div className={`flipbook-leaf-sheen ${isNext ? "is-back-next" : "is-back-prev"}`} />
        </div>
      </div>
    </div>
  );
}
