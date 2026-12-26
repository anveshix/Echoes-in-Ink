// Stage 3 (build) — Unit 3b: the completeness check (spec §3.1). Nothing skipped, nothing changed.
import { normalise, sha256 } from "./text.mjs";
import { canonicalText } from "./manifest.mjs";

export const MAX_BOOK_BYTES = 25 * 1024 * 1024;
export const MIN_AUDIO_CONF = 0.8;
const OWN_FILES = /^(book\.json|credits\.json|coverage-report\.md|chapters\/\d+\.json)$/;

/**
 * { book, chapters: [chapter json], credits, files: [{path, bytes}], sourceSha? }
 * -> { errors: string[], warnings: string[], stats }
 */
export function verifyBook({ book, chapters, credits, files, sourceSha }) {
  const checkFiles = Array.isArray(files);
  files = files || [];
  const errors = [];
  const warnings = [];
  const pages = chapters.flatMap((c) => c.pages).sort((a, b) => a.seq - b.seq);

  // 1. Sequence: every scan page 1..N exactly once.
  const total = book.edition?.pages || 0;
  const seqs = new Set();
  for (const p of pages) {
    if (seqs.has(p.seq)) errors.push(`page ${p.seq} appears twice`);
    seqs.add(p.seq);
  }
  for (let s = 1; s <= total; s++) if (!seqs.has(s)) errors.push(`page ${s} is missing from the book`);
  for (const s of seqs) if (s < 1 || s > total) errors.push(`page ${s} is outside the scan (1-${total})`);

  // 2. Every scan page has a transcription.
  for (const p of pages) if (p.kind === "missing") errors.push(`scan page ${p.seq} has no transcription on the source`);

  // 3. Text checksum.
  const sha = sha256(normalise(canonicalText(pages)));
  if (sha !== book.textSha256) errors.push("text checksum differs from book.json (text was changed or a page dropped)");
  if (sourceSha && sourceSha !== book.textSha256) errors.push("text checksum differs from the fetched source");

  // 4. Images and credits.
  const credited = new Set((credits?.files || []).map((f) => f.path));
  const onDisk = new Set(files.map((f) => f.path));
  for (const p of pages) for (const img of p.images || []) {
    if (!credited.has(img.src)) errors.push(`page ${p.seq} image ${img.src} has no credit entry`);
    else if (checkFiles && !onDisk.has(img.src)) {
      errors.push(`page ${p.seq} image ${img.src} is not in the book folder (download unfinished)`);
    }
  }
  for (const c of chapters) {
    if (!(c.pages || []).some((p) => (p.images || []).length)) {
      warnings.push(`Chapter ${c.chapter} (${c.title}) has no illustration (image gap)`);
    }
  }
  let bytes = 0;
  for (const f of files) {
    bytes += f.bytes || 0;
    if (!OWN_FILES.test(f.path) && !credited.has(f.path)) errors.push(`${f.path} has no credit entry`);
  }
  if (bytes > MAX_BOOK_BYTES) errors.push(`book folder is ${(bytes / 1048576).toFixed(1)} MB (limit 25 MB)`);

  // 5. Proofreading level on the source (3 = proofread, 4 = validated).
  for (const p of pages) {
    if (p.text && typeof p.quality === "number" && p.quality < 3) {
      warnings.push(`page ${p.seq} is not proofread on the source (quality ${p.quality})`);
    }
  }

  // 6. Narration timings, once audio exists (Unit 5a: several recordings, device-voice pages).
  let narrated = 0;
  let deviceVoice = 0;
  let filled = 0;
  let prev = null;
  const recs = book.narration?.recordings;
  for (const p of pages) {
    if (!p.text) continue;
    if (!p.audio) {
      if (p.voice === "device") deviceVoice++;
      else if (narrated || book.narration) errors.push(`page ${p.seq} has text but no narration`);
      else warnings.push(`page ${p.seq} has no narration yet`);
      continue;
    }
    narrated++;
    if (recs && p.audio.rec && !(p.audio.rec in recs)) errors.push(`page ${p.seq} uses unknown recording ${p.audio.rec}`);
    if (!(p.audio.end > p.audio.start)) errors.push(`page ${p.seq} audio ends before it starts`);
    const sameSource = prev && prev.audio && (p.audio.rec !== undefined ? prev.audio.rec === p.audio.rec : prev.chapter === p.chapter);
    if (sameSource && p.audio.start < prev.audio.end) {
      errors.push(`page ${p.seq} audio starts before page ${prev.seq} ends`);
    }
    if (p.audio.fill) filled++;
    else if (typeof p.audio.conf === "number" && p.audio.conf < MIN_AUDIO_CONF) {
      warnings.push(`page ${p.seq} narration confidence ${p.audio.conf.toFixed(2)} (needs TTS)`);
    }
    prev = p;
  }
  if (filled) warnings.push(`${filled} page${filled === 1 ? "" : "s"} timed from the pages around it (the transcript missed its words)`);
  if (deviceVoice) warnings.push(`${deviceVoice} page${deviceVoice === 1 ? "" : "s"} read by the device voice (no recording, or the recording didn't match well)`);
  // collapse "no narration yet" into one line when nothing is narrated
  if (!narrated && !book.narration) {
    const n = warnings.filter((w) => / has no narration yet$/.test(w)).length;
    if (n > 1) {
      const first = warnings.findIndex((w) => / has no narration yet$/.test(w));
      const kept = warnings.filter((w) => !/ has no narration yet$/.test(w));
      kept.splice(first, 0, `page ${pages.find((p) => p.text)?.seq} has no narration yet (and ${n - 1} more pages)`);
      warnings.length = 0;
      warnings.push(...kept);
    }
  }

  const canonical = normalise(canonicalText(pages));
  const stats = {
    pages: pages.length,
    textPages: pages.filter((p) => p.text).length,
    plates: pages.reduce((n, p) => n + (p.images || []).length, 0),
    words: canonical ? canonical.split(" ").length : 0,
    narratedPages: narrated,
    bytes,
  };
  return { errors, warnings, stats };
}

export function coverageReport(book, { errors, warnings, stats }) {
  const lines = [
    `# Coverage report (पूर्णता रिपोर्ट): ${book.title}`,
    "",
    `Edition (संस्करण): ${book.edition?.label || ""} · scan ${book.edition?.scan || ""}`,
    "",
    "| Check | Value |",
    "|---|---|",
    `| Pages (पन्ने) | ${stats.pages} |`,
    `| Pages with text | ${stats.textPages} |`,
    `| Illustrations (चित्र) | ${stats.plates} |`,
    `| Words (शब्द) | ${stats.words} |`,
    `| Narrated pages (वाचन) | ${stats.narratedPages} |`,
    `| Size | ${(stats.bytes / 1048576).toFixed(1)} MB |`,
    `| Text SHA-256 | \`${book.textSha256}\` |`,
    "",
    `Result (परिणाम): **${errors.length ? "FAIL" : "PASS"}** · ${errors.length} errors · ${warnings.length} warnings`,
    "",
  ];
  if (errors.length) lines.push("## Errors (त्रुटियाँ)", "", ...errors.map((e) => `- ${e}`), "");
  if (warnings.length) lines.push("## Warnings (चेतावनी)", "", ...warnings.map((w) => `- ${w}`), "");
  return lines.join("\n");
}
