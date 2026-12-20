import * as ynab from "ynab";

const ACCOUNT_TYPES = Object.values(ynab.SaveAccountType);
const FREQUENCIES = Object.values(ynab.ScheduledTransactionFrequency);
const CLEARED_STATUSES = Object.values(ynab.TransactionClearedStatus);
const FLAG_COLORS = Object.values(ynab.TransactionFlagColor).filter(Boolean);
const TRANSACTION_TYPES = ["unapproved", "uncategorized"];
const GOAL_FREQUENCIES = Object.values(ynab.SaveCategoryGoalFrequencyEnum);
const PAYEE_CATEGORIZATIONS = Object.values(ynab.PayeeCategorization);

const planIdProp = {
  plan_id: {
    type: "string",
    description: "YNAB plan/budget ID. Defaults to this MCP server's configured plan_id."
  }
};

const lastKnowledgeProp = {
  last_knowledge_of_server: {
    type: "integer",
    description: "Optional YNAB delta sync server knowledge value."
  }
};

const monthProp = {
  month: { type: "string", description: "Month as YYYY-MM-01 or 'current'." }
};

const transactionFilterProps = {
  since_date: { type: "string", description: "YYYY-MM-DD. Returns transactions on or after this date." },
  until_date: { type: "string", description: "YYYY-MM-DD. Returns transactions on or before this date." },
  type: { type: "string", enum: TRANSACTION_TYPES, description: "Filter by status." },
  ...lastKnowledgeProp
};

