# Changelog

All notable changes to this project. Format based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- `LICENSE` (MIT), `CHANGELOG.md`, and a README written for new users: setup, finding your plan id, Claude Code and Claude Desktop instructions, and a warning that the tools can write to and delete from your budget.
- Repository, homepage and support links in `package.json` and `manifest.json`.

## [0.3.0] - 2026-12-20

### Changed
- **Upgraded the `ynab` SDK from 4.1.0 to 5.1.0.** The YNAB API itself is still `v1`.
- **Requires Node.js 22 or later** (an SDK 5 requirement). The server exits with a clear message on older Node and logs its Node version at startup.
- The server reads its version from `package.json`; `manifest.json` is kept in step by `npm run sync-manifest`.

### Added
- `until_date` filter on every transaction list tool (`list_transactions`, `list_transactions_by_account`, `…_by_category`, `…_by_payee`, `…_by_month`).
- `goal_frequency` (`monthly` / `weekly` / `yearly`) on `create_category` and `update_category`: set a recurring target's cadence through the API.
- `hidden`, `categorization` (`history` / `fixed` / `none`) and `default_category_id` on `update_payee`.
- New `delete_payee` tool, with an optional replacement payee that inherits the history.
- `npm run sync-manifest` (with `-- --check`), `npm run live-check` (read-only smoke test against the real API), a test that fails when `manifest.json` drifts from the code, and `UPGRADING.md`.

### Fixed
- **Transaction list tools pass arguments in SDK 5's order.** SDK 5 inserted `untilDate` after `sinceDate`, so without this the `type` filter (unapproved / uncategorized) would land in the date slot without any error.
- **Claude Desktop with a blank Keychain Account setting.** Claude Desktop passes an empty optional setting as the literal text `${user_config.keychain_account}`, which was used as a Keychain account name, so the token lookup failed. Blank values and unresolved `${…}` placeholders now count as unset.
- **Misleading Keychain error.** "No YNAB token found" now only appears when the Keychain has no matching item, and names the account it looked for. Other failures (access denied, locked keychain) report the real error.
- `npm run bundle` deletes the previous `.mcpb` before zipping (`zip -r` added to the old archive), and refuses to build if the manifest is stale or a test fails.

## [0.2.0] - 2026-05-31

### Added
- First version: a stdio MCP server exposing every endpoint wrapper in `ynab` SDK 4.1.0 (47 tools), with the Personal Access Token read from the macOS Keychain, and an MCP Bundle (`.mcpb`) for Claude Desktop.

[Unreleased]: https://github.com/darrenbkl/ynab-mcp/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/darrenbkl/ynab-mcp/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/darrenbkl/ynab-mcp/releases/tag/v0.2.0
