# YNAB MCP

A local Model Context Protocol server for YNAB. It exposes live YNAB tools over stdio through the official `ynab` JavaScript SDK, including all endpoint wrappers available in the installed SDK.

## Requirements

Node.js 22 or later (required by `ynab` SDK 5.x). Claude Desktop runs the bundle on its built-in Node.js.

**Upgrading the SDK, adding tools or shipping a new bundle: see [UPGRADING.md](UPGRADING.md).**

| Script | Does |
|---|---|
| `npm test` | Unit tests (no network) |
| `npm run sync-manifest` | Rewrites the tool list in `manifest.json` + this README from the code (`-- --check` to verify only) |
| `YNAB_PLAN_ID=<id> npm run live-check` | Read-only smoke test of the real server against the real YNAB API |
| `npm run bundle` | Checks sync + tests, then builds a fresh `ynab-mcp.mcpb` |

## Setup

Install dependencies:

```sh
npm install
```

Store your YNAB Personal Access Token in macOS Keychain. The default service name is `ynab-mcp`.

```sh
security add-generic-password -a "$USER" -s ynab-mcp -w "<YNAB_PERSONAL_ACCESS_TOKEN>" -U
```

## Run

```sh
npm start -- --plan-id <ynab-plan-id>
```

Configuration can come from CLI flags or environment variables:

- `--plan-id`, `YNAB_PLAN_ID`
- `--api-base-url`, `YNAB_API_BASE_URL`
- `--keychain-service`, `YNAB_KEYCHAIN_SERVICE`
- `--keychain-account`, `YNAB_KEYCHAIN_ACCOUNT`

## MCP Config

For a project-scoped `.mcp.json`:

```json
{
  "mcpServers": {
    "ynab": {
      "command": "node",
      "args": [
        "/absolute/path/to/ynab-mcp/src/server.js",
        "--plan-id",
        "<YOUR_YNAB_PLAN_ID>"
      ]
    }
  }
}
```

## MCP Bundle

The distributable bundle is `ynab-mcp.mcpb`. It is a zip archive containing this server, bundled Node dependencies, and `manifest.json`.

Create or refresh it with:

```sh
npm run bundle
```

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
