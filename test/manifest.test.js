import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expectedTools } from "../scripts/sync-manifest.mjs";
import { SERVER_VERSION } from "../src/server-info.js";

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));

test("manifest.json tool list matches the code (run `npm run sync-manifest` if this fails)", () => {
  assert.deepEqual(read("manifest.json").tools, expectedTools());
});

test("manifest.json, package.json and the server report the same version", () => {
  const pkg = read("package.json");
  assert.equal(read("manifest.json").version, pkg.version);
  assert.equal(SERVER_VERSION, pkg.version);
});

test("manifest and package.json require the same Node major as the SDK", () => {
  const sdkNode = read("node_modules/ynab/package.json").engines?.node ?? "";
  const major = (range) => Number(String(range).match(/\d+/)?.[0]);
  assert.equal(major(read("package.json").engines.node), major(sdkNode));
  assert.equal(major(read("manifest.json").compatibility.runtimes.node), major(sdkNode));
});
