import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTools } from "../src/tools.js";

const EXPECTED_TOOLS = [
  "get_user",
  "list_plans",
  "get_plan",
  "get_plan_settings",
  "list_accounts",
  "get_account",
  "create_account",
  "list_categories",
  "get_category",
  "get_month_category",
  "create_category",
  "update_category",
  "update_month_category",
  "create_category_group",
  "update_category_group",
  "list_payees",
  "get_payee",
  "create_payee",
  "update_payee",
  "delete_payee",
  "list_payee_locations",
  "get_payee_location",
  "list_payee_locations_by_payee",
  "list_months",
  "get_month",
  "get_budget_summary",
  "list_money_movements",
  "list_money_movements_by_month",
  "list_money_movement_groups",
  "list_money_movement_groups_by_month",
  "list_transactions",
  "list_transactions_by_account",
  "list_transactions_by_category",
  "list_transactions_by_payee",
  "list_transactions_by_month",
  "get_transaction",
  "create_transaction",
  "create_transactions",
  "update_transaction",
  "update_transactions",
  "delete_transaction",
  "import_transactions",
  "list_scheduled_transactions",
  "get_scheduled_transaction",
  "create_scheduled_transaction",
  "update_scheduled_transaction",
  "delete_scheduled_transaction",
  "bulk_create_transactions_deprecated"
];

function fakeApi() {
  const calls = [];
  const api = { calls };
  for (const namespace of [
    "user",
    "plans",
    "accounts",
    "categories",
    "payees",
    "payeeLocations",
    "months",
    "moneyMovements",
    "transactions",
    "scheduledTransactions",
    "deprecated"
  ]) {
    api[namespace] = new Proxy({}, {
      get(_target, method) {
        if (typeof method === "symbol") return undefined;
        return (...args) => {
          calls.push({ namespace, method, args });
          return Promise.resolve(fakeResponse(namespace, method, args));
        };
      }
    });
  }
  return api;
}

function fakeResponse(namespace, method, args) {
  switch (`${namespace}.${method}`) {
    case "user.getUser":
      return { user: { id: "user1" } };
    case "plans.getPlans":
      return { plans: [{ id: "plan1" }], default_plan: { id: "plan1" } };
    case "plans.getPlanById":
      return { budget: { id: args[0], name: "Main" } };
    case "plans.getPlanSettingsById":
      return { settings: { date_format: { format: "MM/DD/YYYY" } } };
    case "accounts.getAccounts":
      return { accounts: [{ id: "acc1", name: "Test", balance: 1000 }] };
    case "accounts.getAccountById":
      return { account: { id: args[1] } };
    case "accounts.createAccount":
      return { account: { id: "acc-new", ...args[1].account } };
    case "payees.getPayees":
      return { payees: [{ id: "p1", name: "FairPrice" }, { id: "p2", name: "Grab" }] };
    case "payees.getPayeeById":
      return { payee: { id: args[1] } };
    case "payees.createPayee":
      return { payee: { id: "payee-new", ...args[1].payee } };
    case "payees.updatePayee":
      return { payee: { id: args[1], ...args[2].payee } };
    case "payees.deletePayee":
      return { payee: { id: args[1], deleted: true } };
    case "payeeLocations.getPayeeLocations":
    case "payeeLocations.getPayeeLocationsByPayee":
      return { payee_locations: [{ id: "loc1" }] };
    case "payeeLocations.getPayeeLocationById":
      return { payee_location: { id: args[1] } };
    case "categories.getCategories":
      return { category_groups: [{ id: "g1", name: "Essentials", categories: [] }] };
    case "categories.getCategoryById":
    case "categories.getMonthCategoryById":
      return { category: { id: args.at(-1) } };
    case "categories.createCategory":
      return { category: { id: "cat-new", ...args[1].category } };
    case "categories.updateCategory":
      return { category: { id: args[1], ...args[2].category } };
    case "categories.updateMonthCategory":
      return { category: { id: args[2], ...args[3].category } };
    case "categories.createCategoryGroup":
      return { category_group: { id: "group-new", ...args[1].category_group } };
    case "categories.updateCategoryGroup":
      return { category_group: { id: args[1], ...args[2].category_group } };
    case "months.getPlanMonths":
      return { months: [{ month: "2026-05-01" }] };
    case "months.getPlanMonth":
      return { month: { month: args[1], income: 500000, budgeted: 400000 } };
    case "moneyMovements.getMoneyMovements":
    case "moneyMovements.getMoneyMovementsByMonth":
      return { money_movements: [{ id: "move1" }] };
    case "moneyMovements.getMoneyMovementGroups":
    case "moneyMovements.getMoneyMovementGroupsByMonth":
      return { money_movement_groups: [{ id: "move-group1" }] };
    case "transactions.getTransactions":
    case "transactions.getTransactionsByAccount":
    case "transactions.getTransactionsByCategory":
    case "transactions.getTransactionsByPayee":
    case "transactions.getTransactionsByMonth":
      return { transactions: [{ id: "tx1", amount: -1000, date: "2026-05-01" }] };
    case "transactions.getTransactionById":
      return { transaction: { id: args[1] } };
    case "transactions.createTransaction":
      return args[1].transaction
        ? { transaction: { id: "new-tx", ...args[1].transaction } }
        : { transactions: args[1].transactions };
    case "transactions.createTransactions":
    case "transactions.updateTransactions":
      return { transactions: args[1].transactions };
    case "transactions.updateTransaction":
      return { transaction: { id: args[1], ...args[2].transaction } };
    case "transactions.deleteTransaction":
      return { transaction: { id: args[1], deleted: true } };
    case "transactions.importTransactions":
      return { transaction_ids: ["tx1"] };
    case "scheduledTransactions.getScheduledTransactions":
      return {
        scheduled_transactions: [
          { id: "s1", account_id: "acc1", frequency: "monthly" },
          { id: "s2", account_id: "acc2", frequency: "weekly" }
        ]
      };
    case "scheduledTransactions.getScheduledTransactionById":
      return { scheduled_transaction: { id: args[1] } };
    case "scheduledTransactions.createScheduledTransaction":
      return { scheduled_transaction: { id: "new-sched", ...args[1].scheduled_transaction } };
    case "scheduledTransactions.updateScheduledTransaction":
      return { scheduled_transaction: { id: args[1], ...args[2].scheduled_transaction } };
    case "scheduledTransactions.deleteScheduledTransaction":
      return { scheduled_transaction: { id: args[1], deleted: true } };
    case "deprecated.bulkCreateTransactions":
      return { transactions: args[1].transactions };
    default:
      return {};
  }
}