export function buildTools(ctx) {
  const { api } = ctx;
  return [
    tool("get_user", "Get the authenticated YNAB user.", {}, async () => {
      const data = await unwrap(api.user.getUser());
      return textResult(data.user);
    }),

    tool(
      "list_plans",
      "List YNAB plans/budgets, optionally including accounts.",
      {
        include_accounts: { type: "boolean", description: "Include accounts inside each plan summary." }
      },
      async (args = {}) => textResult(await unwrap(api.plans.getPlans(args.include_accounts)))
    ),
    tool(
      "get_plan",
      "Get one YNAB plan/budget by id.",
      { ...planIdProp, ...lastKnowledgeProp },
      async (args = {}) => {
        const data = await unwrap(api.plans.getPlanById(resolvePlanId(args, ctx), args.last_knowledge_of_server));
        return textResult(data.budget ?? data.plan ?? data);
      }
    ),
    tool("get_plan_settings", "Get settings for one YNAB plan/budget.", { ...planIdProp }, async (args = {}) => {
      const data = await unwrap(api.plans.getPlanSettingsById(resolvePlanId(args, ctx)));
      return textResult(data.settings ?? data);
    }),

    tool(
      "list_accounts",
      "List all accounts in the plan with current balances and cleared/uncleared amounts.",
      { ...planIdProp, ...lastKnowledgeProp },
      async (args = {}) => {
        const data = await unwrap(api.accounts.getAccounts(resolvePlanId(args, ctx), args.last_knowledge_of_server));
        return textResult(data.accounts);
      }
    ),
    tool(
      "get_account",
      "Get a single account by id.",
      { ...planIdProp, account_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "account_id");
        const data = await unwrap(api.accounts.getAccountById(resolvePlanId(args, ctx), args.account_id));
        return textResult(data.account);
      },
      ["account_id"]
    ),
    tool(
      "create_account",
      "Create an account. Supply account object or name/type/balance_milliunits.",
      {
        ...planIdProp,
        account: { type: "object", description: "Raw YNAB SaveAccount object." },
        name: { type: "string" },
        type: { type: "string", enum: ACCOUNT_TYPES },
        balance_milliunits: { type: "integer" }
      },
      async (args = {}) => {
        const account = args.account ?? {
          name: args.name,
          type: args.type,
          balance: args.balance_milliunits
        };
        requireObjectFields(account, "account", ["name", "type", "balance"]);
        const data = await unwrap(api.accounts.createAccount(resolvePlanId(args, ctx), { account }));
        return textResult(data.account);
      }
    ),

    tool(
      "list_categories",
      "List categories grouped by category group.",
      { ...planIdProp, ...lastKnowledgeProp },
      async (args = {}) => {
        const data = await unwrap(api.categories.getCategories(resolvePlanId(args, ctx), args.last_knowledge_of_server));
        return textResult(data.category_groups);
      }
    ),
    tool(
      "get_category",
      "Get a single category by id.",
      { ...planIdProp, category_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "category_id");
        const data = await unwrap(api.categories.getCategoryById(resolvePlanId(args, ctx), args.category_id));
        return textResult(data.category);
      },
      ["category_id"]
    ),
    tool(
      "get_month_category",
      "Get a category for a specific month.",
      { ...planIdProp, ...monthProp, category_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "month");
        requireArg(args, "category_id");
        const data = await unwrap(
          api.categories.getMonthCategoryById(resolvePlanId(args, ctx), args.month, args.category_id)
        );
        return textResult(data.category);
      },
      ["month", "category_id"]
    ),
    tool(
      "create_category",
      "Create a category. Supply category object or category fields.",
      categorySchemaProps(),
      async (args = {}) => {
        const category = buildCategoryPayload(args);
        requirePayload(category, "category");
        const data = await unwrap(api.categories.createCategory(resolvePlanId(args, ctx), { category }));
        return textResult(data.category);
      }
    ),
    tool(
      "update_category",
      "Update a category by id. Supply category object or category fields.",
      { ...categorySchemaProps(), category_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "category_id");
        const category = buildCategoryPayload(args);
        requirePayload(category, "category");
        const data = await unwrap(
          api.categories.updateCategory(resolvePlanId(args, ctx), args.category_id, { category })
        );
        return textResult(data.category);
      },
      ["category_id"]
    ),
    tool(
      "update_month_category",
      "Update the assigned/budgeted amount for a category in a specific month.",
      {
        ...planIdProp,
        ...monthProp,
        category_id: { type: "string" },
        category: { type: "object", description: "Raw SaveMonthCategory object." },
        budgeted_milliunits: { type: "integer" }
      },
      async (args = {}) => {
        requireArg(args, "month");
        requireArg(args, "category_id");
        const category = args.category ?? { budgeted: args.budgeted_milliunits };
        requireObjectFields(category, "category", ["budgeted"]);
        const data = await unwrap(
          api.categories.updateMonthCategory(resolvePlanId(args, ctx), args.month, args.category_id, { category })
        );
        return textResult(data.category);
      },
      ["month", "category_id"]
    ),
    tool(
      "create_category_group",
      "Create a category group.",
      {
        ...planIdProp,
        category_group: { type: "object", description: "Raw SaveCategoryGroup object." },
        name: { type: "string" }
      },
      async (args = {}) => {
        const category_group = args.category_group ?? { name: args.name };
        requireObjectFields(category_group, "category_group", ["name"]);
        const data = await unwrap(api.categories.createCategoryGroup(resolvePlanId(args, ctx), { category_group }));
        return textResult(data.category_group);
      }
    ),
    tool(
      "update_category_group",
      "Update a category group.",
      {
        ...planIdProp,
        category_group_id: { type: "string" },
        category_group: { type: "object", description: "Raw SaveCategoryGroup object." },
        name: { type: "string" }
      },
      async (args = {}) => {
        requireArg(args, "category_group_id");
        const category_group = args.category_group ?? { name: args.name };
        requireObjectFields(category_group, "category_group", ["name"]);
        const data = await unwrap(
          api.categories.updateCategoryGroup(resolvePlanId(args, ctx), args.category_group_id, { category_group })
        );
        return textResult(data.category_group);
      },
      ["category_group_id"]
    ),

    tool(
      "list_payees",
      "List payees in the plan. Optional case-insensitive substring search on payee name.",
      {
        ...planIdProp,
        ...lastKnowledgeProp,
        search: { type: "string", description: "Case-insensitive substring filter on payee name." }
      },
      async (args = {}) => {
        const data = await unwrap(api.payees.getPayees(resolvePlanId(args, ctx), args.last_knowledge_of_server));
        let payees = data.payees;
        if (args.search) {
          const needle = String(args.search).toLowerCase();
          payees = payees.filter((p) => (p.name ?? "").toLowerCase().includes(needle));
        }
        return textResult(payees);
      }
    ),
    tool(
      "get_payee",
      "Get a single payee by id.",
      { ...planIdProp, payee_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "payee_id");
        const data = await unwrap(api.payees.getPayeeById(resolvePlanId(args, ctx), args.payee_id));
        return textResult(data.payee);
      },
      ["payee_id"]
    ),
    tool(
      "create_payee",
      "Create a payee.",
      { ...planIdProp, payee: { type: "object" }, name: { type: "string" } },
      async (args = {}) => {
        const payee = args.payee ?? { name: args.name };
        requireObjectFields(payee, "payee", ["name"]);
        const data = await unwrap(api.payees.createPayee(resolvePlanId(args, ctx), { payee }));
        return textResult(data.payee);
      }
    ),
    tool(
      "update_payee",
      "Update a payee: rename, hide, or set how its new transactions are categorized.",
      {
        ...planIdProp,
        payee_id: { type: "string" },
        payee: { type: "object", description: "Raw YNAB SavePayee payload." },
        name: { type: "string" },
        hidden: { type: "boolean", description: "Hide or unhide the payee." },
        categorization: {
          type: "string",
          enum: PAYEE_CATEGORIZATIONS,
          description:
            "How new transactions for this payee are categorized: 'history' uses its recent category, " +
            "'fixed' always uses default_category_id, 'none' leaves them uncategorized."
        },
        default_category_id: {
          type: ["string", "null"],
          description: "Category used when categorization is 'fixed'. null clears it."
        }
      },
      async (args = {}) => {
        requireArg(args, "payee_id");
        const payee =
          args.payee ??
          omitUndefined({
            name: args.name,
            hidden: args.hidden,
            categorization: args.categorization,
            default_category_id: args.default_category_id
          });
        requirePayload(payee, "payee");
        const data = await unwrap(api.payees.updatePayee(resolvePlanId(args, ctx), args.payee_id, { payee }));
        return textResult(data.payee);
      },
      ["payee_id"]
    ),
    tool(
      "delete_payee",
      "Delete a payee. Its transactions, scheduled transactions, rename rules and locations move to " +
        "replacement_payee_id; without one they are left with no payee. Transfer, Starting Balance and " +
        "balance adjustment payees cannot be deleted.",
      {
        ...planIdProp,
        payee_id: { type: "string" },
        replacement_payee_id: { type: "string", description: "Payee that inherits the deleted payee's history." }
      },
      async (args = {}) => {
        requireArg(args, "payee_id");
        const data = await unwrap(
          api.payees.deletePayee(resolvePlanId(args, ctx), args.payee_id, args.replacement_payee_id)
        );
        return textResult(data.payee);
      },
      ["payee_id"]
    ),

    tool("list_payee_locations", "List payee locations.", { ...planIdProp }, async (args = {}) => {
      const data = await unwrap(api.payeeLocations.getPayeeLocations(resolvePlanId(args, ctx)));
      return textResult(data.payee_locations);
    }),
    tool(
      "get_payee_location",
      "Get a single payee location by id.",
      { ...planIdProp, payee_location_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "payee_location_id");
        const data = await unwrap(
          api.payeeLocations.getPayeeLocationById(resolvePlanId(args, ctx), args.payee_location_id)
        );
        return textResult(data.payee_location);
      },
      ["payee_location_id"]
    ),
    tool(
      "list_payee_locations_by_payee",
      "List payee locations for a payee.",
      { ...planIdProp, payee_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "payee_id");
        const data = await unwrap(api.payeeLocations.getPayeeLocationsByPayee(resolvePlanId(args, ctx), args.payee_id));
        return textResult(data.payee_locations);
      },
      ["payee_id"]
    ),

    tool("list_months", "List budget months.", { ...planIdProp, ...lastKnowledgeProp }, async (args = {}) => {
      const data = await unwrap(api.months.getPlanMonths(resolvePlanId(args, ctx), args.last_knowledge_of_server));
      return textResult(data.months);
    }),
    tool("get_month", "Get one budget month.", { ...planIdProp, ...monthProp }, async (args = {}) => {
      const data = await unwrap(api.months.getPlanMonth(resolvePlanId(args, ctx), args.month ?? "current"));
      return textResult(data.month);
    }),
    tool(
      "get_budget_summary",
      "Get the budget month overview (income, budgeted, activity, to_be_budgeted). Defaults to current month.",
      { ...planIdProp, ...monthProp },
      async (args = {}) => {
        const data = await unwrap(api.months.getPlanMonth(resolvePlanId(args, ctx), args.month ?? "current"));
        return textResult(data.month);
      }
    ),

    tool("list_money_movements", "List money movements.", { ...planIdProp }, async (args = {}) => {
      const data = await unwrap(api.moneyMovements.getMoneyMovements(resolvePlanId(args, ctx)));
      return textResult(data.money_movements);
    }),
    tool(
      "list_money_movements_by_month",
      "List money movements for a month.",
      { ...planIdProp, ...monthProp },
      async (args = {}) => {
        requireArg(args, "month");
        const data = await unwrap(api.moneyMovements.getMoneyMovementsByMonth(resolvePlanId(args, ctx), args.month));
        return textResult(data.money_movements);
      },
      ["month"]
    ),
    tool("list_money_movement_groups", "List money movement groups.", { ...planIdProp }, async (args = {}) => {
      const data = await unwrap(api.moneyMovements.getMoneyMovementGroups(resolvePlanId(args, ctx)));
      return textResult(data.money_movement_groups);
    }),
    tool(
      "list_money_movement_groups_by_month",
      "List money movement groups for a month.",
      { ...planIdProp, ...monthProp },
      async (args = {}) => {
        requireArg(args, "month");
        const data = await unwrap(api.moneyMovements.getMoneyMovementGroupsByMonth(resolvePlanId(args, ctx), args.month));
        return textResult(data.money_movement_groups);
      },
      ["month"]
    ),

    tool(
      "list_transactions",
      "List transactions. Optionally filter by account_id, since_date, until_date, type, and server knowledge.",
      {
        ...planIdProp,
        account_id: { type: "string", description: "Restrict to one account." },
        ...transactionFilterProps
      },
      async (args = {}) => {
        const planId = resolvePlanId(args, ctx);
        const data = args.account_id
          ? await unwrap(
              api.transactions.getTransactionsByAccount(
                planId,
                args.account_id,
                args.since_date,
                args.until_date,
                args.type,
                args.last_knowledge_of_server
              )
            )
          : await unwrap(
              api.transactions.getTransactions(planId, args.since_date, args.until_date, args.type, args.last_knowledge_of_server)
            );
        return textResult(data.transactions);
      }
    ),
    transactionListTool(
      ctx,
      "list_transactions_by_account",
      "List transactions for an account.",
      "account_id",
      (api, planId, args) =>
        api.transactions.getTransactionsByAccount(
          planId,
          args.account_id,
          args.since_date,
          args.until_date,
          args.type,
          args.last_knowledge_of_server
        )
    ),
    transactionListTool(
      ctx,
      "list_transactions_by_category",
      "List transactions for a category.",
      "category_id",
      (api, planId, args) =>
        api.transactions.getTransactionsByCategory(
          planId,
          args.category_id,
          args.since_date,
          args.until_date,
          args.type,
          args.last_knowledge_of_server
        )
    ),
    transactionListTool(ctx, "list_transactions_by_payee", "List transactions for a payee.", "payee_id", (api, planId, args) =>
      api.transactions.getTransactionsByPayee(
        planId,
        args.payee_id,
        args.since_date,
        args.until_date,
        args.type,
        args.last_knowledge_of_server
      )
    ),
    transactionListTool(ctx, "list_transactions_by_month", "List transactions for a month.", "month", (api, planId, args) =>
      api.transactions.getTransactionsByMonth(
        planId,
        args.month,
        args.since_date,
        args.until_date,
        args.type,
        args.last_knowledge_of_server
      )
    ),
    tool(
      "get_transaction",
      "Get a single transaction by id, including subtransactions.",
      { ...planIdProp, transaction_id: { type: "string", description: "YNAB transaction id." } },
      async (args = {}) => {
        requireArg(args, "transaction_id");
        const data = await unwrap(api.transactions.getTransactionById(resolvePlanId(args, ctx), args.transaction_id));
        return textResult(data.transaction);
      },
      ["transaction_id"]
    ),
    tool(
      "create_transaction",
      "Create a single transaction. amount_milliunits uses YNAB milliunits.",
      transactionSchemaProps({ includeRaw: true }),
      async (args = {}) => {
        const transaction = args.transaction ?? buildTransactionPayload(args);
        const data = await unwrap(api.transactions.createTransaction(resolvePlanId(args, ctx), { transaction }));
        return textResult(data.transaction ?? data.transactions ?? data);
      }
    ),
    tool(
      "create_transactions",
      "Create multiple transactions.",
      { ...planIdProp, transactions: { type: "array", items: { type: "object" } } },
      async (args = {}) => {
        requireArray(args.transactions, "transactions");
        const transactions = args.transactions.map(normalizeTransactionPayload);
        const data = await unwrap(api.transactions.createTransactions(resolvePlanId(args, ctx), { transactions }));
        return textResult(data.transactions ?? data);
      },
      ["transactions"]
    ),
    tool(
      "update_transaction",
      "Patch fields on an existing transaction. Only provided fields are sent.",
      { ...transactionSchemaProps({ includeRaw: true, requireCore: false }), transaction_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "transaction_id");
        const transaction = args.transaction ?? buildTransactionPayload(args, { requireCore: false });
        const data = await unwrap(
          api.transactions.updateTransaction(resolvePlanId(args, ctx), args.transaction_id, { transaction })
        );
        return textResult(data.transaction);
      },
      ["transaction_id"]
    ),
    tool(
      "update_transactions",
      "Update multiple transactions by id or import_id.",
      { ...planIdProp, transactions: { type: "array", items: { type: "object" } } },
      async (args = {}) => {
        requireArray(args.transactions, "transactions");
        const transactions = args.transactions.map(normalizeTransactionPayload);
        const data = await unwrap(api.transactions.updateTransactions(resolvePlanId(args, ctx), { transactions }));
        return textResult(data.transactions ?? data);
      },
      ["transactions"]
    ),
    tool(
      "delete_transaction",
      "Delete a transaction by id.",
      { ...planIdProp, transaction_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "transaction_id");
        const data = await unwrap(api.transactions.deleteTransaction(resolvePlanId(args, ctx), args.transaction_id));
        return textResult(data.transaction);
      },
      ["transaction_id"]
    ),
    tool("import_transactions", "Import newly-linked transactions for the plan.", { ...planIdProp }, async (args = {}) => {
      const data = await unwrap(api.transactions.importTransactions(resolvePlanId(args, ctx)));
      return textResult(data);
    }),

    tool(
      "list_scheduled_transactions",
      "List all scheduled transactions in the plan. Optionally filter by account_id client-side.",
      { ...planIdProp, ...lastKnowledgeProp, account_id: { type: "string" } },
      async (args = {}) => {
        const data = await unwrap(
          api.scheduledTransactions.getScheduledTransactions(resolvePlanId(args, ctx), args.last_knowledge_of_server)
        );
        let items = data.scheduled_transactions;
        if (args.account_id) items = items.filter((t) => t.account_id === args.account_id);
        return textResult(items);
      }
    ),
    tool(
      "get_scheduled_transaction",
      "Get a single scheduled transaction by id.",
      { ...planIdProp, scheduled_transaction_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "scheduled_transaction_id");
        const data = await unwrap(
          api.scheduledTransactions.getScheduledTransactionById(
            resolvePlanId(args, ctx),
            args.scheduled_transaction_id
          )
        );
        return textResult(data.scheduled_transaction);
      },
      ["scheduled_transaction_id"]
    ),
    tool(
      "create_scheduled_transaction",
      "Create a scheduled transaction.",
      scheduledTransactionSchemaProps({ includeRaw: true }),
      async (args = {}) => {
        const scheduled_transaction = args.scheduled_transaction ?? buildScheduledTransactionPayload(args);
        const data = await unwrap(
          api.scheduledTransactions.createScheduledTransaction(resolvePlanId(args, ctx), {
            scheduled_transaction
          })
        );
        return textResult(data.scheduled_transaction);
      }
    ),
    tool(
      "update_scheduled_transaction",
      "Update an existing scheduled transaction.",
      {
        ...scheduledTransactionSchemaProps({ includeRaw: true, requireCore: false }),
        scheduled_transaction_id: { type: "string" }
      },
      async (args = {}) => {
        requireArg(args, "scheduled_transaction_id");
        const scheduled_transaction =
          args.scheduled_transaction ?? buildScheduledTransactionPayload(args, { requireCore: false });
        const data = await unwrap(
          api.scheduledTransactions.updateScheduledTransaction(
            resolvePlanId(args, ctx),
            args.scheduled_transaction_id,
            { scheduled_transaction }
          )
        );
        return textResult(data.scheduled_transaction);
      },
      ["scheduled_transaction_id"]
    ),
    tool(
      "delete_scheduled_transaction",
      "Delete a scheduled transaction by id.",
      { ...planIdProp, scheduled_transaction_id: { type: "string" } },
      async (args = {}) => {
        requireArg(args, "scheduled_transaction_id");
        const data = await unwrap(
          api.scheduledTransactions.deleteScheduledTransaction(resolvePlanId(args, ctx), args.scheduled_transaction_id)
        );
        return textResult(data.scheduled_transaction);
      },
      ["scheduled_transaction_id"]
    ),

    tool(
      "bulk_create_transactions_deprecated",
      "Call the deprecated bulk transaction creation endpoint.",
      { ...planIdProp, transactions: { type: "array", items: { type: "object" } } },
      async (args = {}) => {
        requireArray(args.transactions, "transactions");
        const transactions = args.transactions.map(normalizeTransactionPayload);
        const data = await unwrap(api.deprecated.bulkCreateTransactions(resolvePlanId(args, ctx), { transactions }));
        return textResult(data);
      },
      ["transactions"]
    )
  ];
}

