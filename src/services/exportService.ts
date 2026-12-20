import type { Storybook } from "../types";
import { createIdempotencyKey, getClientId } from "./clientSession";

export type ExportFormat = "epub" | "mp4";
export type ExportPlateStyle = "auto" | "diorama" | "watercolour";
export type ExportMp4Resolution = "720p" | "1080p" | "square";

export interface ExportRequestOptions {
  format: ExportFormat;
  includeAudio: boolean;
  includeTitleLeaf: boolean;
  highlightNarration: boolean;
  plateStyle: ExportPlateStyle;
  resolution: ExportMp4Resolution;
}

export interface ExportDownloadResult {
  blob: Blob;
  filename: string;
  byteLength: number;
  mimeType: string;
  meta: {
    pageCount?: number;
    imageCount?: number;
    hasAudio?: boolean;
    durationSeconds?: number;
    resolution?: string;
  };
}

function parseFilenameFromDisposition(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const match = /filename="([^"]+)"/i.exec(disposition);
  return match?.[1] || fallback;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export async function compileStorybookExport(
  storybook: Storybook,
  options: ExportRequestOptions,
  signal?: AbortSignal
): Promise<ExportDownloadResult> {
  const endpoint = options.format === "epub" ? "/api/export/epub" : "/api/export/mp4";

  const payload =
    options.format === "epub"
      ? {
          storybook,
          options: {
            includeAudio: options.includeAudio,
            includeTitleLeaf: options.includeTitleLeaf,
            plateStyle: options.plateStyle,
          },
        }
      : {
          storybook,
          options: {
            resolution: options.resolution,
            includeTitleCard: options.includeTitleLeaf,
            includeAudio: options.includeAudio,
            highlightNarration: options.highlightNarration,
            plateStyle: options.plateStyle,
          },
        };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-client-id": getClientId(),
      "Idempotency-Key": createIdempotencyKey(`exp-${options.format}`),
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let errorMsg = `Export failed (${response.status}).`;
    try {
      const errJson = await response.json();
      if (typeof errJson?.error === "string" && errJson.error.trim()) {
        errorMsg = errJson.error;
      }
    } catch {
      // Keep default status error message
    }
    throw new Error(errorMsg);
  }

  const blob = await response.blob();
  const fallbackName =
    options.format === "epub"
      ? `${storybook.id || "storybook"}.epub`
      : `${storybook.id || "storybook"}-${options.resolution}.mp4`;

  const filename = parseFilenameFromDisposition(
    response.headers.get("Content-Disposition"),
    fallbackName
  );
  const mimeType =
    response.headers.get("Content-Type") ||
    (options.format === "epub" ? "application/epub+zip" : "video/mp4");

  const meta = {
    pageCount: Number(response.headers.get("X-Export-Pages") || storybook.pages.length),
    imageCount: Number(response.headers.get("X-Export-Images") || 0) || undefined,
    hasAudio: response.headers.get("X-Export-Has-Audio") === "true",
    durationSeconds: Number(response.headers.get("X-Export-Duration") || 0) || undefined,
    resolution: response.headers.get("X-Export-Resolution") || undefined,
  };

  return {
    blob,
    filename,
    byteLength: blob.size,
    mimeType,
    meta,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return url;
}
