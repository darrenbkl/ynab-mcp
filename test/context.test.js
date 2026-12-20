import { test } from "node:test";
import assert from "node:assert/strict";
import { createLazyContext, loadConfig } from "../src/context.js";

test("loads config from env", () => {
  const config = loadConfig({
    env: {
      YNAB_PLAN_ID: "plan-env",
      YNAB_API_BASE_URL: "https://example.test/v1",
      YNAB_KEYCHAIN_SERVICE: "ynab-custom",
      YNAB_KEYCHAIN_ACCOUNT: "example-account"
    }
  });

  assert.deepEqual(config, {
    api_base_url: "https://example.test/v1",
    token_keychain_service: "ynab-custom",
    token_keychain_account: "example-account",
    plan_id: "plan-env"
  });
});

test("argv overrides env", () => {
  const config = loadConfig({
    argv: [
      "--plan-id",
      "plan-argv",
      "--api-base-url",
      "https://argv.test/v1",
      "--keychain-service",
      "ynab-argv",
      "--keychain-account",
      "account-argv"
    ],
    env: {
      YNAB_PLAN_ID: "plan-env",
      YNAB_API_BASE_URL: "https://env.test/v1",
      YNAB_KEYCHAIN_SERVICE: "ynab-env",
      YNAB_KEYCHAIN_ACCOUNT: "account-env"
    }
  });

  assert.deepEqual(config, {
    api_base_url: "https://argv.test/v1",
    token_keychain_service: "ynab-argv",
    token_keychain_account: "account-argv",
    plan_id: "plan-argv"
  });
});

test("defaults to neutral Keychain service", () => {
  const config = loadConfig({ env: {} });

  assert.equal(config.token_keychain_service, "ynab-mcp");
});

test("ignores unresolved MCPB placeholders and blank values", () => {
  const config = loadConfig({
    env: {
      YNAB_PLAN_ID: "plan-env",
      YNAB_KEYCHAIN_SERVICE: "  ",
      YNAB_KEYCHAIN_ACCOUNT: "${user_config.keychain_account}",
      YNAB_API_BASE_URL: "${user_config.api_base_url}"
    }
  });

  assert.equal(config.plan_id, "plan-env");
  assert.equal(config.token_keychain_service, "ynab-mcp");
  assert.equal(config.token_keychain_account, null);
  assert.equal(config.api_base_url, "https://api.ynab.com/v1");
});

test("names the account in the missing-token error", async () => {
  const ctx = createLazyContext({
    config: {
      api_base_url: "https://example.test/v1",
      token_keychain_service: "missing-test-service",
      token_keychain_account: "missing-test-account",
      plan_id: "plan-1"
    }
  });

  await assert.rejects(
    () => ctx.api.accounts.getAccounts("plan-1"),
    /No YNAB token found .*account "missing-test-account"/
  );
});

test("creates lazy context without reading Keychain until API use", async () => {
  const ctx = createLazyContext({
    config: {
      api_base_url: "https://example.test/v1",
      token_keychain_service: "missing-test-service",
      token_keychain_account: null,
      plan_id: "plan-1"
    }
  });

  assert.equal(ctx.config.plan_id, "plan-1");
  await assert.rejects(
    () => ctx.api.accounts.getAccounts("plan-1"),
    /No YNAB token found/
  );
});
