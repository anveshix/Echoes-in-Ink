export type FlipDirection = "next" | "prev";

export const FLIP_DURATION_MS = 780;

export interface FlipTargets {
  canTurnPrev: boolean;
  canTurnNext: boolean;
  prevIdx: number | null;
  nextIdx: number | null;
}

export interface PageStackWeights {
  /** Number of visible stacked paper edges on the left (0..4) */
  leftEdges: number;
  /** Number of visible stacked paper edges on the right (0..4) */
  rightEdges: number;
}

export function getFlipTargets(currentPageIdx: number, totalPages: number): FlipTargets {
  if (!Number.isFinite(totalPages) || totalPages <= 0) {
    return { canTurnPrev: false, canTurnNext: false, prevIdx: null, nextIdx: null };
  }
  const safeIdx = Math.max(0, Math.min(totalPages - 1, Math.floor(currentPageIdx)));
  const canTurnPrev = safeIdx > 0;
  const canTurnNext = safeIdx < totalPages - 1;
  return {
    canTurnPrev,
    canTurnNext,
    prevIdx: canTurnPrev ? safeIdx - 1 : null,
    nextIdx: canTurnNext ? safeIdx + 1 : null,
  };
}

export function resolveFlipDirection(fromIdx: number, toIdx: number): FlipDirection | null {
  if (!Number.isFinite(fromIdx) || !Number.isFinite(toIdx) || fromIdx === toIdx) {
    return null;
  }
  return toIdx > fromIdx ? "next" : "prev";
}

export function shouldStartFlip(
  isCurrentlyFlipping: boolean,
  fromIdx: number,
  toIdx: number,
  totalPages: number
): boolean {
  if (isCurrentlyFlipping) return false;
  if (totalPages <= 1) return false;
  if (toIdx < 0 || toIdx >= totalPages) return false;
  return fromIdx !== toIdx;
}

export function getPageStackWeights(currentPageIdx: number, totalPages: number): PageStackWeights {
  if (totalPages <= 1) return { leftEdges: 1, rightEdges: 1 };
  const safeIdx = Math.max(0, Math.min(totalPages - 1, Math.floor(currentPageIdx)));
  const ratio = safeIdx / (totalPages - 1);
  return {
    leftEdges: Math.max(1, Math.round(1 + ratio * 3)),
    rightEdges: Math.max(1, Math.round(4 - ratio * 3)),
  };
}

export function getFlipCornerLabel(
  direction: FlipDirection,
  targetLabel?: string,
  fallbackToCover = false
): string {
  if (direction === "next") {
    return targetLabel ? `Turn to next page (${targetLabel})` : "Turn to next page";
  }
  if (fallbackToCover) {
    return "Turn back to contents and cover";
  }
  return targetLabel ? `Turn to previous page (${targetLabel})` : "Turn to previous page";
}
