import test from "node:test";
import assert from "node:assert/strict";
import { commonsFilesIn, judgeLicence, checkCommonsFiles } from "../tools/media-check/commons.mjs";

test("finds Commons file names, thumbs included, once each", () => {
  const t = `"https://upload.wikimedia.org/wikipedia/commons/1/17/Thomson-PP01.jpg" x
  https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Alice-white-rabbit.jpg/320px-a.jpg
  'https://upload.wikimedia.org/wikipedia/commons/1/17/Thomson-PP01.jpg' https://example.com/a.jpg
  https://upload.wikimedia.org/wikipedia/commons/3/3a/Alice_par_John_Tenniel_%C3%A9.png`;
  assert.deepEqual(commonsFilesIn(t), ["Alice-white-rabbit.jpg", "Alice_par_John_Tenniel_é.png", "Thomson-PP01.jpg"]);
});

test("allows only public domain, CC0 and CC BY", () => {
  for (const ok of ["Public domain", "PD-old-100", "PDM 1.0", "CC0", "CC BY 3.0", "CC BY 4.0"]) assert.equal(judgeLicence(ok), "ok", ok);
  assert.match(judgeLicence("CC BY-NC 4.0"), /not allowed/);
  assert.match(judgeLicence("CC BY-ND 2.0"), /not allowed/);
  assert.match(judgeLicence("CC BY-SA 4.0"), /share-alike/);
  assert.match(judgeLicence("GFDL"), /unknown licence/);
  assert.match(judgeLicence(""), /no licence/);
  assert.match(judgeLicence(undefined), /no licence/);
});

test("reads the Commons API answer, with missing files and name normalising", async () => {
  const calls = [];
  const fake = async (url) => {
    calls.push(url);
    return {
      ok: true,
      json: async () => ({
        query: {
          normalized: [{ from: "File:Houn_29.jpg", to: "File:Houn 29.jpg" }],
          pages: {
            "1": { title: "File:Houn 29.jpg", imageinfo: [{ extmetadata: { LicenseShortName: { value: "Public domain" } } }] },
            "-1": { title: "File:Gone.jpg", missing: "" },
            "2": { title: "File:NC.jpg", imageinfo: [{ extmetadata: { LicenseShortName: { value: "CC BY-NC 4.0" } } }] },
            "3": { title: "File:Bare.jpg", imageinfo: [{}] },
          },
        },
      }),
    };
  };
  const r = await checkCommonsFiles(["Houn_29.jpg", "Gone.jpg", "NC.jpg", "Bare.jpg"], fake);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /titles=File%3AHoun_29\.jpg%7CFile%3AGone\.jpg/);
  assert.deepEqual(r.map((x) => [x.file, x.verdict.split(":")[0]]), [
    ["Bare.jpg", "no licence on the file page"],
    ["Gone.jpg", "missing on Commons"],
    ["Houn_29.jpg", "ok"],
    ["NC.jpg", "not allowed"],
  ]);
  const many = Array.from({ length: 41 }, (_, i) => `f${i}.jpg`);
  const empty = async () => ({ ok: true, json: async () => ({}) });
  assert.deepEqual(await checkCommonsFiles(many, empty), []);
  await assert.rejects(checkCommonsFiles(["a.jpg"], async () => ({ ok: false, status: 503 })), /503/);
});
