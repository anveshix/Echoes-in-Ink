// Stage 3 (build) — Unit 4a: Wikisource/Commons API client. Node stdlib fetch only.
// Runs in GitHub Actions (this cloud session cannot reach Wikisource).
import { stripNoinclude, htmlToPage, decodeEntities } from "./text.mjs";

const UA = "book-pipeline/1.0 (static site build; Node fetch)";
const BATCH = 50;

export function licenseFromMeta(meta) {
  const v = (k) => decodeEntities(String(meta?.[k]?.value ?? "").replace(/<[^>]+>/g, "")).trim();
  return { license: v("LicenseShortName"), licenseUrl: v("LicenseUrl"), artist: v("Artist") };
}

export function createWikisourceClient({ site, fetchImpl = globalThis.fetch, delayMs = 400, retryBaseMs = 2000, maxTries = 6 }) {
  const api = `https://${site}/w/api.php`;
  const sleep = (ms) => (ms ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

  async function once(params, post) {
    const all = { format: "json", formatversion: "2", maxlag: "5", ...params };
    const body = new URLSearchParams(all);
    return post
      ? fetchImpl(api, { method: "POST", headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() })
      : fetchImpl(`${api}?${body}`, { headers: { "User-Agent": UA } });
  }

  /** One API call, polite: waits between calls, backs off on 429/503/maxlag. */
  async function call(params, { post = false } = {}) {
    for (let attempt = 1; ; attempt++) {
      const res = await once(params, post);
      const busy = res.status === 429 || res.status === 503;
      const json = busy ? null : res.ok ? await res.json() : null;
      const lag = json?.error?.code === "maxlag";
      if ((busy || lag) && attempt < maxTries) {
        const after = Number(res.headers?.get?.("retry-after"));
        await sleep(Number.isFinite(after) && after > 0 ? after * 1000 : retryBaseMs * 2 ** (attempt - 1));
        continue;
      }
      if (!res.ok) throw new Error(`Wikisource API HTTP ${res.status}`);
      if (json.error) throw new Error(`Wikisource API error: ${json.error.info || json.error.code}`);
      await sleep(delayMs);
      return json;
    }
  }

  const content = (p) => p?.revisions?.[0]?.slots?.main?.content ?? p?.revisions?.[0]?.content ?? "";

  async function wikitext(title) {
    const j = await call({ action: "query", titles: title, prop: "revisions", rvprop: "content", rvslots: "main" });
    return content(j.query?.pages?.[0]);
  }

  /** Main page + all its subpages: [{ title, wikitext }]. */
  async function chapterPages(title) {
    const out = [{ title, wikitext: await wikitext(title) }];
    let cont = {};
    do {
      const j = await call({
        action: "query",
        generator: "allpages",
        gapnamespace: "0",
        gapprefix: `${title}/`,
        gaplimit: "50",
        prop: "revisions",
        rvprop: "content",
        rvslots: "main",
        ...cont,
      });
      for (const p of j.query?.pages || []) out.push({ title: p.title, wikitext: content(p) });
      cont = j.continue || null;
    } while (cont);
    return out;
  }

  async function pageCount(index) {
    const j = await call({ action: "query", titles: `File:${index}`, prop: "imageinfo", iiprop: "size|url" });
    const info = j.query?.pages?.[0]?.imageinfo?.[0];
    if (!info?.pagecount) throw new Error(`No page count for File:${index}`);
    return { pages: info.pagecount, scanUrl: info.descriptionurl || "" };
  }

  async function renderBody(seq, index, body) {
    if (!body.trim()) return { text: "", images: [] };
    const j = await call(
      { action: "parse", title: `Page:${index}/${seq}`, text: body, contentmodel: "wikitext", prop: "text", disablelimitreport: "1", disableeditsection: "1" },
      { post: true },
    );
    return htmlToPage(j.parse?.text ?? "");
  }

  /** Map(seq -> { exists, quality, text, images }) for scan pages 1..count. */
  async function fetchPages(index, count) {
    const out = new Map();
    for (let start = 1; start <= count; start += BATCH) {
      const seqs = [];
      for (let s = start; s < start + BATCH && s <= count; s++) seqs.push(s);
      const j = await call({
        action: "query",
        titles: seqs.map((s) => `Page:${index}/${s}`).join("|"),
        prop: "revisions|proofread",
        rvprop: "content",
        rvslots: "main",
      });
      const byTitle = new Map((j.query?.pages || []).map((p) => [p.title, p]));
      for (const s of seqs) {
        const p = byTitle.get(`Page:${index}/${s}`);
        if (!p || p.missing) {
          out.set(s, { exists: false, quality: null, text: "", images: [] });
          continue;
        }
        const rendered = await renderBody(s, index, stripNoinclude(content(p)));
        out.set(s, { exists: true, quality: p.proofread?.quality ?? null, ...rendered });
      }
    }
    return out;
  }

  /** Map(file -> { thumbUrl, descriptionUrl, license, licenseUrl, artist }) from Commons/local. */
  async function imageInfo(files, width = 1600) {
    const out = new Map();
    const list = [...new Set(files)];
    for (let i = 0; i < list.length; i += BATCH) {
      const chunk = list.slice(i, i + BATCH);
      const j = await call({
        action: "query",
        titles: chunk.map((f) => `File:${f}`).join("|"),
        prop: "imageinfo",
        iiprop: "url|extmetadata",
        iiurlwidth: String(width),
      });
      for (const p of j.query?.pages || []) {
        const info = p.imageinfo?.[0];
        if (!info) continue;
        const file = p.title.replace(/^File:/, "");
        const rec = {
          thumbUrl: info.thumburl || info.url,
          descriptionUrl: info.descriptionurl || "",
          ...licenseFromMeta(info.extmetadata),
        };
        out.set(file, rec);
        out.set(file.replace(/ /g, "_"), rec);
      }
    }
    return out;
  }

  return { call, wikitext, chapterPages, pageCount, fetchPages, imageInfo };
}
