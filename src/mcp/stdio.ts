import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "../core/config.js";
import { PROVIDERS } from "../providers/registry.js";
import { createService } from "../service/service.js";
import { createMcpServer } from "./server.js";

/**
 * MCP entry point over stdio.
 *
 * Nothing may be written to stdout: it carries the JSON-RPC framing, and a
 * stray log line corrupts the stream. Diagnostics go to stderr.
 */
const main = async (): Promise<void> => {
  const config = loadConfig(
    process.env,
    PROVIDERS.map((module) => module.meta)
  );
  const service = createService(config);
  await createMcpServer(service).connect(new StdioServerTransport());

  const ready = service
    .providers()
    .filter((provider) => provider.configured)
    .map((provider) => provider.id);
  console.error(`component-markets MCP server ready (providers: ${ready.join(", ") || "none configured"})`);
};

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
