import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { errorBody } from "@/core/errors.js";
import { REPO_URL, SERVICE_NAME } from "@/core/project.js";
import { Redactor } from "@/core/redact.js";
import { VERSION } from "@/core/version.js";
import { compactProviders, compactSearch, DETAILS, type Detail } from "@/service/compact.js";
import { MAX_QUERY_LENGTH, MAX_SEARCH_LIMIT, type Service } from "@/service/service.js";
import { createMcpLogger } from "./logger.js";

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

export interface McpServerOptions {
  /** Relay tool-call log lines to the HTTP server. Off when the HTTP server is the one serving MCP. */
  relayLogs?: boolean;
}

const BASE_INSTRUCTIONS =
  "Electronic component markets: distributors and maker shops in Turkey and worldwide. Start with " +
  "providers_list to see which providers are installed and configured, then part_search to search them in " +
  "parallel. A provider that fails is listed with its error; the others still answer. " +
  'Answers are compact by default: each offer gives provider, name (it usually carries the key spec, such as "8GB"), ' +
  "price (one piece, with VAT), stock or inStock, url, and extra flags only where they change what the price or stock " +
  "means; what holds for a whole shop (vat, vatRate, duties, shipsFrom, customs, terms) is in shops[provider] once, and " +
  "noOffers lists providers that found nothing, and unmatched those whose answer was left out because not one offer " +
  "mentions the query (shops that find nothing often list unrelated products; keepUnmatched shows them). Where shops[provider].vat is unknown, price is the shop's own figure " +
  "and not comparable as with or without VAT. A company that reclaims VAT compares prices without VAT: price divided by " +
  "(1 + vatRate/100). Ask for detail full only when you need what compact leaves out (codes, brand, quantity breaks, " +
  "prices in other currencies, every adapter field); it is many times larger. The notes below name full-format fields; " +
  "compact keeps the flags under the same extra names. " +
  "VAT: every price break has unitPriceExVat (without VAT) and unitPriceIncVat (with VAT); offer.vat says " +
  "the rate and whether the provider stated it (provider) or the country's standard rate was assumed " +
  "(standard-rate). A company that reclaims VAT compares unitPriceExVat; an individual buyer compares " +
  "unitPriceIncVat. Use the same one for every offer in a comparison and say which one you used; if you do " +
  "not know whether the user buys as a company or as an individual, ask, or show both. " +
  "Duties are separate: read priceBasis.duties and shipping (warehouse country, customs model) before " +
  "calling an imported offer cheaper than a local one. A value of null means the provider did not say. " +
  "Currencies differ between providers (some shops price in USD) and nothing is converted yet: never rank prices in " +
  "different currencies against each other as they stand. otherCurrencyPrices is the same product's price as the shop itself states it in another currency (often the USD or EUR it is priced in), so show it beside the TL price; it may help compare with a shop that sells in that currency. " +
  "A result's terms say what a shop charges for shipping (freeShippingFrom, flatShippingFee), with where and when it was read: add them when comparing a whole order, and say that they can change. No terms means not looked up, not free. extra.freeShipping marks a product shipped free whatever the cart. " +
  "extra.priceOnRequest means the shop sells that product by quote: say how many it has in stock and that a quote is needed. " +
  "extra.priceRounded means the price is rounded to whole units and can be some percent off, which matters on cheap parts in quantity. " +
  "extra.priceNotShown means the product is out of stock and the shop hides the figure given. " +
  "extra.priceFrom means the price is a starting price and the product page can be higher: use get_product before relying on it. " +
  "extra.statedStock is a figure the shop keeps but does not show its customers, and it is not known to be a count: do not quote it as how many are available. " +
  "extra.soldOutOnCard means the search result says sold out but the product page can say otherwise: use get_product before saying either. " +
  "To find the same product across shops, compare both sku and mpn: shops selling from one supplier's XML feed share stock codes, so the same code is a strong hint even when it is not a manufacturer's part number. " +
  "get_product reads one product's description and technical data. It costs the shop a page, so use it on the few " +
  "offers you are deciding between, not on every result. Shops sell the same imported module under different names " +
  "and brands: compare what is in the specs and description (size, voltage, pack quantity, contents), and say when a " +
  "match is a judgement rather than the same part number. " +
  "If a result has warnings with code provider_schema_changed, a provider changed its response format: tell " +
  "the user plainly that the provider's format (types) changed and some results may be missing, and suggest " +
  "reporting it.";

const REPORT_WITH_TOOL =
  " issue_report can file that report: call it first with dryRun true, show the user the title and body, and " +
  "only with the user's explicit yes call it again with dryRun false. If it finds an existing issue, point the " +
  "user to that one instead.";

const REPORT_BY_LINK = ` Give the user the warning's reportIssueUrl, a pre-filled issue on ${REPO_URL}.`;

/**
 * The MCP face of the service: the same operations as the HTTP API, as tools.
 *
 * Results are JSON text. Failures come back as `isError` results carrying the
 * same error body the HTTP API returns, rather than thrown, so the model sees
 * the reason and can act on it instead of seeing a generic tool failure.
 */
