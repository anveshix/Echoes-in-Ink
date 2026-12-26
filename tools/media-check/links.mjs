// Stage 3 (build) — Unit C2: every remote picture and track the app links to must load.
const MEDIA = /\.(jpe?g|png|webp|gif|svg|mp3|ogg|m4a)$/i;
const UA = { "User-Agent": "media-link-check/1.0 (static site CI)" };

/** https links to pictures and audio in a text, once each, sorted. */
export function remoteMediaUrls(text) {
  const out = new Set();
  for (const m of text.matchAll(/https:\/\/[^"'\s)<>\\]+/g)) {
    const u = m[0];
    if (/^https:\/\/commons\.wikimedia\.org\/wiki\//.test(u)) continue; // a file page, not the file
    if (MEDIA.test(u.split(/[?#]/)[0])) out.add(u);
  }
  return [...out].sort();
}

/** A Commons thumbnail link (on upload. or the non-existent thumb. host) → the original file. */
export function originalCommonsUrl(url) {
  const m = url.match(/^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/([0-9a-f]\/[0-9a-f]{2}\/[^/]+)\/[^/]+$/);
  return m ? `https://upload.wikimedia.org/wikipedia/commons/${m[1]}` : url;
}

async function probe(url, fetchImpl) {
  try {
    let res = await fetchImpl(url, { method: "HEAD", headers: UA, redirect: "follow" });
    if (res.status === 405 || res.status === 403) {
      res = await fetchImpl(url, { method: "GET", headers: { ...UA, Range: "bytes=0-0" }, redirect: "follow" });
    }
    return { url, ok: res.ok, status: res.status };
  } catch (err) {
    const code = err?.cause?.code || (String(err?.message).match(/E[A-Z]+/) || [String(err?.message)])[0];
    return { url, ok: false, status: code };
  }
}

/** Check links a few at a time; results in the order given. */
export async function checkLinks(urls, fetchImpl = fetch, parallel = 6) {
  const out = new Array(urls.length);
  let next = 0;
  const worker = async () => { while (next < urls.length) { const i = next++; out[i] = await probe(urls[i], fetchImpl); } };
  await Promise.all(Array.from({ length: Math.min(parallel, urls.length) }, worker));
  return out;
}
