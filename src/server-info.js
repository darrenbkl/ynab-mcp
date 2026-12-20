import { readFileSync } from "node:fs";

// Single source for the server's version: package.json (bundled alongside src/ in the .mcpb).
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

export const SERVER_NAME = "ynab";
export const SERVER_VERSION = pkg.version;
