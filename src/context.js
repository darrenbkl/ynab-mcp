import { execFile } from "node:child_process";
import { promisify } from "node:util";
import * as ynab from "ynab";
import { DeprecatedApi } from "ynab/dist/apis/DeprecatedApi.js";

const execFileAsync = promisify(execFile);

const DEFAULT_CONFIG = {
  api_base_url: "https://api.ynab.com/v1",
  token_keychain_service: "ynab-mcp",
  token_keychain_account: null,
  plan_id: "default"
};

export function loadConfig(options = {}) {
  const env = options.env ?? process.env;
  const args = parseArgs(options.argv ?? []);

  return {
    api_base_url: args.apiBaseUrl ?? env.YNAB_API_BASE_URL ?? DEFAULT_CONFIG.api_base_url,
    token_keychain_service:
      args.keychainService ?? env.YNAB_KEYCHAIN_SERVICE ?? DEFAULT_CONFIG.token_keychain_service,
    token_keychain_account:
      args.keychainAccount ?? env.YNAB_KEYCHAIN_ACCOUNT ?? DEFAULT_CONFIG.token_keychain_account,
    plan_id: args.planId ?? env.YNAB_PLAN_ID ?? DEFAULT_CONFIG.plan_id
  };
}

export async function createContext(options = {}) {
  const config = options.config ?? loadConfig(options);
  const accessToken = options.accessToken ?? (await readTokenFromKeychain(config));
  const api = options.api ?? augmentApi(new ynab.API(accessToken, config.api_base_url));
  return { api, config };
}

function augmentApi(api) {
  if (!api.moneyMovements) {
    api.moneyMovements = new ynab.MoneyMovementsApi(api._configuration);
  }
  if (!api.deprecated) {
    api.deprecated = new DeprecatedApi(api._configuration);
  }
  return api;
}

export function createLazyContext(options = {}) {
  const config = options.config ?? loadConfig(options);
  let contextPromise;

  async function getContext() {
    contextPromise ??= createContext({ ...options, config });
    return contextPromise;
  }

  const api = new Proxy({}, {
    get(_target, namespace) {
      return new Proxy({}, {
        get(_namespaceTarget, method) {
          return async (...args) => {
            const ctx = await getContext();
            return ctx.api[namespace][method](...args);
          };
        }
      });
    }
  });

  return { api, config };
}

async function readTokenFromKeychain(config) {
  const args = ["find-generic-password", "-s", config.token_keychain_service];
  if (config.token_keychain_account) args.push("-a", config.token_keychain_account);
  args.push("-w");

  try {
    const { stdout } = await execFileAsync("security", args, { maxBuffer: 1024 * 1024 });
    const token = stdout.trim();
    if (!token) throw new Error("Keychain returned an empty YNAB token.");
    return token;
  } catch (error) {
    if (error.code || error.stderr) {
      throw new Error(
        `No YNAB token found in macOS Keychain for service "${config.token_keychain_service}".`
      );
    }
    throw error;
  }
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      index += 1;
      if (index >= argv.length) throw new Error(`${arg} requires a value`);
      return argv[index];
    };

    if (arg === "--plan-id") parsed.planId = next();
    else if (arg === "--api-base-url") parsed.apiBaseUrl = next();
    else if (arg === "--keychain-service") parsed.keychainService = next();
    else if (arg === "--keychain-account") parsed.keychainAccount = next();
    else if (arg === "--help" || arg === "-h") {
      throw new Error(helpText());
    } else {
      throw new Error(`Unknown option: ${arg}\n\n${helpText()}`);
    }
  }
  return parsed;
}

function helpText() {
  return [
    "Usage: node src/server.js [options]",
    "",
    "Options:",
    "  --plan-id <id>             YNAB plan/budget id. Env: YNAB_PLAN_ID",
    "  --api-base-url <url>       YNAB API base URL. Env: YNAB_API_BASE_URL",
    "  --keychain-service <name>  macOS Keychain service. Env: YNAB_KEYCHAIN_SERVICE",
    "  --keychain-account <name>  macOS Keychain account. Env: YNAB_KEYCHAIN_ACCOUNT",
    "",
    "Defaults to Keychain service ynab-mcp."
  ].join("\n");
}
