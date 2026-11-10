import { ConfigError } from "./errors.js";

export const LOG_LEVELS = ["silent", "error", "info", "debug"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const DEFAULT_PORT = 8792;

/**
 * Five minutes. Stock and prices move during the day, but an agent asks the
 * same search several times while comparing, and the scraped shops are the
 * slowest and most rate-sensitive calls this project makes.
 */
export const DEFAULT_CACHE_TTL_SECONDS = 300;

/** One variable a provider reads, as declared in its meta. */
export interface EnvVar {
  name: string;
  /** Redacted from logs and error bodies. */
  secret: boolean;
  description: string;
}

/** What config needs to know about a provider: its id and the variables that enable it. */
export interface ProviderEnv {
  id: string;
  name: string;
  env: readonly EnvVar[];
}

export interface Config {
  host: string;
  port: number;
  /** When set, every HTTP request except /health must carry it as a bearer token. */
  apiToken?: string;
  /** Host names answered without API_TOKEN, besides the local ones (ALLOWED_HOSTS, comma-separated). */
  allowedHosts: string[];
  logLevel: LogLevel;
  /** Zero disables the in-memory response cache. */
  cacheTtlMs: number;
  cacheMaxEntries: number;
  /** Provider ids to use, all others left out (PROVIDERS, comma-separated). Empty: every provider. */
  enabledProviders: string[];
  /** Provider ids to leave out entirely (DISABLED_PROVIDERS, comma-separated), applied after PROVIDERS. */
  disabledProviders: string[];
  /**
   * Values of each provider's variables, keyed by provider id then variable
   * name. A provider with no variables never appears here: it needs none.
   */
  credentials: Record<string, Record<string, string>>;
  /**
   * GitHub token that may open issues on this project's repository. Unset:
   * format-change warnings carry a link and a command instead.
   */
  githubToken?: string;
  /** Every secret value, so the logger and error serialiser can redact them. */
  secrets: string[];
}

type Env = Record<string, string | undefined>;

const read = (env: Env, name: string): string | undefined => {
  const value = env[name]?.trim();
  return value ? value : undefined;
};

const readNumber = (env: Env, name: string, fallback: number, allowZero = false): number => {
  const raw = read(env, name);
  if (raw === undefined) return fallback;

  const parsed = Number(raw);
  const valid = Number.isFinite(parsed) && (allowZero ? parsed >= 0 : parsed > 0);
  if (!valid) {
    throw new ConfigError(`${name} must be a ${allowZero ? "non-negative" : "positive"} number, received "${raw}"`);
  }
  return parsed;
};

const readList = (env: Env, name: string): string[] =>
  (read(env, name) ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const readLogLevel = (env: Env): LogLevel => {
  const raw = read(env, "LOG_LEVEL")?.toLowerCase();
  if (raw === undefined) return env.DEBUG === "true" ? "debug" : "info";
  if (!(LOG_LEVELS as readonly string[]).includes(raw)) {
    throw new ConfigError(`LOG_LEVEL must be one of ${LOG_LEVELS.join(", ")}, received "${raw}"`);
  }
  return raw as LogLevel;
};

/**
 * Reads a group of variables that only make sense together.
 *
 * Returns undefined when none is set - the provider is simply not configured -
 * and throws when some but not all are, because a half-filled block is always
 * a mistake and is far easier to diagnose here than as an auth failure on the
 * first search.
 */
export const readGroup = (env: Env, label: string, names: readonly string[]): Record<string, string> | undefined => {
  const values = names.map((name) => [name, read(env, name)] as const);
  const present = values.filter(([, value]) => value !== undefined);

  if (present.length === 0) return undefined;
  if (present.length < values.length) {
    const missing = values.filter(([, value]) => value === undefined).map(([name]) => name);
    throw new ConfigError(
      `${label} credentials are incomplete. Missing: ${missing.join(", ")}. ` +
        "Set them all, or remove the ones that are set to disable this provider."
    );
  }
  return Object.fromEntries(values) as Record<string, string>;
};

/**
 * PROVIDERS: the providers to use. A misspelt id would otherwise leave a
 * search with fewer providers than meant and no sign why, so unknown ids stop
 * the start, naming the known ones.
 */
const readEnabledProviders = (env: Env, providers: readonly ProviderEnv[]): string[] => {
  const wanted = readList(env, "PROVIDERS");
  const known = providers.map((provider) => provider.id);
  const unknown = wanted.filter((id) => !known.includes(id));
  if (unknown.length > 0) {
    throw new ConfigError(`PROVIDERS names unknown provider(s): ${unknown.join(", ")}. Known: ${known.join(", ")}`);
  }
  return wanted;
};

export const loadConfig = (env: Env, providers: readonly ProviderEnv[]): Config => {
  const apiToken = read(env, "API_TOKEN");
  const githubToken = read(env, "GITHUB_TOKEN");
  const credentials: Config["credentials"] = {};
  const secrets: string[] = [];

  for (const provider of providers) {
    if (provider.env.length === 0) continue;
    const values = readGroup(
      env,
      provider.name,
      provider.env.map((variable) => variable.name)
    );
    if (!values) continue;
    credentials[provider.id] = values;
    for (const variable of provider.env) {
      if (variable.secret) secrets.push(values[variable.name]!);
    }
  }

  return {
    // Loopback by default: anything that can reach this port can spend your
    // provider API quotas.
    host: read(env, "HOST") ?? "127.0.0.1",
    port: readNumber(env, "PORT", DEFAULT_PORT),
    apiToken,
    allowedHosts: readList(env, "ALLOWED_HOSTS"),
    logLevel: readLogLevel(env),
    cacheTtlMs: readNumber(env, "CACHE_TTL_SECONDS", DEFAULT_CACHE_TTL_SECONDS, true) * 1000,
    cacheMaxEntries: readNumber(env, "CACHE_MAX_ENTRIES", 500),
    enabledProviders: readEnabledProviders(env, providers),
    disabledProviders: readList(env, "DISABLED_PROVIDERS"),
    credentials,
    githubToken,
    secrets: [apiToken, githubToken, ...secrets].filter((value): value is string => value !== undefined && value.length >= 6),
  };
};
