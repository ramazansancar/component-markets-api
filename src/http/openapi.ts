import { z } from "zod";
import { REPO_URL, SERVICE_NAME } from "@/core/project.js";
import { OfferSchema } from "@/providers/types.js";
import { DEFAULT_SEARCH_LIMIT, MAX_QUERY_LENGTH, MAX_SEARCH_LIMIT } from "@/service/service.js";

const error = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: {
          type: "string",
          description:
            "validation_error, not_found, rate_limited, provider_auth_failed, provider_unreachable, provider_error, " +
            "provider_schema_changed, not_supported, unauthorized, host_not_allowed, internal_error",
        },
        message: { type: "string" },
        provider: { type: "string" },
        upstreamStatus: { type: "integer" },
      },
      additionalProperties: true,
    },
  },
} as const;

const warning = {
  type: "object",
  required: ["code", "provider", "subject", "message", "issues", "skipped", "reportIssueUrl"],
  properties: {
    code: {
      type: "string",
      enum: ["provider_schema_changed", "adapter_output_invalid"],
      description:
        "provider_schema_changed: the provider changed its response format (types). adapter_output_invalid: a bug in the adapter.",
    },
    provider: { type: "string" },
    subject: { type: "string", description: "What was being read, e.g. search response or search item." },
    message: { type: "string" },
    issues: { type: "array", items: { type: "string" }, description: "Paths and expectations, never values." },
    skipped: { oneOf: [{ type: "integer" }, { const: "all" }], description: "Items left out; all when nothing could be read." },
    reportIssueUrl: { type: "string", format: "uri", description: `Pre-filled issue on ${REPO_URL}.` },
  },
} as const;

/** OpenAPI 3.1 description of the HTTP API. The offer schema is generated from the zod contract the adapters are checked against. */
export const buildOpenApiDocument = (serverUrl: string, version: string) => ({
  openapi: "3.1.0",
  info: {
    title: SERVICE_NAME,
    version,
    description: "Search electronic components across distributors and maker shops, and compare price and stock.",
    license: { name: "MIT", identifier: "MIT" },
  },
  servers: [{ url: serverUrl }],
  components: {
    securitySchemes: { bearer: { type: "http", scheme: "bearer", description: "Required when the server sets API_TOKEN." } },
    schemas: {
      Offer: z.toJSONSchema(OfferSchema, { io: "output" }),
      Warning: warning,
      Error: error,
    },
  },
  security: [{ bearer: [] }, {}],
  paths: {
    "/health": {
      get: {
        summary: "Liveness probe",
        security: [],
        responses: { "200": { description: "Running." } },
      },
    },
    "/providers": {
      get: {
        summary: "Installed providers, whether each is configured, region, customs model and price basis",
        parameters: [
          {
            name: "detail",
            in: "query",
            required: false,
            description: "full (default) or compact: id, name, kind, platform, country, VAT basis, configured.",
            schema: { type: "string", enum: ["full", "compact"], default: "full" },
          },
        ],
        responses: { "200": { description: "Providers." } },
      },
    },
    "/product": {
      get: {
        summary: "One product's description and technical data, from a provider and an offer's url",
        parameters: [
          { name: "provider", in: "query", required: true, schema: { type: "string" } },
          {
            name: "url",
            in: "query",
            required: true,
            description: "The offer's url. Must be on the provider's own site.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "The product, or null with warnings when its page could not be read." },
          "400": { description: "Unknown provider, or an address that is not on its site." },
          "501": { description: "This provider cannot read product details yet." },
        },
      },
    },
    "/search": {
      get: {
        summary: "Search parts across providers in parallel",
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string", minLength: 1, maxLength: MAX_QUERY_LENGTH } },
          {
            name: "providers",
            in: "query",
            required: false,
            description: "Comma-separated provider ids. Default: every configured one.",
            schema: { type: "string" },
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: MAX_SEARCH_LIMIT, default: DEFAULT_SEARCH_LIMIT },
          },
          {
            name: "inStock",
            in: "query",
            required: false,
            description:
              "1 or true: leave out offers the shop says are sold out (offers whose stock it does not state are kept); each provider's soldOutHidden counts them.",
            schema: { type: "string", enum: ["1", "0", "true", "false"] },
          },
          {
            name: "unmatched",
            in: "query",
            required: false,
            description:
              "1 or true: keep a shop's answer even when not one of its offers mentions the query. By default such answers are left out (shops that find nothing often list unrelated products); unmatchedHidden counts them.",
            schema: { type: "string", enum: ["1", "0", "true", "false"] },
          },
          {
            name: "detail",
            in: "query",
            required: false,
            description:
              "full (default): every field of every offer, as described below. compact: what the MCP tool returns by default - a flat offers list (provider, name, price with VAT, stock or inStock, url, extra flags), per-shop facts once in shops, and noOffers.",
            schema: { type: "string", enum: ["full", "compact"], default: "full" },
          },
        ],
        responses: {
          "200": {
            description: "Per-provider offers or errors, skipped providers and format-change warnings.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    query: { type: "string" },
                    limit: { type: "integer" },
                    results: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["provider", "ok"],
                        properties: {
                          provider: { type: "string" },
                          ok: { type: "boolean" },
                          cached: { type: "boolean" },
                          offers: { type: "array", items: { $ref: "#/components/schemas/Offer" } },
                          soldOutHidden: { type: "integer", description: "With inStock: offers left out as sold out." },
                          unmatchedHidden: {
                            type: "integer",
                            description: "Offers left out because not one of the shop's offers mentions the query.",
                          },
                          error: error.properties.error,
                        },
                      },
                    },
                    skipped: { type: "array", items: { type: "object" } },
                    inStockOnly: { type: "boolean" },
                    keepUnmatched: { type: "boolean" },
                    warnings: { type: "array", items: { $ref: "#/components/schemas/Warning" } },
                  },
                },
              },
            },
          },
          "400": { description: "Bad query.", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
        },
      },
    },
    "/mcp": {
      post: {
        summary: "MCP over Streamable HTTP (stateless, JSON responses): the same tools as the stdio server",
        responses: { "200": { description: "JSON-RPC response." } },
      },
    },
  },
});