function fakeCtx() {
  const api = fakeApi();
  return { ctx: { api, config: { plan_id: "test-plan" } }, api };
}

function findTool(tools, name) {
  const tool = tools.find((item) => item.name === name);
  assert.ok(tool, `expected tool ${name} to exist`);
  return tool;
}

async function readText(result) {
  return JSON.parse(result.content[0].text);
}

test("builds complete generic YNAB tool list", () => {
  const { ctx } = fakeCtx();
  const tools = buildTools(ctx);

  assert.deepEqual(tools.map((tool) => tool.name), EXPECTED_TOOLS);
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(typeof tool.handler, "function");
  }
});

test("list_accounts uses configured plan_id by default", async () => {
  const { ctx, api } = fakeCtx();
  const result = await findTool(buildTools(ctx), "list_accounts").handler({});

  assert.equal(api.calls[0].method, "getAccounts");
  assert.equal(api.calls[0].args[0], "test-plan");
  assert.equal((await readText(result))[0].id, "acc1");
});

test("plan_id override is honored", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "list_accounts").handler({ plan_id: "other-plan" });
  assert.equal(api.calls[0].args[0], "other-plan");
});

test("missing plan_id throws clearly", async () => {
  const { ctx } = fakeCtx();
  ctx.config.plan_id = "default";
  await assert.rejects(() => findTool(buildTools(ctx), "list_accounts").handler({}), /plan_id/);
});

test("list_payees applies case-insensitive search filter", async () => {
  const { ctx } = fakeCtx();
  const result = await findTool(buildTools(ctx), "list_payees").handler({ search: "grab" });
  const payees = await readText(result);
  assert.deepEqual(payees.map((payee) => payee.name), ["Grab"]);
});

test("create_account maps balance_milliunits to YNAB balance", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "create_account").handler({
    name: "New",
    type: "checking",
    balance_milliunits: 123000
  });

  assert.equal(api.calls[0].method, "createAccount");
  assert.deepEqual(api.calls[0].args[1].account, { name: "New", type: "checking", balance: 123000 });
});

