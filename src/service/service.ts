import { ResponseCache, cacheKey } from "@/core/cache.js";
import type { Config } from "@/core/config.js";
import { type ErrorBody, errorBody, NotSupportedError, ProviderSchemaError, ValidationError } from "@/core/errors.js";
import { HttpClient } from "@/core/http.js";
import { Redactor } from "@/core/redact.js";
import { isUnmatchedAnswer, queryKeywords } from "@/core/relevance.js";
import { hostIntervalsOf, PROVIDERS } from "@/providers/registry.js";
import { checkOffers, schemaWarning } from "@/providers/schema.js";
import {
  type Offer,
  type ProductDetails,
  ProductDetailsSchema,
  type Provider,
  type ProviderAnswer,
  type ProviderMeta,
  type ProviderModule,
  type ProviderWarning,
  type ShopTerms,
} from "@/providers/types.js";
import { createIssueReporter } from "./issues.js";

export const DEFAULT_SEARCH_LIMIT = 10;
export const MAX_SEARCH_LIMIT = 50;
export const MAX_QUERY_LENGTH = 200;

/**
 * The shop says it is sold out: a count of zero, or a sold-out mark. An offer
 * whose stock the shop does not state, or whose card and page disagree
 * (extra.soldOutOnCard), is not known to be sold out.
 */
export const isSoldOut = (offer: Offer): boolean => offer.stock === 0 || offer.extra.inStock === false;

/** Descriptions change rarely, and each read is a whole page from the shop. */
const PRODUCT_TTL_MS = 24 * 60 * 60_000;

export interface ProviderInfo extends Omit<ProviderMeta, "env" | "contract" | "documentation"> {
  /** Ready to query: needs no variables, or has all of them. */
  configured: boolean;
  /** Left out: not among PROVIDERS when that is set, or in DISABLED_PROVIDERS. */
  disabled: boolean;
  /** Variable names to set to enable it; values are never shown. */
  env: { name: string; secret: boolean; description: string; set: boolean }[];
}

export type ProviderResult =
  | {
      provider: string;
      ok: true;
      cached: boolean;
      offers: Offer[];
      terms?: ShopTerms;
      /** With inStockOnly: offers left out because the shop says they are sold out. */
      soldOutHidden?: number;
      /** Offers left out because not one of the shop's offers mentions the query (see keepUnmatched). */
      unmatchedHidden?: number;
    }
  | { provider: string; ok: false; error: ErrorBody };

export interface SkippedProvider {
  provider: string;
  reason: "not_configured" | "disabled";
  /** Variables to set, for not_configured. */
  missingEnv?: string[];
}

export interface SearchRequest {
  query: string;
  /** Provider ids; default every configured one. */
  providers?: string[];
  /** Most offers per provider. */
  limit?: number;
  /** Leave out offers known to be sold out. Offers whose stock the shop does not say are kept. */
  inStockOnly?: boolean;
  /**
   * Keep a shop's answer even when not one of its offers mentions the query.
   * By default such an answer is left out: shops that find nothing often list
   * unrelated products instead.
   */
  keepUnmatched?: boolean;
}

export interface SearchResult {
  query: string;
  limit: number;
  results: ProviderResult[];
  skipped: SkippedProvider[];
  /** Whether offers known to be sold out were left out. */
  inStockOnly: boolean;
  /** Whether answers that do not mention the query were kept. */
  keepUnmatched: boolean;
  /**
   * Responses that did not match what an adapter expects (a provider changed
   * its format) and adapter output that broke the offer contract. Each one
   * carries reportIssueUrl, a pre-filled issue to report it with.
   */
  warnings: ProviderWarning[];
}

export interface ProductRequest {
  provider: string;
  /** The offer's url from a search. */
  url: string;
}

export interface ProductResult {
  provider: string;
  cached: boolean;
  /** null when the page could not be read; warnings say why. */
  product: ProductDetails | null;
  warnings: ProviderWarning[];
}

export interface ServiceDeps {
  http?: HttpClient;
  /** Replaces the registry, in tests. */
  providers?: readonly ProviderModule[];
  /** Replaces fetch for the GitHub issue reporter, in tests. */
  githubFetch?: typeof fetch;
  /** Where warnings are logged. Default stderr; nothing at LOG_LEVEL=silent. */
  onWarning?: (warning: ProviderWarning) => void;
}

const normaliseQuery = (value: string): string => {
  const query = value.replace(/\s+/g, " ").trim();
  if (!query) throw new ValidationError("query must not be empty");
  if (query.length > MAX_QUERY_LENGTH) throw new ValidationError(`query must be at most ${MAX_QUERY_LENGTH} characters`);
  return query;
};