function transactionListTool(ctx, name, description, idField, request) {
  return tool(
    name,
    description,
    { ...planIdProp, [idField]: { type: "string" }, ...transactionFilterProps },
    async (args = {}) => {
      requireArg(args, idField);
      const data = await unwrap(request(ctx.api, resolvePlanId(args, ctx), args));
      return textResult(data.transactions);
    },
    [idField]
  );
}

function tool(name, description, properties, handler, required = []) {
  return {
    name,
    description,
    inputSchema: {
      type: "object",
      required,
      properties
    },
    handler
  };
}

function resolvePlanId(args, ctx) {
  const planId = args?.plan_id ?? ctx.config.plan_id;
  if (!planId || planId === "default") {
    throw new Error(
      "No YNAB plan_id resolved. Configure a plan_id for this MCP server or pass plan_id in the tool arguments."
    );
  }
  return planId;
}

function textResult(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

async function unwrap(promise) {
  const response = await promise;
  return response?.data ?? response;
}

function requireArg(args, key) {
  if (args[key] === undefined || args[key] === null || args[key] === "") {
    throw new Error(`${key} is required`);
  }
}

function requireArray(value, name) {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${name} must be a non-empty array`);
}

function requirePayload(value, name) {
  if (!value || typeof value !== "object" || Object.keys(value).length === 0) {
    throw new Error(`${name} must include at least one field`);
  }
}

function requireObjectFields(value, name, fields) {
  if (!value || typeof value !== "object") throw new Error(`${name} must be an object`);
  for (const field of fields) {
    if (value[field] === undefined || value[field] === null || value[field] === "") {
      throw new Error(`${name}.${field} is required`);
    }
  }
}

function categorySchemaProps() {
  return {
    ...planIdProp,
    category: { type: "object", description: "Raw YNAB category payload." },
    name: { type: "string" },
    note: { type: "string" },
    category_group_id: { type: "string" },
    goal_target_milliunits: { type: "integer" },
    goal_target_date: { type: "string" },
    goal_needs_whole_amount: { type: "boolean" },
    goal_frequency: {
      type: "string",
      enum: GOAL_FREQUENCIES,
      description:
        "Sets a recurring NEED target that repeats at this cadence, replacing any existing target. " +
        "Requires goal_target_milliunits. 'yearly' also requires goal_target_date (next due date); " +
        "'monthly' accepts an optional goal_target_date; 'weekly' cannot take goal_target_date. " +
        "Omit to leave the current cadence unchanged."
    }
  };
}

function buildCategoryPayload(args) {
  if (args.category) return args.category;
  return omitUndefined({
    name: args.name,
    note: args.note,
    category_group_id: args.category_group_id,
    goal_target: args.goal_target_milliunits,
    goal_target_date: args.goal_target_date,
    goal_needs_whole_amount: args.goal_needs_whole_amount,
    goal_frequency: args.goal_frequency
  });
}

function transactionSchemaProps({ includeRaw = false } = {}) {
  return {
    ...planIdProp,
    ...(includeRaw ? { transaction: { type: "object", description: "Raw YNAB transaction payload." } } : {}),
    account_id: { type: "string" },
    date: { type: "string", description: "YYYY-MM-DD" },
    amount_milliunits: {
      type: "integer",
      description: "Signed integer in YNAB milliunits. Negative = outflow."
    },
    payee_id: { type: "string" },
    payee_name: { type: "string" },
    category_id: { type: "string" },
    memo: { type: "string" },
    cleared: { type: "string", enum: CLEARED_STATUSES },
    approved: { type: "boolean" },
    import_id: { type: "string" },
    flag_color: { type: "string", enum: FLAG_COLORS },
    subtransactions: {
      type: "array",
      items: {
        type: "object",
        required: ["amount_milliunits"],
        properties: {
          amount_milliunits: { type: "integer" },
          payee_id: { type: "string" },
          payee_name: { type: "string" },
          category_id: { type: "string" },
          memo: { type: "string" }
        }
      }
    }
  };
}

function normalizeTransactionPayload(item) {
  if (!item || typeof item !== "object") return item;
  const normalized = { ...item };
  if (normalized.amount_milliunits !== undefined) {
    normalized.amount = normalized.amount_milliunits;
    delete normalized.amount_milliunits;
  }
  const subs = buildSubtransactions(normalized.subtransactions);
  if (subs) normalized.subtransactions = subs;
  return normalized;
}

function buildSubtransactions(items) {
  if (!Array.isArray(items)) return undefined;
  return items.map((item) => {
    const sub = {};
    if (item.amount_milliunits !== undefined) sub.amount = item.amount_milliunits;
    else if (item.amount !== undefined) sub.amount = item.amount;
    if (item.payee_id !== undefined) sub.payee_id = item.payee_id;
    if (item.payee_name !== undefined) sub.payee_name = item.payee_name;
    if (item.category_id !== undefined) sub.category_id = item.category_id;
    if (item.memo !== undefined) sub.memo = item.memo;
    return sub;
  });
}

function buildTransactionPayload(args, { requireCore = true } = {}) {
  if (requireCore) {
    requireArg(args, "account_id");
    requireArg(args, "date");
    requireArg(args, "amount_milliunits");
  }
  return normalizeTransactionPayload(
    omitUndefined({
      account_id: args.account_id,
      date: args.date,
      amount_milliunits: args.amount_milliunits,
      payee_id: args.payee_id,
      payee_name: args.payee_name,
      category_id: args.category_id,
      memo: args.memo,
      cleared: args.cleared,
      approved: args.approved,
      import_id: args.import_id,
      flag_color: args.flag_color,
      subtransactions: args.subtransactions
    })
  );
}

function scheduledTransactionSchemaProps({ includeRaw = false } = {}) {
  return {
    ...planIdProp,
    ...(includeRaw
      ? { scheduled_transaction: { type: "object", description: "Raw YNAB scheduled transaction payload." } }
      : {}),
    account_id: { type: "string" },
    date_first: { type: "string", description: "First occurrence as YYYY-MM-DD. Sent to YNAB as date." },
    date: { type: "string", description: "YNAB scheduled transaction date. date_first takes precedence." },
    frequency: { type: "string", enum: FREQUENCIES },
    amount_milliunits: { type: "integer" },
    payee_id: { type: "string" },
    payee_name: { type: "string" },
    category_id: { type: "string" },
    memo: { type: "string" },
    flag_color: { type: "string", enum: FLAG_COLORS }
  };
}

function buildScheduledTransactionPayload(args, { requireCore = true } = {}) {
  if (requireCore) {
    requireArg(args, "account_id");
    if (!args.date_first && !args.date) throw new Error("date_first or date is required");
  }
  const scheduled = omitUndefined({
    account_id: args.account_id,
    date: args.date_first ?? args.date,
    frequency: args.frequency,
    amount: args.amount_milliunits,
    payee_id: args.payee_id,
    payee_name: args.payee_name,
    category_id: args.category_id,
    memo: args.memo,
    flag_color: args.flag_color
  });
  return scheduled;
}

function omitUndefined(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
}
