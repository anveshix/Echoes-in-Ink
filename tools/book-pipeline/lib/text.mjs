// Stage 3 (build) — Unit 1: text helpers. No dependencies (Node stdlib only).
import { createHash } from "node:crypto";

/** Canonical form used for checksums: NFC, plain quotes/dashes, single spaces. */
export function normalise(input) {
  if (!input) return "";
  return String(input)
    .normalize("NFC")
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u00AD\u200B\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function sha256(text) {
  return createHash("sha256").update(String(text), "utf8").digest("hex");
}

const NAMED = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0",
  mdash: "\u2014", ndash: "\u2013", hellip: "\u2026", lsquo: "\u2018",
  rsquo: "\u2019", ldquo: "\u201C", rdquo: "\u201D", shy: "\u00AD",
  thinsp: "\u2009", emsp: "\u2003", ensp: "\u2002", middot: "\u00B7",
};

export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return Object.prototype.hasOwnProperty.call(NAMED, e.toLowerCase()) ? NAMED[e.toLowerCase()] : m;
  });
}

/** Wikisource Page: wikitext keeps running heads/footers in <noinclude>; drop them. */
export function stripNoinclude(wikitext) {
  return String(wikitext).replace(/<noinclude>[\s\S]*?<\/noinclude>/gi, "").trim();
}

function fileFromHref(href) {
  const m = /\/wiki\/File:([^"?#]+)/.exec(href);
  if (!m) return null;
  let name = m[1];
  try {
    name = decodeURIComponent(name);
  } catch {
    /* keep raw */
  }
  return name.replace(/_/g, " "); // MediaWiki title form

}

/**
 * Turns MediaWiki parser HTML for one page body into plain text + image list.
 * Paragraphs become blank-line separated; <br> becomes a newline.
 */
export function htmlToPage(html) {
  let h = String(html || "");
  h = h
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<sup[^>]*class="[^"]*reference[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<span[^>]*class="[^"]*mw-editsection[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "");

  const images = [];
  // Figures with captions first, then bare file links.
  h = h.replace(/<figure[^>]*>([\s\S]*?)<\/figure>/gi, (_, inner) => {
    const href = /href="([^"]+)"/.exec(inner);
    const file = href ? fileFromHref(href[1]) : null;
    const capM = /<figcaption[^>]*>([\s\S]*?)<\/figcaption>/i.exec(inner);
    const caption = capM ? decodeEntities(capM[1].replace(/<[^>]+>/g, "")).trim() : "";
    if (file) images.push({ file, caption });
    return caption ? `\n\n${caption}\n\n` : "\n\n";
  });
  h = h.replace(/<a[^>]*href="([^"]*\/wiki\/File:[^"]*)"[^>]*>[\s\S]*?<\/a>/gi, (_, href) => {
    const file = fileFromHref(href);
    if (file) images.push({ file, caption: "" });
    return "";
  });

  h = h
    .replace(/\s*\n\s*/g, " ") // raw newlines in HTML are only spaces (poems use <br>)
    .replace(/<br\s*\/?>\s*/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|table|tr)>/gi, "\n\n")
    .replace(/<(p|div|h[1-6]|li|blockquote|table|tr)(\s[^>]*)?>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");

  const text = decodeEntities(h)
    .replace(/\u00A0/g, " ")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text, images };
}
