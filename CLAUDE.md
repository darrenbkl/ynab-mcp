# ynab-mcp — notes for Claude

Local MCP server wrapping the official `ynab` JS SDK. Used by Claude Code (runs `src/` directly) and Claude Desktop (runs an installed copy of `ynab-mcp.mcpb`).

- **Read `UPGRADING.md` before upgrading the SDK, adding a tool, or touching config/Keychain code.** It has the checklist and the traps already hit (positional-argument shifts, MCPB `${…}` placeholders, `zip` appending).
- After changing tools: `npm run sync-manifest && npm test`. Before shipping: `YNAB_PLAN_ID=<id> npm run live-check` (read-only), then `npm run bundle`.
- **Never print or log the YNAB token.** It lives in the macOS Keychain (service `ynab-mcp`); read it only through `src/context.js`.
- Live checks against the user's budget must stay read-only. Don't call create/update/delete tools to "test" against the real plan.
- Version lives only in `package.json`; everything else derives from it.
