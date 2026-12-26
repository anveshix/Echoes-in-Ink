// Stage 3 (build) — Unit 5a: page timings (वाचन समय) from a recording's word timings.
// The recording is transcribed by stable-ts in CI (tools/book-pipeline/align/transcribe.py);
// here the heard words are matched to the book's words, so the book text stays the master.
export const MIN_CONF = 0.8;

/** Plain lower-case word tokens: no accents, no punctuation. */
export function tokens(text) {
  return (text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** [{w, s, e}] Whisper words -> [{t, s, e}] tokens; a word like "don't" gives two tokens. */
export function transcriptTokens(words) {
  const out = [];
  for (const w of words || []) for (const t of tokens(w.w)) out.push({ t, s: w.s, e: w.e });
  return out;
}

/** Longest common subsequence: for each book token, the index of the heard token it matches, or -1. */
export function alignTokens(book, heard) {
  const n = book.length;
  const m = heard.length;
  const match = new Array(n).fill(-1);
  if (!n || !m) return match;
  const w = m + 1;
  const L = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i * w + j] = book[i] === heard[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (book[i] === heard[j]) {
      match[i++] = j++;
    } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) i++;
    else j++;
  }
  return match;
}

const round = (x) => Math.round(x * 100) / 100;

/**
 * pages: the book pages one recording covers, in order. words: that recording's [{w, s, e}].
 * -> Map seq -> { audio: {rec, start, end, conf} } or { voice: "device" } for text pages.
 */
export function pageTimings(pages, words, rec) {
  const heard = transcriptTokens(words);
  const bookTok = [];
  const owner = [];
  for (const p of pages) for (const t of tokens(p.text)) { bookTok.push(t); owner.push(p.seq); }
  const match = alignTokens(bookTok, heard.map((h) => h.t));
  const out = new Map();
  let prevEnd = 0;
  for (const p of pages) {
    if (!p.text) continue;
    const idx = [];
    let total = 0;
    owner.forEach((s, k) => { if (s === p.seq) { total++; if (match[k] >= 0) idx.push(match[k]); } });
    const conf = total ? idx.length / total : 0;
    if (conf < MIN_CONF) { out.set(p.seq, { voice: "device" }); continue; }
    let start = heard[idx[0]].s;
    const end = heard[idx[idx.length - 1]].e;
    if (start < prevEnd) start = prevEnd;
    if (!(end > start)) { out.set(p.seq, { voice: "device" }); continue; }
    out.set(p.seq, { audio: { rec, start: round(start), end: round(end), conf: round(conf) } });
    prevEnd = end;
  }
  return out;
}

/**
 * Write page audio into chapter files and the narration block into book.json (in memory).
 * narration: {kind, reader, project, licence?, recordings: [{id, url, chapters: [n...]}]}
 * transcripts: {id: words[] | null}. Pages of a recording with no transcript get the device voice.
 */
export function applyNarration({ book, chapters, narration, transcripts }) {
  const byN = new Map(chapters.map((c) => [c.chapter, c]));
  const missing = [];
  let narrated = 0;
  book.narration = {
    kind: narration.kind,
    reader: narration.reader,
    project: narration.project,
    licence: narration.licence || "LibriVox recordings are in the public domain",
    recordings: Object.fromEntries(narration.recordings.map((r) => [r.id, r.url])),
  };
  const covered = new Set(narration.recordings.flatMap((r) => r.chapters));
  for (const c of chapters) {
    if (covered.has(c.chapter)) continue;
    for (const p of c.pages) { delete p.audio; delete p.voice; if (p.text) p.voice = "device"; }
  }
  for (const r of narration.recordings) {
    const pages = r.chapters.flatMap((n) => byN.get(n)?.pages || []);
    for (const p of pages) { delete p.audio; delete p.voice; }
    const words = transcripts[r.id];
    if (!words) {
      missing.push(r.id);
      for (const p of pages) if (p.text) p.voice = "device";
      continue;
    }
    for (const [seq, t] of pageTimings(pages, words, r.id)) {
      const p = pages.find((x) => x.seq === seq);
      Object.assign(p, t);
      if (t.audio) narrated++;
    }
  }
  return { missing, narrated };
}
