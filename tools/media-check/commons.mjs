// Licence clean-up (Dec 26, stage 3): check every Wikimedia Commons file the app links to.
// Each file must exist and be public domain, CC0 or CC BY (no NC/ND/SA surprises).
export const COMMONS_PREFIX = "https://upload.wikimedia.org/wikipedia/commons/";

/** File names ("Thomson-PP01.jpg") from upload.wikimedia.org URLs found in a text. */
export function commonsFilesIn(text) {
  const out = new Set();
  const re = /https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^"'\s/)?#]+)/g;
  for (const m of text.matchAll(re)) out.add(decodeURIComponent(m[1]));
  return [...out].sort();
}

/** "ok" for PD / CC0 / CC BY, otherwise the reason. */
export function judgeLicence(shortName) {
  const s = (shortName || "").trim();
  if (!s) return "no licence on the file page";
  if (/\b(NC|ND)\b|non-?commercial|no-?deriv/i.test(s)) return `not allowed: ${s}`;
  if (/^public domain|^PD\b|^PDM|^CC0|^CC BY(?!-SA)\b/i.test(s)) return "ok";
  if (/^CC BY-SA/i.test(s)) return `share-alike, needs review: ${s}`;
  return `unknown licence: ${s}`;
}

/** Ask the Commons API about files, 40 at a time. fetchImpl is injected for tests. */
export async function checkCommonsFiles(files, fetchImpl = fetch) {
  const results = [];
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const url = "https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({
      action: "query", format: "json", prop: "imageinfo", iiprop: "extmetadata",
      titles: batch.map((f) => `File:${f}`).join("|"),
    });
    const res = await fetchImpl(url, { headers: { "User-Agent": "media-licence-check/1.0 (static site CI)" } });
    if (!res.ok) throw new Error(`Commons API answered ${res.status}`);
    const data = await res.json();
    const norm = new Map((data.query?.normalized || []).map((n) => [n.to, n.from]));
    for (const page of Object.values(data.query?.pages || {})) {
      const name = (norm.get(page.title) || page.title).replace(/^File:/, "");
      if (page.missing !== undefined || !page.imageinfo) { results.push({ file: name, verdict: "missing on Commons" }); continue; }
      const meta = page.imageinfo[0].extmetadata || {};
      const lic = meta.LicenseShortName?.value || "";
      results.push({ file: name, licence: lic, verdict: judgeLicence(lic) });
    }
  }
  return results.sort((a, b) => a.file.localeCompare(b.file));
}
