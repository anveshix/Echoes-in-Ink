// Stage 3 (build) — Unit 5c: Listen (सुनें) button that plays this page's part of the LibriVox
// recording, then turns to the next narrated page. Separate from the device-voice narration.
import React, { useEffect, useRef, useState } from "react";
import type { StorybookPage } from "../types";
import { nextNarratedPage, narrationLabel, segmentDone } from "../utils/pageNarration";

export interface PageNarrationButtonProps {
  pages: StorybookPage[];
  pageIdx: number;
  narrationCredit?: string;
  volume: number;
  /** Stop the app's own narration and music ducking before the recording plays. */
  onBeforePlay: () => void;
  /** Turn to another page (the reader's own page turn). */
  onTurnTo: (idx: number) => void;
}

export function PageNarrationButton({ pages, pageIdx, narrationCredit, volume, onBeforePlay, onTurnTo }: PageNarrationButtonProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const seg = pages[pageIdx]?.narration;

  // Start (or keep going on) the current page's part whenever the page changes while playing.
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !playing) return;
    if (!seg) { el.pause(); setPlaying(false); return; }
    if (el.getAttribute("data-src") !== seg.url) { el.src = seg.url; el.setAttribute("data-src", seg.url); }
    if (Math.abs(el.currentTime - seg.start) > 1.5) el.currentTime = seg.start;
    el.play().catch(() => { setPlaying(false); setError("The recording could not play here (रिकॉर्डिंग नहीं चल सकी)."); });
  }, [playing, pageIdx, seg?.url, seg?.start]);

  useEffect(() => { if (audioRef.current) audioRef.current.volume = Math.max(0, Math.min(1, volume)); }, [volume]);
  useEffect(() => () => audioRef.current?.pause(), []);

  if (!seg) return null;

  const onTimeUpdate = () => {
    const el = audioRef.current;
    if (!el || !playing || !segmentDone(el.currentTime, seg)) return;
    const next = nextNarratedPage(pages, pageIdx);
    if (next === -1) { el.pause(); setPlaying(false); return; }
    if (pages[next].narration?.url !== seg.url) el.pause();
    onTurnTo(next);
  };

  const toggle = () => {
    setError("");
    if (playing) { audioRef.current?.pause(); setPlaying(false); return; }
    onBeforePlay();
    setPlaying(true);
  };

  return (
    <>
      <span>·</span>
      <button type="button" className="austen-margin-link" onClick={toggle} aria-pressed={playing} title={narrationCredit}>
        {narrationLabel(playing)}
      </button>
      {narrationCredit && <span className="austen-music-credit">{narrationCredit}</span>}
      {error && <span role="alert" className="austen-music-credit">{error}</span>}
      <audio ref={audioRef} preload="none" onTimeUpdate={onTimeUpdate} onEnded={() => setPlaying(false)} />
    </>
  );
}