test("category create, update, and month update route to SDK", async () => {
  const { ctx, api } = fakeCtx();
  const tools = buildTools(ctx);

  await findTool(tools, "create_category").handler({ name: "Coffee", category_group_id: "group1" });
  await findTool(tools, "update_category").handler({ category_id: "cat1", note: "daily-ish" });
  await findTool(tools, "update_month_category").handler({
    month: "2026-05-01",
    category_id: "cat1",
    budgeted_milliunits: 45000
  });

  assert.deepEqual(api.calls.map((call) => call.method), ["createCategory", "updateCategory", "updateMonthCategory"]);
  assert.equal(api.calls[0].args[1].category.category_group_id, "group1");
  assert.equal(api.calls[1].args[2].category.note, "daily-ish");
  assert.equal(api.calls[2].args[3].category.budgeted, 45000);
});

test("payee and payee location tools route to SDK", async () => {
  const { ctx, api } = fakeCtx();
  const tools = buildTools(ctx);

  await findTool(tools, "create_payee").handler({ name: "Transit" });
  await findTool(tools, "update_payee").handler({ payee_id: "payee1", name: "Train" });
  await findTool(tools, "list_payee_locations_by_payee").handler({ payee_id: "payee1" });

  assert.deepEqual(api.calls.map((call) => call.method), [
    "createPayee",
    "updatePayee",
    "getPayeeLocationsByPayee"
  ]);
  assert.equal(api.calls[1].args[2].payee.name, "Train");
});

test("list_transactions routes account filter to account endpoint", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "list_transactions").handler({
    account_id: "acc1",
    since_date: "2026-04-01",
    type: "unapproved"
  });

  assert.equal(api.calls[0].method, "getTransactionsByAccount");
  // SDK 5.x: (planId, accountId, sinceDate, untilDate, type, lastKnowledgeOfServer)
  assert.deepEqual(api.calls[0].args, ["test-plan", "acc1", "2026-04-01", undefined, "unapproved", undefined]);
});

test("transaction list variants route to specific SDK endpoints", async () => {
  const cases = [
    ["list_transactions_by_account", "account_id", "acc1", "getTransactionsByAccount"],
    ["list_transactions_by_category", "category_id", "cat1", "getTransactionsByCategory"],
    ["list_transactions_by_payee", "payee_id", "payee1", "getTransactionsByPayee"],
    ["list_transactions_by_month", "month", "2026-05-01", "getTransactionsByMonth"]
  ];

  for (const [toolName, idField, idValue, method] of cases) {
    const { ctx, api } = fakeCtx();
    await findTool(buildTools(ctx), toolName).handler({
      [idField]: idValue,
      since_date: "2026-04-01",
      until_date: "2026-04-30",
      type: "uncategorized",
      last_knowledge_of_server: 12
    });

    assert.equal(api.calls[0].method, method);
    assert.deepEqual(api.calls[0].args, ["test-plan", idValue, "2026-04-01", "2026-04-30", "uncategorized", 12]);
  }
});

test("create_transaction maps amount_milliunits and subtransaction amounts", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "create_transaction").handler({
    account_id: "acc1",
    date: "2026-05-17",
    amount_milliunits: -12340,
    payee_name: "Test Payee",
    subtransactions: [{ amount_milliunits: -12340, memo: "part" }]
  });

  const transaction = api.calls[0].args[1].transaction;
  assert.equal(api.calls[0].method, "createTransaction");
  assert.equal(transaction.amount, -12340);
  assert.equal(transaction.payee_name, "Test Payee");
  assert.equal(transaction.subtransactions[0].amount, -12340);
});

test("create_transaction accepts raw YNAB transaction object", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "create_transaction").handler({
    transaction: { account_id: "acc1", date: "2026-05-17", amount: -5000 }
  });

  assert.deepEqual(api.calls[0].args[1].transaction, {
    account_id: "acc1",
    date: "2026-05-17",
    amount: -5000
  });
});

test("create_transactions and update_transactions map array amount_milliunits", async () => {
  const { ctx, api } = fakeCtx();
  const tools = buildTools(ctx);

  await findTool(tools, "create_transactions").handler({
    transactions: [{ account_id: "acc1", date: "2026-05-17", amount_milliunits: -1000 }]
  });
  await findTool(tools, "update_transactions").handler({
    transactions: [{ id: "tx1", amount_milliunits: -2000 }]
  });

  assert.equal(api.calls[0].method, "createTransactions");
  assert.equal(api.calls[0].args[1].transactions[0].amount, -1000);
  assert.equal(api.calls[1].method, "updateTransactions");
  assert.equal(api.calls[1].args[1].transactions[0].amount, -2000);
});