const normaliseLimit = (value: number | undefined): number => {
  if (value === undefined) return DEFAULT_SEARCH_LIMIT;
  if (!Number.isInteger(value) || value < 1 || value > MAX_SEARCH_LIMIT) {
    throw new ValidationError(`limit must be a whole number from 1 to ${MAX_SEARCH_LIMIT}`);
  }
  return value;
};

/**
 * The one layer every interface - HTTP, MCP, CLI - calls into, so a search
 * behaves identically whichever way it was asked for.
 */
export const createService = (config: Config, deps: ServiceDeps = {}) => {
  /** Left out: not among PROVIDERS when that is set, or in DISABLED_PROVIDERS. */
  const isOff = (id: string): boolean =>
    (config.enabledProviders.length > 0 && !config.enabledProviders.includes(id)) || config.disabledProviders.includes(id);
  const modules = (deps.providers ?? PROVIDERS).filter((module) => !isOff(module.meta.id));
  const allModules = deps.providers ?? PROVIDERS;
  const redactor = new Redactor(config.secrets);
  const httpsGetHosts =
    process.platform === "linux"
      ? modules.filter((module) => module.linuxHttpsGet).map((module) => new URL(module.meta.homepage).host)
      : [];
  const http = deps.http ?? new HttpClient({ redactor, hostIntervals: hostIntervalsOf(modules), httpsGetHosts });
  const cache = new ResponseCache(config.cacheTtlMs, config.cacheMaxEntries);
  const productCache = new ResponseCache(config.cacheTtlMs > 0 ? PRODUCT_TTL_MS : 0, config.cacheMaxEntries);

  const onWarning =
    deps.onWarning ??
    ((warning: ProviderWarning) => {
      if (config.logLevel === "silent") return;
      console.error(
        `${new Date().toISOString()} WARN ${warning.code} ${warning.provider} ${warning.subject}: ${warning.issues.join("; ")}`
      );
    });

  const isConfigured = (module: ProviderModule): boolean =>
    module.meta.env.length === 0 || config.credentials[module.meta.id] !== undefined;

  /** Created once, on first use, so a provider that is never asked costs nothing. */
  const instances = new Map<string, Provider>();
  const instance = (module: ProviderModule): Provider => {
    let provider = instances.get(module.meta.id);
    if (!provider) {
      provider = module.create({ http, credentials: config.credentials[module.meta.id] ?? {} });
      instances.set(module.meta.id, provider);
    }
    return provider;
  };

  const knownIds = allModules.map((module) => module.meta.id);

  const providers = (): ProviderInfo[] =>
    allModules.map(({ meta }) => {
      const { env, contract: _contract, documentation: _documentation, ...rest } = meta;
      const disabled = isOff(meta.id);
      const values = config.credentials[meta.id];
      return {
        ...rest,
        configured: !disabled && (env.length === 0 || values !== undefined),
        disabled,
        env: env.map((variable) => ({ ...variable, set: values?.[variable.name] !== undefined })),
      };
    });

  /** Runs one provider call: cached, output checked against the offer contract, warnings logged once. */
  const ask = async (module: ProviderModule, key: unknown, call: (provider: Provider) => Promise<ProviderAnswer>) => {
    const before = cache.stats().hits;
    const answer = await cache.resolve(cacheKey(key), async () => {
      const raw = await call(instance(module));
      const checked = checkOffers(module.meta.id, raw.offers);
      const warnings = [...raw.warnings, ...checked.warnings];
      for (const warning of warnings) onWarning(warning);
      return { offers: checked.offers, warnings, matchedInDescription: raw.matchedInDescription && !checked.warnings.length };
    });
    return { ...answer, cached: cache.stats().hits > before };
  };

  const select = (ids: string[] | undefined): { chosen: ProviderModule[]; skipped: SkippedProvider[] } => {
    const wanted = ids?.map((id) => id.trim().toLowerCase()).filter(Boolean);
    if (wanted?.length) {
      const unknown = wanted.filter((id) => !knownIds.includes(id));
      if (unknown.length) {
        throw new ValidationError(
          `Unknown provider(s): ${unknown.join(", ")}. ` +
            (knownIds.length ? `Known: ${knownIds.join(", ")}.` : "No providers are installed yet.")
        );
      }
    }

    const skipped: SkippedProvider[] = [];
    const chosen: ProviderModule[] = [];
    for (const module of allModules) {
      const { id } = module.meta;
      if (wanted?.length && !wanted.includes(id)) continue;
      if (isOff(id)) {
        if (wanted?.length) skipped.push({ provider: id, reason: "disabled" });
        continue;
      }
      if (!isConfigured(module)) {
        skipped.push({
          provider: id,
          reason: "not_configured",
          missingEnv: module.meta.env.map((variable) => variable.name),
        });
        continue;
      }
      chosen.push(module);
    }
    return { chosen, skipped };
  };

  /**
   * Searches the chosen providers in parallel. A provider that fails is
   * reported with its error and never hides the others; a response in a
   * changed format becomes a warning with an issue link.
   */
  const search = async (request: SearchRequest): Promise<SearchResult> => {
    const query = normaliseQuery(request.query);
    const limit = normaliseLimit(request.limit);
    const { chosen, skipped } = select(request.providers);
    const warnings: ProviderWarning[] = [];
    const inStockOnly = request.inStockOnly === true;
    const keepUnmatched = request.keepUnmatched === true;
    const keywords = queryKeywords(query);
    // Adapters cut their answer to the limit; ask for the most, so sold-out offers
    // left out below do not leave fewer offers than there are in stock.
    const askLimit = inStockOnly ? MAX_SEARCH_LIMIT : limit;

    const settled = await Promise.allSettled(
      chosen.map((module) =>
        ask(module, { op: "search", provider: module.meta.id, query, limit: askLimit, inStockOnly }, (provider) =>
          provider.search(query, { limit: askLimit, ...(inStockOnly ? { inStockOnly } : {}) })
        )
      )
    );

    const results = settled.map((outcome, index): ProviderResult => {
      const provider = chosen[index]!.meta.id;
      if (outcome.status === "fulfilled") {
        warnings.push(...outcome.value.warnings);
        const { terms } = chosen[index]!.meta;
        // Judged on everything the shop answered, before sold-out offers are left out.
        const unmatched = !keepUnmatched && !outcome.value.matchedInDescription && isUnmatchedAnswer(keywords, outcome.value.offers);
        const inStock = inStockOnly ? outcome.value.offers.filter((offer) => !isSoldOut(offer)) : outcome.value.offers;
        const offers = unmatched ? [] : inStock;
        return {
          provider,
          ok: true,
          cached: outcome.value.cached,
          offers: offers.slice(0, limit),
          ...(terms ? { terms } : {}),
          ...(inStockOnly ? { soldOutHidden: outcome.value.offers.length - inStock.length } : {}),
          ...(unmatched ? { unmatchedHidden: Math.min(inStock.length, limit) } : {}),
        };
      }
      const error = outcome.reason;
      if (error instanceof ProviderSchemaError) {
        const warning = schemaWarning("provider_schema_changed", provider, error.subject, error.issues, "all");
        onWarning(warning);
        warnings.push(warning);
      }
      const body = errorBody(error).error;
      body.message = redactor.redact(body.message);
      return { provider, ok: false, error: body };
    });

    return { query, limit, results, skipped, inStockOnly, keepUnmatched, warnings };
  };

  /** The address has to be on the shop's own site, so a tool call cannot make this server fetch anything else. */
  const productUrl = (module: ProviderModule, value: string): string => {
    const bareHost = (host: string) => host.toLowerCase().replace(/^www\./, "");
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new ValidationError("url must be the address of a product, as a search returned it");
    }
    const hosts = [module.meta.homepage, ...module.meta.storefronts.map((storefront) => storefront.url)].map((site) =>
      bareHost(new URL(site).hostname)
    );
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !hosts.includes(bareHost(url.hostname))) {
      throw new ValidationError(`url must be on ${module.meta.name}'s site (${hosts[0]})`);
    }
    return url.toString();
  };

  /** One product's details, for telling apart products a search found. A request per product, kept for a day. */
  const getProduct = async (request: ProductRequest): Promise<ProductResult> => {
    const id = request.provider.trim().toLowerCase();
    const { chosen, skipped } = select([id]);
    const module = chosen[0];
    if (!module) throw new ValidationError(`${id} cannot be used: ${skipped[0]?.reason ?? "not available"}`);
    const url = productUrl(module, request.url);
    const provider = instance(module);
    if (!provider.getProduct) throw new NotSupportedError(id, "get_product", "this provider cannot read product details yet");

    try {
      const before = productCache.stats().hits;
      const answer = await productCache.resolve(cacheKey({ op: "product", provider: id, url }), async () => {
        const raw = await provider.getProduct!(url);
        const checked = ProductDetailsSchema.safeParse(raw.product);
        if (checked.success) return { product: checked.data, warnings: raw.warnings };
        const lines = checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
        return { product: null, warnings: [...raw.warnings, schemaWarning("adapter_output_invalid", id, "product details", lines, 1)] };
      });
      for (const warning of answer.warnings) onWarning(warning);
      return { provider: id, cached: productCache.stats().hits > before, ...answer };
    } catch (error) {
      if (!(error instanceof ProviderSchemaError)) throw error;
      const warning = schemaWarning("provider_schema_changed", id, error.subject, error.issues, "all");
      onWarning(warning);
      return { provider: id, cached: false, product: null, warnings: [warning] };
    }
  };

  const issues = createIssueReporter(config, { knownProviders: knownIds, fetch: deps.githubFetch, redactor });

  return { config, cache, providers, search, getProduct, issues };
};

export type Service = ReturnType<typeof createService>;
