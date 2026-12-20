# YNAB MCP

A local [Model Context Protocol](https://modelcontextprotocol.io) server for [YNAB](https://www.ynab.com). It gives Claude Code, Claude Desktop and other MCP clients live access to your budget (accounts, categories, goals, transactions, scheduled transactions, payees, months) through the official [`ynab` JavaScript SDK](https://github.com/ynab/ynab-sdk-js).

- **Runs on your machine over stdio.** No hosted service, nothing to deploy.
- **Your token stays in the macOS Keychain.** It is never written to a config file.
- **Covers the whole YNAB API** that the installed SDK exposes: 48 tools, read and write.

> Not affiliated with or endorsed by YNAB. "YNAB" is a trademark of YNAB LLC. Use of the YNAB API is subject to the YNAB API Terms of Service (see [api.ynab.com](https://api.ynab.com)).

## ⚠️ Read this first

These tools can **create, change and delete** data in your budget (transactions, categories, goals, payees). An AI client will call them when asked to, and sometimes when it decides to. Review write actions before approving them, and keep regular backups of your budget. A YNAB Personal Access Token grants **full access to your YNAB account**: treat it like a password.

## Requirements

- **macOS.** The token is read from the macOS Keychain with the `security` command.
- **Node.js 22 or later** (required by `ynab` SDK 5.x). Claude Desktop runs the bundle on its own built-in Node.js.
- A **YNAB Personal Access Token**: in YNAB, go to **Account Settings → Developer Settings → New Token**.

## Setup

```sh
git clone https://github.com/darrenbkl/ynab-mcp.git
cd ynab-mcp
npm install
```

Store your token in the Keychain (the default service name is `ynab-mcp`):

```sh
security add-generic-password -a "$USER" -s ynab-mcp -w "<YNAB_PERSONAL_ACCESS_TOKEN>" -U
```

Find your **plan (budget) id**: open your budget at [app.ynab.com](https://app.ynab.com); the id is the long string in the URL, `https://app.ynab.com/<plan-id>/budget`. The YNAB API also accepts `last-used` in place of an id.

## Use it

### Claude Code

```sh
claude mcp add ynab -s user -- node /absolute/path/to/ynab-mcp/src/server.js --plan-id <plan-id>
```

Or in a project-scoped `.mcp.json` (see `.mcp.example.json`):

```json
{
  "mcpServers": {
    "ynab": {
      "command": "node",
      "args": ["/absolute/path/to/ynab-mcp/src/server.js", "--plan-id", "<plan-id>"]
    }
  }
}
```

### Claude Desktop

Build the bundle with `npm run bundle` (or download `ynab-mcp.mcpb` from the [Releases](https://github.com/darrenbkl/ynab-mcp/releases) page), then double-click it or drag it into **Settings → Extensions**. Fill in your plan id; leave the Keychain fields at their defaults. The first time it runs, macOS may ask whether `security` can read the Keychain item: choose **Always Allow**.

### Configuration

Every setting can come from a CLI flag or an environment variable:

| Flag | Environment variable | Default |
|---|---|---|
| `--plan-id` | `YNAB_PLAN_ID` | `default` |
| `--keychain-service` | `YNAB_KEYCHAIN_SERVICE` | `ynab-mcp` |
| `--keychain-account` | `YNAB_KEYCHAIN_ACCOUNT` | *(any account)* |
| `--api-base-url` | `YNAB_API_BASE_URL` | `https://api.ynab.com/v1` |

Tools also accept an optional `plan_id` argument to work on a different budget per call.

## Development

| Script | Does |
|---|---|
| `npm test` | Unit tests (no network) |
| `npm run sync-manifest` | Rewrites the tool list in `manifest.json` and this README from the code (`-- --check` to verify only) |
| `YNAB_PLAN_ID=<id> npm run live-check` | Read-only smoke test of the real server against the real YNAB API |
| `npm run bundle` | Checks sync and tests, then builds a fresh `ynab-mcp.mcpb` (a zip of the server, its dependencies and `manifest.json`) |

Upgrading the SDK, adding tools or shipping a new bundle: see [UPGRADING.md](UPGRADING.md). Changes by version: [CHANGELOG.md](CHANGELOG.md).

## Tools

This MCP exposes all endpoint wrappers available in the installed `ynab` SDK 5.1.0. It includes user, plan, account, category, payee, payee location, month, money movement, transaction, scheduled transaction, import, and deprecated bulk transaction endpoints.

- `get_user` - Get the authenticated YNAB user.
- `list_plans` - List YNAB plans/budgets, optionally including accounts.
- `get_plan` - Get one YNAB plan/budget by id.
- `get_plan_settings` - Get settings for one YNAB plan/budget.
- `list_accounts` - List all accounts in the plan with current balances and cleared/uncleared amounts.
- `get_account` - Get a single account by id.
- `create_account` - Create an account. Supply account object or name/type/balance_milliunits.
- `list_categories` - List categories grouped by category group.
- `get_category` - Get a single category by id.
- `get_month_category` - Get a category for a specific month.
- `create_category` - Create a category. Supply category object or category fields.
- `update_category` - Update a category by id. Supply category object or category fields.
- `update_month_category` - Update the assigned/budgeted amount for a category in a specific month.
- `create_category_group` - Create a category group.
- `update_category_group` - Update a category group.
- `list_payees` - List payees in the plan. Optional case-insensitive substring search on payee name.
- `get_payee` - Get a single payee by id.
- `create_payee` - Create a payee.
- `update_payee` - Update a payee: rename, hide, or set how its new transactions are categorized.
- `delete_payee` - Delete a payee. Its transactions, scheduled transactions, rename rules and locations move to replacement_payee_id; without one they are left with no payee. Transfer, Starting Balance and balance adjustment payees cannot be deleted.
- `list_payee_locations` - List payee locations.
- `get_payee_location` - Get a single payee location by id.
- `list_payee_locations_by_payee` - List payee locations for a payee.
- `list_months` - List budget months.
- `get_month` - Get one budget month.
- `get_budget_summary` - Get the budget month overview (income, budgeted, activity, to_be_budgeted). Defaults to current month.
- `list_money_movements` - List money movements.
- `list_money_movements_by_month` - List money movements for a month.
- `list_money_movement_groups` - List money movement groups.
- `list_money_movement_groups_by_month` - List money movement groups for a month.
- `list_transactions` - List transactions. Optionally filter by account_id, since_date, until_date, type, and server knowledge.
- `list_transactions_by_account` - List transactions for an account.
- `list_transactions_by_category` - List transactions for a category.
- `list_transactions_by_payee` - List transactions for a payee.
- `list_transactions_by_month` - List transactions for a month.
- `get_transaction` - Get a single transaction by id, including subtransactions.
- `create_transaction` - Create a single transaction. amount_milliunits uses YNAB milliunits.
- `create_transactions` - Create multiple transactions.
- `update_transaction` - Patch fields on an existing transaction. Only provided fields are sent.
- `update_transactions` - Update multiple transactions by id or import_id.
- `delete_transaction` - Delete a transaction by id.
- `import_transactions` - Import newly-linked transactions for the plan.
- `list_scheduled_transactions` - List all scheduled transactions in the plan. Optionally filter by account_id client-side.
- `get_scheduled_transaction` - Get a single scheduled transaction by id.
- `create_scheduled_transaction` - Create a scheduled transaction.
- `update_scheduled_transaction` - Update an existing scheduled transaction.
- `delete_scheduled_transaction` - Delete a scheduled transaction by id.
- `bulk_create_transactions_deprecated` - Call the deprecated bulk transaction creation endpoint.

Amounts use YNAB milliunits, so `-1230` means `-$1.23`.

## License

[MIT](LICENSE)