test("update_transaction sends only provided fields", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "update_transaction").handler({ transaction_id: "tx1", memo: "updated" });

  const tx = api.calls[0].args[2].transaction;
  assert.equal(tx.memo, "updated");
  assert.equal(tx.amount, undefined);
  assert.equal(tx.date, undefined);
});

test("scheduled transaction payload uses date_first as YNAB date", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "create_scheduled_transaction").handler({
    account_id: "acc1",
    date_first: "2026-06-01",
    frequency: "monthly",
    amount_milliunits: -50000,
    memo: "rent"
  });

  const payload = api.calls[0].args[1].scheduled_transaction;
  assert.equal(payload.date, "2026-06-01");
  assert.equal(payload.frequency, "monthly");
  assert.equal(payload.amount, -50000);
});

test("money movement endpoints route to augmented SDK APIs", async () => {
  const { ctx, api } = fakeCtx();
  const tools = buildTools(ctx);

  await findTool(tools, "list_money_movements").handler({});
  await findTool(tools, "list_money_movement_groups_by_month").handler({ month: "2026-05-01" });

  assert.deepEqual(api.calls.map((call) => call.method), ["getMoneyMovements", "getMoneyMovementGroupsByMonth"]);
  assert.deepEqual(api.calls[1].args, ["test-plan", "2026-05-01"]);
});

test("deprecated bulk transaction creation endpoint is still exposed", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "bulk_create_transactions_deprecated").handler({
    transactions: [{ account_id: "acc1", date: "2026-05-17", amount_milliunits: -3000 }]
  });

  assert.equal(api.calls[0].namespace, "deprecated");
  assert.equal(api.calls[0].method, "bulkCreateTransactions");
  assert.equal(api.calls[0].args[1].transactions[0].amount, -3000);
});

test("get_budget_summary defaults month to current", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "get_budget_summary").handler({});
  assert.deepEqual(api.calls[0].args, ["test-plan", "current"]);
});

test("list_transactions without account passes until_date before type", async () => {
  const { ctx, api } = fakeCtx();
  await findTool(buildTools(ctx), "list_transactions").handler({
    since_date: "2026-12-01",
    until_date: "2026-12-31",
    type: "unapproved"
  });

  assert.equal(api.calls[0].method, "getTransactions");
  assert.deepEqual(api.calls[0].args, ["test-plan", "2026-12-01", "2026-12-31", "unapproved", undefined]);
});

test("update_category passes goal_frequency through to the SDK", async () => {
  const { ctx, api } = fakeCtx();
  const tools = buildTools(ctx);
  const tool = findTool(tools, "update_category");

  assert.deepEqual(tool.inputSchema.properties.goal_frequency.enum, ["monthly", "weekly", "yearly"]);

  await tool.handler({
    category_id: "cat1",
    goal_target_milliunits: 300000,
    goal_target_date: "2027-01-05",
    goal_frequency: "yearly"
  });

  assert.deepEqual(api.calls[0].args[2].category, {
    goal_target: 300000,
    goal_target_date: "2027-01-05",
    goal_frequency: "yearly"
  });
});

test("update_payee sends hidden, categorization and default_category_id", async () => {
  const { ctx, api } = fakeCtx();
  const tool = findTool(buildTools(ctx), "update_payee");

  assert.deepEqual(tool.inputSchema.properties.categorization.enum, ["history", "fixed", "none"]);

  await tool.handler({ payee_id: "payee1", categorization: "fixed", default_category_id: "cat-taxi" });
  await tool.handler({ payee_id: "payee2", hidden: true, default_category_id: null });

  assert.deepEqual(api.calls[0].args[2].payee, { categorization: "fixed", default_category_id: "cat-taxi" });
  assert.deepEqual(api.calls[1].args[2].payee, { hidden: true, default_category_id: null });
});

test("delete_payee routes to SDK with optional replacement", async () => {
  const { ctx, api } = fakeCtx();
  const tool = findTool(buildTools(ctx), "delete_payee");

  await tool.handler({ payee_id: "old", replacement_payee_id: "new" });
  await tool.handler({ payee_id: "lonely" });

  assert.deepEqual(api.calls[0].args, ["test-plan", "old", "new"]);
  assert.deepEqual(api.calls[1].args, ["test-plan", "lonely", undefined]);
  await assert.rejects(() => tool.handler({}), /payee_id/);
});
