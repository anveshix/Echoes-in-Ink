import React, { useEffect, useRef, useState } from "react";
import {
  compileStorybookExport,
  formatBytes,
  triggerBlobDownload,
  type ExportDownloadResult,
  type ExportFormat,
  type ExportMp4Resolution,
  type ExportPlateStyle,
} from "../services/exportService";
import type { Storybook } from "../types";

interface ExportStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  storybook: Storybook;
  availableBooks?: Storybook[];
  onSelectBook?: (book: Storybook) => void;
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

export default function ExportStudioModal({
  isOpen,
  onClose,
  storybook,
  availableBooks,
  onSelectBook,
}: ExportStudioModalProps) {
  const [format, setFormat] = useState<ExportFormat>("epub");
  const [includeAudio, setIncludeAudio] = useState<boolean>(true);
  const [includeTitleLeaf, setIncludeTitleLeaf] = useState<boolean>(true);
  const [highlightNarration, setHighlightNarration] = useState<boolean>(true);
  const [plateStyle, setPlateStyle] = useState<ExportPlateStyle>("auto");
  const [resolution, setResolution] = useState<ExportMp4Resolution>("720p");

  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [progressStage, setProgressStage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ExportDownloadResult | null>(null);
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const downloadUrlRef = useRef<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokeUrls = () => {
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
      downloadUrlRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewVideoUrl(null);
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      revokeUrls();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isCompiling) {
          abortRef.current?.abort();
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, isCompiling, onClose]);

  useEffect(() => {
    setLastResult(null);
    setErrorMessage(null);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
      setPreviewVideoUrl(null);
    }
  }, [storybook.id, format]);

  if (!isOpen) return null;

  const firstPage = storybook.pages?.[0];
  const previewImageUrl =
    firstPage?.dioramaUrl ||
    firstPage?.imageDataUrl ||
    firstPage?.imageUrl ||
    storybook.coverImageDataUrl ||
    storybook.coverImageUrl ||
    storybook.charSheetImageUrl;

  const totalTurns = (storybook.pages || []).reduce(
    (sum, p) => sum + (p.dialogueLines?.length || 0),
    0
  );
  const hasMasterAudio = Boolean(
    storybook.masterAudioUrl || storybook.fullAudiobookDataUrl || storybook.fullAudiobookUrl
  );
  const hasTurnAudio = (storybook.pages || []).some((p) =>
    Boolean(p.audioDataUrl || p.audioUrl || p.dialogueLines?.some((l) => l.audioDataUrl))
  );
  const hasAudio = hasMasterAudio || hasTurnAudio || Boolean(storybook.backgroundMusicUrl);
  const totalDuration = storybook.totalDurationSeconds || 0;

  const handleCompile = async () => {
    if (isCompiling) return;
    setErrorMessage(null);
    setLastResult(null);
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
      downloadUrlRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
      setPreviewVideoUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsCompiling(true);
    setProgressStage(
      format === "epub"
        ? "Assembling folio chapters, archival plates, and read-aloud media overlays…"
        : "Rendering fine-press folio frames and muxing synchronized H.264 / AAC video…"
    );

    try {
      const result = await compileStorybookExport(
        storybook,
        {
          format,
          includeAudio,
          includeTitleLeaf,
          highlightNarration,
          plateStyle,
          resolution,
        },
        controller.signal
      );

      setLastResult(result);

      if (format === "mp4") {
        const videoUrl = URL.createObjectURL(result.blob);
        previewUrlRef.current = videoUrl;
        setPreviewVideoUrl(videoUrl);
      }

      const dlUrl = triggerBlobDownload(result.blob, result.filename);
      downloadUrlRef.current = dlUrl;
      setProgressStage("");
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setProgressStage("");
        return;
      }
      setErrorMessage(err?.message || "Unable to compile export. Please try again.");
      setProgressStage("");
    } finally {
      setIsCompiling(false);
    }
  };

  const handleDownloadAgain = () => {
    if (!lastResult) return;
    if (downloadUrlRef.current) {
      URL.revokeObjectURL(downloadUrlRef.current);
    }
    downloadUrlRef.current = triggerBlobDownload(lastResult.blob, lastResult.filename);
  };

  const handleCancelCompile = () => {
    abortRef.current?.abort();
    setIsCompiling(false);
    setProgressStage("");
  };

  return (
    <div
      className="folio-modal-backdrop"
      role="presentation"
      onClick={() => {
        if (!isCompiling) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(30, 27, 24, 0.42)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        zIndex: 60,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-studio-heading"
        className="folio-modal-sheet export-studio-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--folio-paper)",
          border: "1px solid var(--folio-rule)",
          padding: "6px",
          maxWidth: "980px",
          width: "100%",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            border: "1px solid var(--folio-rule)",
            padding: "24px 32px 26px",
          }}
        >
          {/* Running Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              borderBottom: "1px solid var(--folio-rule)",
              paddingBottom: "12px",
              marginBottom: "20px",
              gap: "12px",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "12px",
                  letterSpacing: "0.14em",
                  color: "var(--folio-accent)",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                Export Studio
              </div>
              <h2
                id="export-studio-heading"
                style={{
                  fontFamily: "var(--font-cormorant)",
                  fontSize: "clamp(26px, 2.4vw, 34px)",
                  fontWeight: 500,
                  color: "var(--folio-ink)",
                  margin: "4px 0 0",
                  lineHeight: 1.15,
                }}
              >
                {storybook.title}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isCompiling}
              className="austen-margin-link"
              aria-label="Close Export Studio"
              style={{ fontSize: "12px", whiteSpace: "nowrap" }}
            >
              Close &times;
            </button>
          </div>

          {/* Optional Volume Switcher when opened from Library Home */}
          {availableBooks && availableBooks.length > 1 && onSelectBook && (
            <div className="export-volume-row">
              <label htmlFor="export-volume-select" className="export-field-label" style={{ margin: 0, whiteSpace: "nowrap" }}>
                Bound Volume
              </label>
              <select
                id="export-volume-select"
                value={storybook.id}
                disabled={isCompiling}
                onChange={(e) => {
                  const found = availableBooks.find((b) => b.id === e.target.value);
                  if (found) onSelectBook(found);
                }}
                className="export-select"
                style={{ flex: "1 1 260px", maxWidth: "460px" }}
              >
                {availableBooks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.roman ? `Book ${b.roman} — ` : ""}
                    {b.title} ({b.author})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Two-Column Archival Layout */}
          <div className="export-studio-grid">
            {/* LEFT COLUMN: Edition Preview Leaf & Manifest Summary */}
            <div>
              <div
                style={{
                  backgroundColor: "var(--folio-card)",
                  border: "1px solid var(--folio-rule)",
                  padding: "12px 12px 14px",
                  marginBottom: "16px",
                }}
              >
                <div
                  style={{
                    width: "100%",
                    aspectRatio: format === "mp4" && resolution === "square" ? "1 / 1" : "16 / 9",
                    maxHeight: "290px",
                    margin: "0 auto",
                    border: "1px solid var(--folio-rule)",
                    backgroundColor: "var(--folio-paper)",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {previewVideoUrl && format === "mp4" ? (
                    <video
                      src={previewVideoUrl}
                      poster={previewImageUrl}
                      preload="auto"
                      controls
                      playsInline
                      aria-label={`Preview of compiled ${storybook.title} MP4 video`}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                        backgroundColor: "var(--folio-paper)",
                      }}
                    />
                  ) : previewImageUrl ? (
                    <img
                      src={previewImageUrl}
                      referrerPolicy="no-referrer"
                      alt={`${storybook.title} preview illustration`}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        fontFamily: "var(--font-garamond)",
                        fontStyle: "italic",
                        color: "var(--folio-muted)",
                        fontSize: "17px",
                        padding: "16px",
                        textAlign: "center",
                      }}
                    >
                      Illustrated Folio Preview
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginTop: "10px",
                    gap: "12px",
                  }}
                >
                  <span
                    style={{
                      fontFamily: "var(--font-cinzel)",
                      fontSize: "11px",
                      letterSpacing: "0.12em",
                      color: "var(--folio-accent)",
                      textTransform: "uppercase",
                    }}
                  >
                    {previewVideoUrl && format === "mp4" ? "Compiled MP4 Preview" : `Book ${storybook.roman || "I"}`}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      fontSize: "16px",
                      color: "var(--folio-ink)",
                    }}
                  >
                    {storybook.author}, {storybook.year || "2026"}
                  </span>
                </div>
              </div>

              {/* Clean unboxed typographic manifest summary (zero pills) */}
              <dl className="export-manifest-list">
                <div>
                  <dt>Folios</dt>
                  <dd className="tabular-nums">{storybook.pages.length} spreads</dd>
                </div>
                <div>
                  <dt>Voice Turns</dt>
                  <dd className="tabular-nums">{totalTurns} synchronized</dd>
                </div>
                <div>
                  <dt>Cast</dt>
                  <dd className="tabular-nums">{storybook.characters?.length || 1} voices</dd>
                </div>
                <div>
                  <dt>Audio Track</dt>
                  <dd className="tabular-nums">
                    {hasAudio
                      ? totalDuration > 0
                        ? `Included · ${formatDuration(totalDuration)}`
                        : "Included"
                      : "Text & plates only"}
                  </dd>
                </div>
              </dl>
            </div>

            {/* RIGHT COLUMN: Format Tabs, Packaging Options & Actions */}
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                {/* Format Selector Tabs */}
                <div
                  role="tablist"
                  aria-label="Export format"
                  style={{
                    display: "flex",
                    gap: "24px",
                    borderBottom: "1px solid var(--folio-rule)",
                    marginBottom: "18px",
                  }}
                >
                  <button
                    type="button"
                    role="tab"
                    id="export-tab-epub"
                    aria-selected={format === "epub"}
                    aria-controls="export-panel-options"
                    disabled={isCompiling}
                    onClick={() => setFormat("epub")}
                    className={`export-format-tab ${format === "epub" ? "is-active" : ""}`}
                  >
                    EPUB 3.3 eBook
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="export-tab-mp4"
                    aria-selected={format === "mp4"}
                    aria-controls="export-panel-options"
                    disabled={isCompiling}
                    onClick={() => setFormat("mp4")}
                    className={`export-format-tab ${format === "mp4" ? "is-active" : ""}`}
                  >
                    MP4 Video
                  </button>
                </div>

                {/* Format Description & Options */}
                <div id="export-panel-options" role="tabpanel" aria-labelledby={format === "epub" ? "export-tab-epub" : "export-tab-mp4"}>
                  <p
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontSize: "17.5px",
                      lineHeight: 1.48,
                      color: "var(--folio-muted)",
                      margin: "0 0 18px",
                    }}
                  >
                    {format === "epub"
                      ? "Packages every folio spread, archival illustration, palette stylesheet, and SMIL 3.0 read-aloud audio overlay into a standard downloadable EPUB 3.3 book."
                      : "Renders the open-book folio spread with synchronized three-state paragraph highlighting, archival plates, and multi-voice AAC audio into a shareable H.264 MP4 video."}
                  </p>

                  <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "18px" }}>
                    <label className="export-option-row">
                      <input
                        type="checkbox"
                        checked={includeTitleLeaf}
                        disabled={isCompiling}
                        onChange={(e) => setIncludeTitleLeaf(e.target.checked)}
                      />
                      <span>
                        {format === "epub"
                          ? "Include opening title leaf & character sheet"
                          : "Include opening title card & cast plate"}
                      </span>
                    </label>

                    <label className="export-option-row">
                      <input
                        type="checkbox"
                        checked={includeAudio && hasAudio}
                        disabled={isCompiling || !hasAudio}
                        onChange={(e) => setIncludeAudio(e.target.checked)}
                      />
                      <span>
                        {format === "epub"
                          ? "Embed synchronized audio & SMIL 3.0 read-aloud overlays"
                          : "Mux synchronized multi-voice narration & chamber score"}
                      </span>
                    </label>

                    {format === "mp4" && (
                      <label className="export-option-row">
                        <input
                          type="checkbox"
                          checked={highlightNarration}
                          disabled={isCompiling}
                          onChange={(e) => setHighlightNarration(e.target.checked)}
                        />
                        <span>Highlight active narration paragraph in real time</span>
                      </label>
                    )}
                  </div>

                  {/* Artwork & Video Resolution Row */}
                  <div className="export-select-grid">
                    <div>
                      <label htmlFor="export-plate-style" className="export-field-label">
                        Plate Artwork
                      </label>
                      <select
                        id="export-plate-style"
                        value={plateStyle}
                        disabled={isCompiling}
                        onChange={(e) => setPlateStyle(e.target.value as ExportPlateStyle)}
                        className="export-select"
                      >
                        <option value="auto">Edition default</option>
                        <option value="diorama">3D paper diorama</option>
                        <option value="watercolour">2D watercolour plate</option>
                      </select>
                    </div>

                    {format === "mp4" && (
                      <div>
                        <label htmlFor="export-resolution" className="export-field-label">
                          Video Resolution
                        </label>
                        <select
                          id="export-resolution"
                          value={resolution}
                          disabled={isCompiling}
                          onChange={(e) => setResolution(e.target.value as ExportMp4Resolution)}
                          className="export-select"
                        >
                          <option value="720p">1280 × 720 (HD Spread)</option>
                          <option value="1080p">1920 × 1080 (Full HD)</option>
                          <option value="square">1080 × 1080 (Square Social)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action, Progress, Error & Result Footer */}
              <div
                style={{
                  borderTop: "1px solid var(--folio-rule)",
                  paddingTop: "16px",
                  marginTop: "20px",
                }}
              >
                {isCompiling && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      marginBottom: "14px",
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      fontSize: "16.5px",
                      color: "var(--folio-accent)",
                    }}
                  >
                    <div className="export-indeterminate-track" aria-hidden="true">
                      <div className="export-indeterminate-bar" />
                    </div>
                    {progressStage}
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    style={{
                      marginBottom: "14px",
                      fontFamily: "var(--font-garamond)",
                      fontSize: "16px",
                      color: "#9E332B",
                      border: "1px solid #C89B96",
                      backgroundColor: "var(--folio-card)",
                      padding: "10px 14px",
                    }}
                  >
                    {errorMessage}
                  </div>
                )}

                {lastResult && !isCompiling && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      marginBottom: "14px",
                      border: "1px solid var(--folio-rule)",
                      backgroundColor: "var(--folio-card)",
                      padding: "12px 14px",
                      fontFamily: "var(--font-garamond)",
                      fontSize: "16px",
                      color: "var(--folio-ink)",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "var(--font-cinzel)",
                        fontSize: "11px",
                        letterSpacing: "0.12em",
                        color: "var(--folio-accent)",
                        textTransform: "uppercase",
                        marginBottom: "4px",
                      }}
                    >
                      Edition Ready · Download Started
                    </div>
                    <div className="tabular-nums">
                      <strong>{lastResult.filename}</strong> · {formatBytes(lastResult.byteLength)}
                      {lastResult.meta.resolution ? ` · ${lastResult.meta.resolution}` : ""}
                      {lastResult.meta.durationSeconds
                        ? ` · ${formatDuration(lastResult.meta.durationSeconds)}`
                        : ""}
                      {lastResult.meta.hasAudio ? " · Audio included" : " · Visual edition"}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    onClick={handleCompile}
                    disabled={isCompiling}
                    className="export-primary-button"
                  >
                    {isCompiling
                      ? format === "epub"
                        ? "Compiling EPUB3…"
                        : "Encoding MP4…"
                      : format === "epub"
                      ? "Compile & Download EPUB3"
                      : "Compile & Download MP4"}
                  </button>

                  {isCompiling ? (
                    <button
                      type="button"
                      onClick={handleCancelCompile}
                      className="austen-margin-link"
                      style={{ fontSize: "12px" }}
                    >
                      Cancel
                    </button>
                  ) : lastResult ? (
                    <button
                      type="button"
                      onClick={handleDownloadAgain}
                      className="austen-margin-link is-active"
                      style={{ fontSize: "12px" }}
                    >
                      Download Again &darr;
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
