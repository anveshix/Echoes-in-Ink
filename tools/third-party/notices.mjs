#!/usr/bin/env node
// Whole-app licence audit (Dec 26, stage 3): write THIRD_PARTY_LICENSES.md for the packages that
// Vite bundles into the website, with each package's own licence text (MIT asks for this).
// Usage: node tools/third-party/notices.mjs [pkg ...]   (default: the site's runtime packages)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const pkgs = process.argv.slice(2).length ? process.argv.slice(2) : ["react", "react-dom", "scheduler", "tailwindcss"];
const out = [
  "# Third-party licences (तृतीय-पक्ष लाइसेंस)",
  "",
  "Code from these packages is bundled into the Echoes in Ink website. Each keeps its own licence.",
  "Made by `node tools/third-party/notices.mjs`; run it again after updating dependencies.",
  "",
];
for (const name of pkgs) {
  const dir = path.join(root, "node_modules", name);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
  const file = fs.readdirSync(dir).find((f) => /^licen[cs]e(\.md|\.txt)?$/i.test(f));
  if (!file) throw new Error(`${name} has no licence file`);
  out.push(`## ${name} ${meta.version} (${meta.license})`, "", "```", fs.readFileSync(path.join(dir, file), "utf8").trim(), "```", "");
}
fs.writeFileSync(path.join(root, "THIRD_PARTY_LICENSES.md"), out.join("\n"));
console.log(`THIRD_PARTY_LICENSES.md: ${pkgs.join(", ")}`);
