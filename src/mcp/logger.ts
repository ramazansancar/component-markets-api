import type { Config } from "../core/config.js";

const RANK = { silent: 0, error: 1, info: 2, debug: 3 } as const;

/**
 * Arguments echoed into the log line at `info`.
 *
 * An allowlist, like the HTTP logger's: a default-level log should not
 * accumulate arbitrary caller input. A part query is fine to log; a note
 * typed into an issue report is nobody's business in a log line.
 */
const LOGGED_ARGS = ["query", "providers", "provider", "limit", "subject", "dryRun"] as const;

const summarizeArgs = (args: Record<string, unknown>, level: Config["logLevel"]): string => {
  if (RANK[level] >= RANK.debug) {
    // Turning debug on is usually about seeing exactly what was asked for.
    return Object.entries(args)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join(" ");
  }

  const parts: string[] = [];
  for (const name of LOGGED_ARGS) {
    const value = args[name];
    if (value !== undefined && value !== "") {
      parts.push(`${name}=${Array.isArray(value) ? value.join(",") : value}`);
    }
  }

  const known = new Set<string>(LOGGED_ARGS);
  const extra = Object.keys(args).filter((name) => !known.has(name) && args[name] !== undefined);
  if (extra.length > 0) parts.push(`+${extra.join(",")}`);

  return parts.join(" ");
};

const formatDuration = (ms: number): string => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`);

export interface McpLogger {
  /** Wraps a tool handler so every call is timed and recorded. */
  wrap: <A extends Record<string, unknown>, R extends { isError?: boolean }>(
    tool: string,
    handler: (args: A) => Promise<R>
  ) => (args: A) => Promise<R>;
}

/**
 * Logging for MCP tool calls.
 *
 * An MCP server is launched by its client, wherever that client happens to
 * run, and its stderr usually disappears into that client rather than reaching
 * whoever is operating the service. So lines are relayed to the HTTP server's
 * `POST /log`, which puts MCP tool calls and HTTP requests into one ordered
 * stream that `docker compose logs` shows in full.
 *
 * `MCP_LOG_URL` names that server (default `http://127.0.0.1:8792`). The relay
 * is best-effort: it never blocks a tool call and never fails one, because a
 * missing log line matters far less than a broken query. stderr keeps a copy
 * regardless, so nothing is lost when the HTTP server is down.
 *
 * Nothing is ever written to stdout, which carries the JSON-RPC framing - a
 * stray line there corrupts the protocol stream.
 */
export const createMcpLogger = (config: Config, options: { relay?: boolean } = {}): McpLogger => {
  const level = config.logLevel;
  const base = process.env.MCP_LOG_URL?.trim() || "http://127.0.0.1:8792";
  const token = process.env.API_TOKEN?.trim();
  const relayDisabled = options.relay === false || process.env.MCP_LOG_RELAY === "false";

  const write = (message: string, failed: boolean): void => {
    const line = `${new Date().toISOString()} ${failed ? "ERROR" : "INFO"} MCP ${message}`;

    // stderr is safe: only stdout carries the protocol.
    console.error(line);

    if (relayDisabled) return;

    // Fire and forget. A rejected or hanging relay must not affect the tool
    // call that produced it, so failures are swallowed and the request carries
    // its own timeout.
    void fetch(`${base}/log`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        source: "mcp",
        level: failed ? "error" : "info",
        message,
      }),
      signal: AbortSignal.timeout(2000),
    }).catch(() => {});
  };

  return {
    wrap: (tool, handler) => async (args) => {
      if (level === "silent") return handler(args);

      const startedAt = Date.now();

      try {
        const result = await handler(args);
        const failed = result.isError === true;

        if (failed || RANK[level] >= RANK.info) {
          write([tool, formatDuration(Date.now() - startedAt), summarizeArgs(args, level)].filter(Boolean).join(" "), failed);
        }

        return result;
      } catch (error) {
        // A handler that throws rather than returning isError still has to be
        // recorded before the error continues up to the transport.
        write(
          [
            tool,
            formatDuration(Date.now() - startedAt),
            summarizeArgs(args, level),
            `threw: ${error instanceof Error ? error.message : String(error)}`,
          ]
            .filter(Boolean)
            .join(" "),
          true
        );
        throw error;
      }
    },
  };
};
