#!/usr/bin/env node
// Usage: node tools/media-check/cli.mjs <file>...  -> exit 1 if any Commons file is missing or not PD/CC0/CC BY.
import fs from "node:fs";
import { commonsFilesIn, checkCommonsFiles } from "./commons.mjs";

const files = [...new Set(process.argv.slice(2).flatMap((p) => commonsFilesIn(fs.readFileSync(p, "utf8"))))].sort();
const results = await checkCommonsFiles(files);
let bad = 0;
for (const r of results) {
  const by = r.artist ? ` by ${r.artist.slice(0, 80)}` : "";
  console.log(`${r.verdict === "ok" ? "ok  " : "FAIL"} ${r.file}${r.licence ? ` (${r.licence})` : ""}${by}${r.verdict === "ok" ? "" : ` - ${r.verdict}`}`);
  if (r.verdict !== "ok") bad++;
}
console.log(`${results.length} Commons files checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
