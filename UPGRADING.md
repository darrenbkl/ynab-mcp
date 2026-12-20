# Upgrading and maintaining ynab-mcp

How to upgrade the `ynab` SDK, add tools, and ship a new bundle — plus the traps already hit once.
What changed in each version: [CHANGELOG.md](CHANGELOG.md). The SDK 4.1.0 → 5.1.0 upgrade was v0.3.0.

## How the server is used (two separate copies)

| Client | Runs | After a code change |
|---|---|---|
| **Claude Code** | `src/server.js` from your clone directly — registered with `claude mcp add` (stored in `~/.claude.json`) | Start a new session. Nothing to rebuild. |
| **Claude Desktop** | Its own **installed copy** of `ynab-mcp.mcpb` under `~/Library/Application Support/Claude/Claude Extensions/` | `npm run bundle`, then **reinstall** the `.mcpb` (Settings → Extensions). Editing `src/` does nothing until then. |

Both read the token from the macOS Keychain (service `ynab-mcp`). The token is never in a file.
Claude Desktop's log: `~/Library/Logs/Claude/mcp-server-YNAB MCP.log` — the server's `ready:` line shows its version, plan id, tool count and **Node version**.

## Upgrade the SDK — checklist

1. **Branch:** `git switch -c sdk-<version>`.
2. **Read the requirements first:** `npm view ynab@<version> engines`. SDK 5 raised Node from 18 to **22**. If it rises again, update `engines` in `package.json`, `compatibility.runtimes.node` in `manifest.json`, and `MIN_NODE_MAJOR` in `src/server.js` (a test checks the first two match the SDK).
3. **Diff the SDK's types before installing** — this is what finds the breaking changes:
   ```sh
   d=$(mktemp -d) && cd "$d" && npm pack ynab@<version> && tar xzf ynab-*.tgz
   # method signatures (positional parameter changes live here):
   diff <(cat ~/ynab-mcp/node_modules/ynab/dist/apis/*.d.ts) <(cat package/dist/apis/*.d.ts) | grep -E '^[<>]' | grep -vE '^[<>]\s*\*'
   # new / changed fields on request and response models:
   diff -r ~/ynab-mcp/node_modules/ynab/dist/models package/dist/models | grep -E '^[<>]' | grep -vE '^[<>]\s*(\*|/\*\*|$)'
   ```
4. **Watch for positional-parameter shifts.** The SDK's convenience methods take *positional* arguments, and `src/tools.js` calls them positionally. **SDK 5 inserted `untilDate` after `sinceDate` in every `getTransactions*` method** — without a fix, the `type` filter (unapproved/uncategorized) silently landed in the date slot. Nothing errors; results are just wrong. Any changed signature in step 3 means re-checking every call site with `grep -n 'api\.<namespace>\.<method>' src/tools.js`.
5. **Install:** `npm install ynab@<version> --save`.
6. **Expose what's new** in `src/tools.js`: new writable fields on `Save*`/`Existing*` models (add to the tool's `inputSchema` and payload builder), new API methods (new tool). Use the SDK's enums (`Object.values(ynab.<Enum>)`) rather than hard-coding values. Add a test per change in `test/tools.test.js` — the fake API records every call's positional `args`, so assert the exact argument array.
7. **Bump the version** in `package.json` only. The server reads it from there (`src/server-info.js`); `npm run sync-manifest` copies it into `manifest.json`. Add the version's entry to `CHANGELOG.md`.
8. **Sync and test:** `npm run sync-manifest && npm test`.
9. **Live check (read-only):** `YNAB_PLAN_ID=<plan id> npm run live-check`. It drives the real server over MCP stdio against the real API: date range bounds, the `type` filter's argument position, the payee fields, the Keychain path. It changes nothing in YNAB.
10. **Bundle:** `npm run bundle` (refuses to build if the manifest is stale or a test fails).
11. **Commit, merge, tag** (`git tag v<version>`), push with tags, and attach `ynab-mcp.mcpb` to a GitHub Release. Then reinstall the bundle in Claude Desktop and check its log's `ready:` line.

## Adding or changing a tool

Edit `src/tools.js`, add a test, then `npm run sync-manifest` — it rewrites the tool list in `manifest.json` and `README.md` from the code. `test/manifest.test.js` fails if you forget, and `npm run bundle` refuses to build.

## Traps already hit

- **Claude Desktop passes blank optional settings as literal text.** An optional `user_config` field left empty arrives as `"${user_config.keychain_account}"`, not as nothing. It was used as a Keychain account name and the token lookup failed (fixed in 0.3.0). `loadConfig` now treats blank values and unresolved `${…}` placeholders as unset — keep that if config handling is touched.
- **"No YNAB token found" used to mean any Keychain failure.** It now only appears for `security` exit 44 (item not found); access-denied or locked-keychain errors are reported as-is.
- **`zip -r` adds to an existing archive** instead of replacing it, so stale files survived rebuilds. The `bundle` script deletes the old `.mcpb` first.
- **You can't ask Claude Desktop's built-in Node its version from the shell** (`ELECTRON_RUN_AS_NODE` is fused off; it launches the app instead). Read the `node=` field on the server's `ready:` log line.
- **Unknown tool arguments are ignored, not rejected.** Each tool sends only the fields in its `inputSchema`, so a misspelled or guessed name (`goal_target` instead of `goal_target_milliunits`, `amount` instead of `amount_milliunits`) does nothing, and the response shows the unchanged value. Re-read the response after every write. (Rejecting unknown arguments would be a worthwhile improvement.)
- **The API is still `https://api.ynab.com/v1`.** YNAB has only ever had v1; SDK majors change the client, not the API version. Spec version is in the SDK's generated files (`OpenAPI document: 1.0.0`).

## YNAB API behaviour (not server bugs)

These are the API's own rules, worth knowing before writing to a real budget:
- Writing a category's `goal_target` re-stamps the goal's creation month (resets "funded so far" on yearly set-aside goals).
- Hiding/deleting categories and deleting goals are not in the API. **Goal cadence became settable in SDK 5 via `goal_frequency`** (monthly/weekly/yearly; yearly needs `goal_target_date`).
