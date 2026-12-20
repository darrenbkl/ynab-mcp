#!/usr/bin/env node
// Keeps manifest.json and README.md in step with the code.
//
//   npm run sync-manifest            rewrite manifest.json + README.md from the code
//   npm run sync-manifest -- --check exit 1 if either is out of date (used by `npm run bundle`)
//
// What it syncs:
//   - manifest.json "version"  <- package.json "version"
//   - manifest.json "tools"    <- name + description of every tool in buildTools()
//   - README.md tool list      <- the same, as "- `name` - description" lines
//   - README.md SDK version    <- installed node_modules/ynab version
//
// Claude Desktop shows the manifest's tool list, so a stale list means it advertises
// tools that don't exist (or hides ones that do).

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTools } from "../src/tools.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const check = process.argv.includes("--check");

export function expectedTools() {
  // buildTools only reads ctx when a tool runs, so a stub context is enough here.
  return buildTools({ api: {}, config: { plan_id: "sync" } }).map(({ name, description }) => ({
    name,
    description
  }));
}

function syncManifest(manifestText, pkg, tools) {
  const manifest = JSON.parse(manifestText);
  manifest.version = pkg.version;
  manifest.tools = tools;
  return JSON.stringify(manifest, null, 2) + "\n";
}

function syncReadme(readme, tools, sdkVersion) {
  const lines = readme.split("\n");
  const toolLine = /^- `[a-z_]+` - /;
  const first = lines.findIndex((line) => toolLine.test(line));
  if (first === -1) throw new Error("README.md: tool list not found");
  let last = first;
  while (last + 1 < lines.length && toolLine.test(lines[last + 1])) last += 1;
  lines.splice(first, last - first + 1, ...tools.map((t) => `- \`${t.name}\` - ${t.description}`));
  return lines
    .join("\n")
    .replace(/installed `ynab` SDK \d+(?:\.\d+)*/, `installed \`ynab\` SDK ${sdkVersion}`);
}

async function main() {
  const pkg = JSON.parse(read("package.json"));
  const sdkVersion = JSON.parse(read("node_modules/ynab/package.json")).version;
  const tools = expectedTools();

  const files = {
    "manifest.json": syncManifest(read("manifest.json"), pkg, tools),
    "README.md": syncReadme(read("README.md"), tools, sdkVersion)
  };

  const stale = Object.entries(files).filter(([file, text]) => read(file) !== text).map(([file]) => file);

  if (check) {
    if (stale.length) {
      console.error(`Out of date: ${stale.join(", ")}. Run: npm run sync-manifest`);
      process.exit(1);
    }
    console.log(`manifest.json and README.md match the code (${tools.length} tools, v${pkg.version}).`);
    return;
  }

  for (const file of stale) writeFileSync(join(root, file), files[file]);
  console.log(
    stale.length
      ? `Updated ${stale.join(", ")} (${tools.length} tools, v${pkg.version}, SDK ${sdkVersion}).`
      : `Already in sync (${tools.length} tools, v${pkg.version}).`
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