export const createMcpServer = (service: Service, options: McpServerOptions = {}): McpServer => {
  const { config } = service;
  const redactor = new Redactor(config.secrets);
  const logger = createMcpLogger(config, { relay: options.relayLogs ?? true });
  const canReport = service.issues.enabled();

  const server = new McpServer(
    { name: SERVICE_NAME, version: VERSION },
    { instructions: BASE_INSTRUCTIONS + (canReport ? REPORT_WITH_TOOL : REPORT_BY_LINK) }
  );

  /** Compact answers are sent without indentation: it is a third of their size. */
  const ok = (value: unknown, indent = true): ToolResult => ({
    content: [{ type: "text", text: indent ? JSON.stringify(value, null, 2) : JSON.stringify(value) }],
  });

  const fail = (error: unknown): ToolResult => {
    const body = errorBody(error);
    body.error.message = redactor.redact(body.error.message);
    return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], isError: true };
  };

  /** Runs a handler, turning thrown errors into isError results. */
  const safely =
    <A extends Record<string, unknown>>(handler: (args: A) => Promise<unknown> | unknown) =>
    async (args: A): Promise<ToolResult> => {
      try {
        return ok(await handler(args), args.detail === "full");
      } catch (error) {
        return fail(error);
      }
    };

  server.registerTool(
    "providers_list",
    {
      title: "List providers",
      description:
        "Installed providers: id, name, kind, platform, country, what its prices include and whether it is configured. " +
        "detail full adds shipping, customs, storefronts, terms and each environment variable.",
      inputSchema: {
        detail: z.enum(DETAILS).optional().describe("compact (default) or full."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    logger.wrap(
      "providers_list",
      safely(({ detail }: { detail?: Detail }) => (detail === "full" ? service.providers() : compactProviders(service.providers())))
    )
  );

  server.registerTool(
    "part_search",
    {
      title: "Search parts",
      description:
        "Free-text or part-number search across providers in parallel. Compact by default: offers with provider, " +
        "name, price with VAT, stock and url, per-shop VAT basis and shipping terms once, providers that found nothing, " +
        "and warnings when a provider's response format has changed. detail full returns every field of every offer " +
        "(codes, brand, price breaks with and without VAT, MOQ, other currencies), many times larger.",
      inputSchema: {
        query: z.string().min(1).max(MAX_QUERY_LENGTH).describe("Part number (e.g. NE555P) or words (e.g. DHT22 sensor module)."),
        providers: z.array(z.string().min(1)).optional().describe("Provider ids from providers_list. Default: every configured one."),
        limit: z.number().int().min(1).max(MAX_SEARCH_LIMIT).optional().describe("Most offers per provider, default 10."),
        inStockOnly: z
          .boolean()
          .optional()
          .describe(
            "Leave out offers the shop says are sold out. Offers whose stock the shop does not state are kept. " +
              "Each provider's soldOutHidden says how many were left out."
          ),
        keepUnmatched: z
          .boolean()
          .optional()
          .describe(
            "Keep a shop's answer even when not one of its offers mentions the query. By default such answers are left " +
              "out (shops that find nothing often list unrelated products) and named in unmatched."
          ),
        detail: z.enum(DETAILS).optional().describe("compact (default) or full."),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    logger.wrap(
      "part_search",
      safely(
        async ({
          query,
          providers,
          limit,
          inStockOnly,
          keepUnmatched,
          detail,
        }: {
          query: string;
          providers?: string[];
          limit?: number;
          inStockOnly?: boolean;
          keepUnmatched?: boolean;
          detail?: Detail;
        }) => {
          const result = await service.search({ query, providers, limit, inStockOnly, keepUnmatched });
          return detail === "full" ? result : compactSearch(result);
        }
      )
    )
  );

  server.registerTool(
    "get_product",
    {
      title: "Get product details",
      description:
        "One product's description and technical data from its shop: plain-text description, specs as the shop writes " +
        "them, stock code, part number, brand, datasheet link and any quantity prices shown only there. Pass an offer's " +
        "provider and url from part_search. Use it to tell apart or match products, on the few you are deciding between: " +
        "each call reads a page from the shop. Results are kept for a day.",
      inputSchema: {
        provider: z.string().min(1).describe("The offer's provider."),
        url: z.string().min(1).max(2000).describe("The offer's url, as part_search returned it."),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    logger.wrap(
      "get_product",
      safely(({ provider, url }: { provider: string; url: string }) => service.getProduct({ provider, url }))
    )
  );

  if (canReport) {
    server.registerTool(
      "issue_report",
      {
        title: "Report a provider format change",
        description:
          `Files an issue on ${REPO_URL} for a provider_schema_changed warning, under the GitHub account of the ` +
          "configured token. dryRun defaults to true: it returns the title and body and any open issue with the same " +
          "title, and files nothing. Show that to the user and call again with dryRun false only after they agree. " +
          "When an open issue already exists, nothing new is filed.",
        inputSchema: {
          provider: z.string().min(1).describe("The warning's provider."),
          subject: z.string().min(1).max(100).describe("The warning's subject."),
          issues: z.array(z.string().min(1)).min(1).max(20).describe("The warning's issues, as given."),
          note: z.string().max(2000).optional().describe("Optional context from the user, such as what they searched for."),
          dryRun: z.boolean().optional().describe("Default true. False files the issue."),
        },
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      },
      logger.wrap(
        "issue_report",
        safely((args: { provider: string; subject: string; issues: string[]; note?: string; dryRun?: boolean }) =>
          service.issues.report(args)
        )
      )
    );
  }

  return server;
};
