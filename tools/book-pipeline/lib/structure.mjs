// Stage 3 (build) — Unit 2: how a scanned edition becomes chapters and pages.
// A "page" is one page of the scan (spec §3). Every scan page 1..N is kept.

function attr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s/>]+))`, "i");
  const m = re.exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

/** All <pages index=… from=… to=…/> transclusions in a mainspace wikitext. */
export function parsePagesTags(wikitext) {
  const out = [];
  for (const m of String(wikitext).matchAll(/<pages\b[^>]*\/?>/gi)) {
    const tag = m[0];
    const index = attr(tag, "index");
    const from = Number(attr(tag, "from"));
    const to = Number(attr(tag, "to"));
    if (index && Number.isInteger(from) && Number.isInteger(to) && from > 0 && to >= from) {
      out.push({ index, from, to });
    }
  }
  return out;
}

/** The `section =` value of a {{header}} template, or "". */
export function headerSection(wikitext) {
  const m = /\|\s*section\s*=\s*([^|}\n]*)/i.exec(String(wikitext));
  return m ? m[1].trim() : "";
}

/**
 * subpages: [{ title, wikitext }] (mainspace chapter pages).
 * Returns { index, chapters: [{ n, title, source, from, to }] } ordered by `from`.
 */
export function planChapters(subpages) {
  const found = [];
  for (const sp of subpages) {
    const tags = parsePagesTags(sp.wikitext);
    if (!tags.length) continue;
    const from = Math.min(...tags.map((t) => t.from));
    const to = Math.max(...tags.map((t) => t.to));
    const isMain = !String(sp.title).includes("/");
    const title = headerSection(sp.wikitext) || (isMain ? "Opening pages" : String(sp.title).split("/").pop());
    found.push({ index: tags[0].index, indexes: tags.map((t) => t.index), title, source: sp.title, from, to });
  }
  if (!found.length) throw new Error("planChapters: no <pages> tags found in any chapter page");
  const indexes = new Set(found.flatMap((f) => f.indexes));
  if (indexes.size > 1) {
    throw new Error(`planChapters: chapters come from more than one scan (${[...indexes].join(", ")})`);
  }
  found.sort((a, b) => a.from - b.from || a.to - b.to);
  return {
    index: found[0].index,
    chapters: found.map((f, i) => ({ n: i + 1, title: f.title, source: f.source, from: f.from, to: f.to })),
  };
}

const ROMAN = [
  [1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"],
  [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"],
];
export function toRoman(n) {
  let out = "";
  let v = Math.floor(n);
  for (const [k, s] of ROMAN) while (v >= k) { out += s; v -= k; }
  return out;
}

/**
 * Printed page labels from an Index page's <pagelist/> (ProofreadPage syntax, common subset):
 *  N=k restarts numbering at k; AtoB=roman|highroman sets style; AtoB=- blank; other text is literal.
 */
export function parsePagelist(indexWikitext, pageCount) {
  const labels = Array.from({ length: pageCount }, (_, i) => String(i + 1));
  const m = /<pagelist\b([^>]*)\/?>/i.exec(String(indexWikitext));
  if (!m) return labels;
  const entries = [];
  for (const a of m[1].matchAll(/(\d+)(?:to(\d+))?\s*=\s*(?:"([^"]*)"|(\S+?))(?=\s|\/|$)/g)) {
    const start = Number(a[1]);
    const end = a[2] ? Number(a[2]) : start;
    entries.push({ start, end, value: a[3] ?? a[4] });
  }
  const restarts = new Map();
  const styles = [];
  const literals = [];
  for (const e of entries) {
    if (/^\d+$/.test(e.value)) restarts.set(e.start, Number(e.value));
    else if (/^(roman|highroman|arabic)$/i.test(e.value)) styles.push(e);
    else literals.push(e);
  }
  let num = 1;
  for (let seq = 1; seq <= pageCount; seq++) {
    if (restarts.has(seq)) num = restarts.get(seq);
    const style = [...styles].reverse().find((s) => seq >= s.start && seq <= s.end);
    const lit = [...literals].reverse().find((s) => seq >= s.start && seq <= s.end);
    if (lit) labels[seq - 1] = lit.value === "-" || lit.value.toLowerCase() === "empty" ? "" : lit.value;
    else if (style && style.value.toLowerCase() === "roman") labels[seq - 1] = toRoman(num);
    else if (style && style.value.toLowerCase() === "highroman") labels[seq - 1] = toRoman(num).toUpperCase();
    else labels[seq - 1] = String(num);
    num += 1;
  }
  return labels;
}

/**
 * fetched: Map(seq -> { exists, quality, text, images }).
 * Returns one entry per scan page 1..pageCount, never fewer.
 * chapter 0 = front matter; chapters.length + 1 = end matter.
 */
export function buildPages({ pageCount, chapters, fetched, labels = [] }) {
  const first = chapters.length ? chapters[0].from : Infinity;
  const last = chapters.length ? chapters[chapters.length - 1].to : -Infinity;
  const pages = [];
  for (let seq = 1; seq <= pageCount; seq++) {
    const f = fetched.get(seq) || { exists: false, quality: null, text: "", images: [] };
    const owner = chapters.find((c) => seq >= c.from && seq <= c.to);
    let chapter;
    if (owner) chapter = owner.n;
    else if (seq < first) chapter = 0;
    else if (seq > last) chapter = chapters.length + 1;
    else chapter = [...chapters].reverse().find((c) => c.to < seq)?.n ?? 0; // gap between chapters
    const text = (f.text || "").trim();
    const images = f.images || [];
    let kind;
    if (!f.exists) kind = "missing";
    else if (!text && images.length) kind = "plate";
    else if (!text || f.quality === 0) kind = text ? "text" : "blank";
    else if (chapter === 0) kind = "front";
    else if (chapter === chapters.length + 1) kind = "back";
    else kind = "text";
    pages.push({
      seq,
      printed: labels[seq - 1] ?? String(seq),
      kind,
      chapter,
      quality: f.quality ?? null,
      text,
      images,
    });
  }
  return pages;
}
