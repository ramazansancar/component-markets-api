import { ResponseCache, cacheKey } from "../core/cache.js";
import type { Config } from "../core/config.js";
import { type ErrorBody, errorBody, ProviderSchemaError, ValidationError } from "../core/errors.js";
import { HttpClient } from "../core/http.js";
import { Redactor } from "../core/redact.js";
import { hostIntervalsOf, PROVIDERS } from "../providers/registry.js";
import { checkOffers, schemaWarning } from "../providers/schema.js";
import type { Offer, Provider, ProviderAnswer, ProviderMeta, ProviderModule, ProviderWarning } from "../providers/types.js";
import { createIssueReporter } from "./issues.js";

export const DEFAULT_SEARCH_LIMIT = 10;
export const MAX_SEARCH_LIMIT = 50;
export const MAX_QUERY_LENGTH = 200;

export interface ProviderInfo extends Omit<ProviderMeta, "env" | "contract"> {
  /** Ready to query: needs no variables, or has all of them. */
  configured: boolean;
  /** Left out through DISABLED_PROVIDERS. */
  disabled: boolean;
  /** Variable names to set to enable it; values are never shown. */
  env: { name: string; secret: boolean; description: string; set: boolean }[];
}

export type ProviderResult =
  | { provider: string; ok: true; cached: boolean; offers: Offer[] }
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
}

export interface SearchResult {
  query: string;
  limit: number;
  results: ProviderResult[];
  skipped: SkippedProvider[];
  /**
   * Responses that did not match what an adapter expects (a provider changed
   * its format) and adapter output that broke the offer contract. Each one
   * carries reportIssueUrl, a pre-filled issue to report it with.
   */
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
  const modules = (deps.providers ?? PROVIDERS).filter((module) => !config.disabledProviders.includes(module.meta.id));
  const allModules = deps.providers ?? PROVIDERS;
  const redactor = new Redactor(config.secrets);
  const http = deps.http ?? new HttpClient({ redactor, hostIntervals: hostIntervalsOf(modules) });
  const cache = new ResponseCache(config.cacheTtlMs, config.cacheMaxEntries);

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
      const { env, contract: _contract, ...rest } = meta;
      const disabled = config.disabledProviders.includes(meta.id);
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
      return { offers: checked.offers, warnings };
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
      if (config.disabledProviders.includes(id)) {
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

    const settled = await Promise.allSettled(
      chosen.map((module) =>
        ask(module, { op: "search", provider: module.meta.id, query, limit }, (provider) => provider.search(query, { limit }))
      )
    );

    const results = settled.map((outcome, index): ProviderResult => {
      const provider = chosen[index]!.meta.id;
      if (outcome.status === "fulfilled") {
        warnings.push(...outcome.value.warnings);
        return { provider, ok: true, cached: outcome.value.cached, offers: outcome.value.offers.slice(0, limit) };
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

    return { query, limit, results, skipped, warnings };
  };

  const issues = createIssueReporter(config, { knownProviders: knownIds, fetch: deps.githubFetch, redactor });

  return { config, cache, providers, search, issues };
};

export type Service = ReturnType<typeof createService>;
