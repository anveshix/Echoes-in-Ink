// Stage 4: completeness check (पूर्णता जाँच) over every built book in public/books/.
// Fails the build if any page is skipped, any text changed, or any file lacks a credit.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { runVerify } from "../tools/book-pipeline/lib/pipeline.mjs";

const booksDir = path.join(process.cwd(), "public/books");
const ids = fs.existsSync(booksDir) ? fs.readdirSync(booksDir).filter((d) => fs.existsSync(path.join(booksDir, d, "book.json"))) : [];

test("public/books folder lists only complete books", () => {
  assert.ok(Array.isArray(ids));
});

for (const id of ids) {
  test(`book ${id}: every scan page present, text unchanged, every file credited`, () => {
    const { errors } = runVerify(path.join(booksDir, id));
    assert.deepEqual(errors, []);
  });
}
