#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { createLazyContext } from "./context.js";
import { buildTools } from "./tools.js";
import { SERVER_NAME, SERVER_VERSION } from "./server-info.js";

function log(...parts) {
  process.stderr.write(`[ynab-mcp] ${parts.join(" ")}\n`);
}

const MIN_NODE_MAJOR = 22; // ynab SDK 5.x requires Node 22+

async function main() {
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor < MIN_NODE_MAJOR) {
    log(`startup failed: Node ${process.version} is too old; ynab-mcp needs Node ${MIN_NODE_MAJOR} or later.`);
    process.exit(1);
  }

  let ctx;
  try {
    ctx = createLazyContext({ argv: process.argv.slice(2) });
  } catch (error) {
    log("startup failed:", error.message);
    process.exit(1);
  }

  const tools = buildTools(ctx);
  const toolsByName = new Map(tools.map((t) => [t.name, t]));
  log(`ready: v${SERVER_VERSION} plan_id=${ctx.config.plan_id} tools=${tools.length} node=${process.version}`);

  const server = new Server(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = toolsByName.get(name);
    if (!tool) {
      return {
        isError: true,
        content: [{ type: "text", text: `Unknown tool: ${name}` }]
      };
    }

    try {
      return await tool.handler(args ?? {});
    } catch (error) {
      const detail = error?.error?.detail ?? error?.message ?? String(error);
      log(`tool ${name} failed:`, detail);
      return {
        isError: true,
        content: [{ type: "text", text: `Tool ${name} failed: ${detail}` }]
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  log("fatal:", error?.stack ?? error?.message ?? String(error));
  process.exit(1);
});
