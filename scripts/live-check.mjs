#!/usr/bin/env node
// Read-only smoke test against the real YNAB API, through the real server over MCP stdio,
// the same way Claude Code / Claude Desktop talk to it.
//
//   YNAB_PLAN_ID=<plan id> npm run live-check
//   npm run live-check -- --plan-id <plan id>
//
// It only calls list/get tools: nothing in YNAB is created, changed or deleted.
// Output is counts and pass/fail lines only: no balances, payee names or amounts,
// and never the token.
//
// It deliberately starts the server with YNAB_KEYCHAIN_ACCOUNT set to an unresolved
// "${user_config.keychain_account}" placeholder, because that is what Claude Desktop
// passes when the optional Keychain Account field is left blank (see UPGRADING.md).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const argIndex = process.argv.indexOf("--plan-id");
const planId = argIndex > -1 ? process.argv[argIndex + 1] : process.env.YNAB_PLAN_ID;
if (!planId) {
  console.error("Give a plan id: YNAB_PLAN_ID=<id> npm run live-check  (or -- --plan-id <id>)");
  process.exit(2);
}

const isoDate = (d) => d.toISOString().slice(0, 10);
const today = new Date();
const daysAgo = (n) => isoDate(new Date(today.getTime() - n * 86400000));

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(root, "src/server.js")],
  env: {
    ...process.env,
    YNAB_PLAN_ID: planId,
    YNAB_KEYCHAIN_ACCOUNT: "${user_config.keychain_account}"
  },
  stderr: "inherit"
});
const client = new Client({ name: "ynab-mcp-live-check", version: "1" });

let failures = 0;
async function check(label, fn) {
  try {
    const detail = await fn();
    console.log(`  ok   ${label}${detail ? ` — ${detail}` : ""}`);
  } catch (error) {
    failures += 1;
    console.log(`  FAIL ${label} — ${error.message}`);
  }
}
async function call(name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw new Error(result.content?.[0]?.text ?? "tool error");
  return JSON.parse(result.content[0].text);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

await client.connect(transport);
console.log("Live check (read-only):");

await check("tool list matches manifest.json", async () => {
  const names = (await client.listTools()).tools.map((t) => t.name);
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8")).tools.map((t) => t.name);
  assert(JSON.stringify(names) === JSON.stringify(manifest), "server and manifest tool lists differ");
  return `${names.length} tools`;
});

await check("Keychain token + auth (get_user)", async () => {
  const user = await call("get_user");
  assert(user?.id, "no user id returned");
});

await check("list_accounts", async () => `${(await call("list_accounts")).length} accounts`);

await check("get_budget_summary (current month)", async () => {
  const month = await call("get_budget_summary");
  assert(month?.month, "no month returned");
  return month.month;
});

await check("list_transactions since_date + until_date bound the range", async () => {
  const since = daysAgo(14);
  const until = daysAgo(7);
  const txs = await call("list_transactions", { since_date: since, until_date: until });
  assert(txs.every((t) => t.date >= since && t.date <= until), "transactions outside the range came back");
  return `${txs.length} in ${since}..${until}`;
});

await check("list_transactions type filter (argument order)", async () => {
  const txs = await call("list_transactions", { since_date: daysAgo(60), type: "unapproved" });
  assert(txs.every((t) => t.approved === false), "approved transactions came back: type landed in the wrong slot");
  return `${txs.length} unapproved in the last 60 days`;
});

await check("list_payees exposes categorization fields", async () => {
  const payees = await call("list_payees");
  const regular = payees.filter((p) => !p.transfer_account_id);
  assert(regular.length > 0, "no payees");
  assert(regular.every((p) => "categorization" in p), "payees lack 'categorization' (SDK older than 5.x?)");
  return `${payees.length} payees`;
});

await check("list_categories + get_category", async () => {
  const groups = await call("list_categories");
  const first = groups.flatMap((g) => g.categories ?? []).find((c) => !c.deleted);
  assert(first, "no categories");
  const category = await call("get_category", { category_id: first.id });
  assert(category?.id === first.id, "get_category returned a different id");
  return `${groups.length} groups`;
});

await check("list_scheduled_transactions", async () => `${(await call("list_scheduled_transactions")).length} scheduled`);

await client.close();
console.log(failures ? `\n${failures} check(s) failed.` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
