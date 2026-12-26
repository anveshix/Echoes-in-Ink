// Stage 3 (build) — Unit 5c: helpers for playing each page's part of a LibriVox recording.
export type NarrationSegment = { url: string; start: number; end: number };

/** True once playback has reached the end of the page's part (or there is no part). */
export function segmentDone(currentTime: number, seg: NarrationSegment | null | undefined): boolean {
  return !seg || currentTime >= seg.end;
}

/** Index of the next page after `idx` that has narration, or -1. */
export function nextNarratedPage(pages: { narration?: NarrationSegment }[], idx: number): number {
  for (let i = idx + 1; i < pages.length; i++) if (pages[i].narration) return i;
  return -1;
}

export function narrationLabel(playing: boolean): string {
  return playing ? "❚❚ Pause (रोकें)" : "▶ Listen (सुनें)";
}
