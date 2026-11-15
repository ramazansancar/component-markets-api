import { hostname } from "node:os";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { Hono } from "hono";
import type { Context, Next } from "hono";
import { errorBody, errorStatus, ValidationError } from "@/core/errors.js";
import { SERVICE_NAME } from "@/core/project.js";
import { Redactor } from "@/core/redact.js";
import { VERSION } from "@/core/version.js";
import { createMcpServer } from "@/mcp/server.js";
import { compactProviders, compactSearch, DETAILS, type Detail } from "@/service/compact.js";
import type { Service } from "@/service/service.js";
import { accessLog } from "./logger.js";

/** HTTP answers are full by default (programs read them); detail=compact gives the MCP default. */
const detailOf = (value: string | undefined): Detail => {
  if (value === undefined) return "full";
  if (!(DETAILS as readonly string[]).includes(value)) throw new ValidationError(`detail must be one of ${DETAILS.join(", ")}`);
  return value as Detail;
};
import { buildOpenApiDocument } from "./openapi.js";

/**
 * Constant-time token comparison: compared over every byte without an early
 * exit, so a wrong token does not leak its correct prefix through timing.
 */
export const tokenMatches = (provided: string, expected: string): boolean => {
  if (provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < provided.length; i++) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
};

/** Stripped from relayed log messages so one entry cannot forge more lines. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]+/g;

export const createApp = (service: Service): Hono => {
  const { config } = service;
  const redactor = new Redactor(config.secrets);
  const app = new Hono();

  // Logging first, so a rejected token or an unknown route is recorded too.
  app.use("*", accessLog(config));

  // Without a token, a web page could reach this server through the
  // visitor's browser by pointing a domain of its own at 127.0.0.1 (DNS
  // rebinding) and spend the provider quotas configured here. A browser
  // always sends the page's own host name, so only local names are answered:
  // loopback, this container, its Compose service, and ALLOWED_HOSTS.
  const localHosts = new Set(["localhost", "127.0.0.1", "[::1]", hostname().toLowerCase(), SERVICE_NAME, ...config.allowedHosts]);
  app.use("*", async (c: Context, next: Next) => {
    if (config.apiToken || c.req.path === "/health") return next();
    const host = new URL(c.req.url).hostname.toLowerCase();
    if (localHosts.has(host)) return next();
    return c.json(
      {
        error: {
          code: "host_not_allowed",
          message:
            `Requests for "${host}" are refused: without API_TOKEN only local host names are answered, so web pages ` +
            "cannot reach this server through DNS rebinding. Set API_TOKEN, or add the name to ALLOWED_HOSTS.",
        },
      },
      403
    );
  });

  // Auth guards everything except the liveness probe, which container health
  // checks call without credentials.
  app.use("*", async (c: Context, next: Next) => {
    if (!config.apiToken || c.req.path === "/health") return next();

    const header = c.req.header("authorization") ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token || !tokenMatches(token, config.apiToken)) {
      return c.json(
        { error: { code: "unauthorized", message: "Missing or invalid bearer token. Send Authorization: Bearer <API_TOKEN>." } },
        401
      );
    }
    return next();
  });

  app.get("/health", (c) => c.json({ ok: true, service: SERVICE_NAME, version: VERSION }));

  /**
   * MCP over Streamable HTTP, so a client can use the running server instead
   * of starting a process of its own. Stateless: every POST is one JSON-RPC
   * exchange with a fresh MCP server over this same service and its cache. A
   * browser's Origin must be local, as the MCP spec requires against DNS
   * rebinding.
   */
  app.post("/mcp", async (c) => {
    const origin = c.req.header("origin");
    if (origin) {
      let host = "";
      try {
        host = new URL(origin).hostname.toLowerCase();
      } catch {
        // An unparseable Origin is refused like a foreign one.
      }
      if (!localHosts.has(host)) {
        return c.json({ error: { code: "origin_not_allowed", message: `MCP requests from the web page at ${origin} are refused.` } }, 403);
      }
    }
    const server = createMcpServer(service, { relayLogs: false });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    try {
      return await transport.handleRequest(c.req.raw);
    } finally {
      await server.close();
    }
  });
  app.on(["GET", "DELETE"], "/mcp", (c) =>
    c.json(
      {
        error: {
          code: "method_not_allowed",
          message: "This MCP endpoint is stateless: POST JSON-RPC messages. There is no session to open a stream on or to end.",
        },
      },
      405
    )
  );

  app.get("/openapi.json", (c) => {
    const url = new URL(c.req.url);
    return c.json(buildOpenApiDocument(`${url.protocol}//${url.host}`, VERSION));
  });

  /** Discovery: what an agent needs before its first call. */
  app.get("/", (c) =>
    c.json({
      service: SERVICE_NAME,
      version: VERSION,
      description: "Search electronic components across distributors and maker shops, and compare price and stock.",
      endpoints: {
        "GET /health": "Liveness probe, never authenticated.",
        "GET /openapi.json": "OpenAPI 3.1 description of this API.",
        "GET /providers": "Installed providers, whether each is configured, region, customs model and price basis.",
        "GET /product?provider=&url=": "One product's description and technical data, from an offer's url.",
        "GET /search?q=&providers=&limit=": "Search across providers in parallel. Warnings flag providers whose format changed.",
        "GET /cache": "Cache statistics. DELETE /cache empties it.",
        "POST /mcp": "MCP over Streamable HTTP (stateless, JSON responses): the same tools as the stdio server.",
      },
      providers: service.providers().map(({ id, name, configured }) => ({ id, name, configured })),
      cache: service.cache.stats(),
    })
  );

  app.get("/providers", (c) =>
    c.json(detailOf(c.req.query("detail")) === "compact" ? compactProviders(service.providers()) : service.providers())
  );

  app.get("/search", async (c) => {
    const limit = c.req.query("limit");
    const providers = c.req.query("providers");
    const inStock = c.req.query("inStock");
    const unmatched = c.req.query("unmatched");
    if (limit !== undefined && !/^\d+$/.test(limit)) throw new ValidationError("limit must be a whole number");
    if (inStock !== undefined && !/^(1|0|true|false)$/.test(inStock)) throw new ValidationError("inStock must be 1, 0, true or false");
    if (unmatched !== undefined && !/^(1|0|true|false)$/.test(unmatched))
      throw new ValidationError("unmatched must be 1, 0, true or false");
    const result = await service.search({
      query: c.req.query("q") ?? "",
      providers: providers ? providers.split(",") : undefined,
      limit: limit === undefined ? undefined : Number(limit),
      inStockOnly: inStock === "1" || inStock === "true",
      keepUnmatched: unmatched === "1" || unmatched === "true",
    });
    return c.json(detailOf(c.req.query("detail")) === "compact" ? compactSearch(result) : result);
  });

  app.get("/product", async (c) =>
    c.json(await service.getProduct({ provider: c.req.query("provider") ?? "", url: c.req.query("url") ?? "" }))
  );

  app.get("/cache", (c) => c.json(service.cache.stats()));

  app.delete("/cache", (c) => {
    service.cache.clear();
    return c.json({ cleared: true, cache: service.cache.stats() });
  });

  /**
   * Log relay for the MCP server, which runs wherever its client launched it
   * and whose stderr usually disappears into that client. Posting here keeps
   * HTTP requests and MCP tool calls in one stream. The body is
   * caller-supplied text: truncated, stripped of control characters, and
   * prefixed with its source rather than echoed raw.
   */
  app.post("/log", async (c) => {
    let body: { source?: unknown; level?: unknown; message?: unknown };
    try {
      body = await c.req.json();
    } catch {
      throw new ValidationError("POST /log expects a JSON body.");
    }

    const message = typeof body.message === "string" ? body.message : "";
    if (!message.trim()) throw new ValidationError('POST /log needs a non-empty "message" string.');

    const source = typeof body.source === "string" && /^[a-z0-9_-]{1,32}$/i.test(body.source) ? body.source : "external";
    const level = body.level === "error" ? "ERROR" : "INFO";
    const safe = redactor.redact(message.replace(CONTROL_CHARS, " ").trim().slice(0, 2000));
    const line = `${new Date().toISOString()} ${level} ${source.toUpperCase()} ${safe}`;

    if (config.logLevel !== "silent") {
      if (level === "ERROR") console.error(line);
      else console.log(line);
    }
    return c.json({ logged: true });
  });

  app.notFound((c) =>
    c.json(
      {
        error: {
          code: "not_found",
          message: `No route for ${c.req.method} ${new URL(c.req.url).pathname}. GET / lists every endpoint.`,
        },
      },
      404
    )
  );

  app.onError((error, c) => {
    if (config.logLevel === "debug") console.error(error);
    const body = errorBody(error);
    body.error.message = redactor.redact(body.error.message);
    return c.json(body, errorStatus(error) as 400);
  });

  return app;
};
