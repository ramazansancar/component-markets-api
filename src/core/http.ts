import { ProviderApiError } from "./errors.js";
import { httpsGet } from "./https-get.js";
import { REPO_URL, SERVICE_NAME } from "./project.js";
import { Redactor } from "./redact.js";

/**
 * Sent with every request, so a shop operator who sees this traffic knows
 * what it is and where to complain. Scraping under a fake browser identity is
 * exactly what gets a project blocked.
 */
export const USER_AGENT = `${SERVICE_NAME} (+${REPO_URL})`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Longest wait honoured from a Retry-After header, so a bad value cannot stall a search for hours. */
const MAX_RETRY_AFTER_MS = 60_000;

export interface RequestOptions extends Omit<RequestInit, "signal"> {
  timeoutMs?: number;
  /**
   * How many times to retry a failure that may be transient. Defaults to 3 for
   * idempotent methods and 0 otherwise. Some search APIs (Mouser) take a POST
   * for what is a read; those pass `retries` explicitly.
   */
  retries?: number;
  /**
   * Error statuses whose response is returned instead of thrown, for APIs
   * that explain a rejected request in the body: a GraphQL server answers a
   * query it no longer accepts with 400 and the reason in `errors`.
   */
  okStatuses?: readonly number[];
}

export interface HttpClientOptions {
  fetch?: typeof fetch;
  /** Use Node HTTPS for public GETs on these exact hosts. An injected fetch always takes precedence. */
  httpsGetHosts?: readonly string[];
  redactor?: Redactor;
  /** Minimum spacing between requests to one host, in ms. */
  minIntervalMs?: number;
  /** Per-host overrides of `minIntervalMs`. */
  hostIntervals?: Record<string, number>;
  defaultTimeoutMs?: number;
  /** Injected in tests so retries do not actually wait. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Decodes a body with the charset of its content type, UTF-8 when none is given or the label is unknown. */
export const decodeBody = (body: ArrayBuffer, contentType: string | null): string => {
  const charset = /charset\s*=\s*"?([\w.:-]+)/i.exec(contentType ?? "")?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
};

/** Reads Retry-After as seconds or as an HTTP date. */
export const parseRetryAfter = (value: string | null, now = Date.now()): number | undefined => {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  const date = Date.parse(value);
  if (Number.isNaN(date)) return undefined;
  return Math.min(Math.max(date - now, 0), MAX_RETRY_AFTER_MS);
};

/**
 * fetch with the behaviour every provider call needs: a timeout, retries with
 * exponential backoff and jitter on transient failures, Retry-After honoured,
 * requests to one host spaced out, and errors turned into
 * {@link ProviderApiError} with secrets removed from anything echoed back.
 */
export class HttpClient {
  private readonly fetchImpl: typeof fetch;
  private readonly httpsGetHosts: ReadonlySet<string>;
  private readonly redactor: Redactor;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly minIntervalMs: number;
  private readonly hostIntervals: Record<string, number>;
  private readonly defaultTimeoutMs: number;
  /** Earliest time the next request to each host may start. */
  private readonly nextSlot = new Map<string, number>();

  constructor(options: HttpClientOptions = {}) {
    this.fetchImpl = options.fetch ?? fetch;
    this.httpsGetHosts = new Set(options.fetch ? [] : options.httpsGetHosts);
    this.redactor = options.redactor ?? new Redactor();
    this.sleep = options.sleep ?? defaultSleep;
    this.minIntervalMs = options.minIntervalMs ?? 0;
    this.hostIntervals = options.hostIntervals ?? {};
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 20_000;
  }

  /**
   * Reserves the next free slot for a host and waits for it.
   *
   * The slot is claimed before waiting, so concurrent callers queue behind one
   * another instead of all waking at the same moment.
   */
  private async throttle(host: string): Promise<void> {
    const interval = this.hostIntervals[host] ?? this.minIntervalMs;
    if (interval <= 0) return;

    const now = Date.now();
    const start = Math.max(now, this.nextSlot.get(host) ?? 0);
    this.nextSlot.set(host, start + interval);
    if (start > now) await this.sleep(start - now);
  }

  private backoff(attempt: number): number {
    const base = 500 * 2 ** attempt;
    return base + Math.floor(Math.random() * base * 0.25);
  }

  /** Returns the successful response; anything else throws ProviderApiError. */
  async request(provider: string, url: string, options: RequestOptions = {}): Promise<Response> {
    const { timeoutMs, retries, headers, okStatuses, ...init } = options;
    const method = (init.method ?? "GET").toUpperCase();
    const maxRetries = retries ?? (IDEMPOTENT_METHODS.has(method) ? 3 : 0);
    const { host, protocol } = new URL(url);
    const native = method === "GET" && protocol === "https:" && this.httpsGetHosts.has(host);

    for (let attempt = 0; ; attempt++) {
      await this.throttle(host);

      let response: Response;
      try {
        const requestHeaders = { "user-agent": USER_AGENT, ...headers };
        const signal = AbortSignal.timeout(timeoutMs ?? this.defaultTimeoutMs);
        response = native
          ? await httpsGet(url, requestHeaders, signal)
          : await this.fetchImpl(url, { ...init, method, headers: requestHeaders, signal });
      } catch (error) {
        if (attempt < maxRetries) {
          await this.sleep(this.backoff(attempt));
          continue;
        }
        const reason =
          error instanceof Error && error.name === "TimeoutError"
            ? `timed out after ${timeoutMs ?? this.defaultTimeoutMs}ms`
            : error instanceof Error
              ? error.message
              : String(error);
        throw new ProviderApiError(provider, `${method} ${this.safeUrl(url)} failed: ${reason}`, 0);
      }

      if (response.ok || okStatuses?.includes(response.status)) return response;

      if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
        // Drain the body so the connection can be reused.
        await response.body?.cancel().catch(() => {});
        const wait = parseRetryAfter(response.headers.get("retry-after")) ?? this.backoff(attempt);
        await this.sleep(wait);
        continue;
      }

      throw await this.toError(provider, method, url, response);
    }
  }

  async json<T = unknown>(provider: string, url: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.request(provider, url, {
      ...options,
      headers: { accept: "application/json", ...options.headers },
    });
    const text = await this.readText(provider, url, response, options);
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ProviderApiError(
        provider,
        `${this.safeUrl(url)} returned something other than JSON: ${this.snippet(text)}`,
        response.status
      );
    }
  }

  /** Read UTF-8 after inspecting a response's status and headers, keeping the usual timeout errors. */
  readText(provider: string, url: string, response: Response, options: RequestOptions = {}): Promise<string> {
    return this.readBody(provider, options, url, () => response.text());
  }

  /**
   * Text body plus the final URL after redirects, which scrapers need. The
   * body is decoded with the charset the response declares: some shops still
   * send ISO-8859-9 (PlatinMarket), which `Response.text()` would garble.
   */
  async text(provider: string, url: string, options: RequestOptions = {}): Promise<{ body: string; url: string }> {
    const response = await this.request(provider, url, options);
    const bytes = await this.readBody(provider, options, url, () => response.arrayBuffer());
    return { body: decodeBody(bytes, response.headers.get("content-type")), url: response.url || url };
  }

  /**
   * The timeout covers the body as well, and a slow shop can run out of it
   * after the headers arrived: that is the shop's failure, not this server's.
   */
  private async readBody<T>(provider: string, options: RequestOptions, url: string, read: () => Promise<T>): Promise<T> {
    try {
      return await read();
    } catch (error) {
      const method = (options.method ?? "GET").toUpperCase();
      const reason =
        error instanceof Error && error.name === "TimeoutError"
          ? `timed out after ${options.timeoutMs ?? this.defaultTimeoutMs}ms while reading the response`
          : `the response broke off: ${error instanceof Error ? error.message : String(error)}`;
      throw new ProviderApiError(provider, `${method} ${this.safeUrl(url)} failed: ${reason}`, 0);
    }
  }

  private async toError(provider: string, method: string, url: string, response: Response): Promise<ProviderApiError> {
    const body = await response.text().catch(() => "");
    const detail = this.extractMessage(body);
    return new ProviderApiError(
      provider,
      `${method} ${this.safeUrl(url)} returned ${response.status}` + (detail ? `: ${detail}` : ""),
      response.status
    );
  }

  /** Pulls the human-readable part out of a JSON error body, if there is one. */
  private extractMessage(body: string): string {
    if (!body) return "";
    try {
      const parsed = JSON.parse(body) as Record<string, unknown>;
      const error = parsed.error as Record<string, unknown> | string | undefined;
      const candidate = parsed.detail ?? parsed.message ?? (typeof error === "object" ? error?.message : error) ?? parsed.error_description;
      if (typeof candidate === "string") return this.snippet(candidate);
    } catch {
      // Not JSON; fall through to the raw snippet.
    }
    // HTML error pages are noise in a message.
    return body.trimStart().startsWith("<") ? "" : this.snippet(body);
  }

  private snippet(text: string): string {
    const clean = this.redactor.redact(text.replace(/\s+/g, " ").trim());
    return clean.length > 300 ? `${clean.slice(0, 300)}...` : clean;
  }

  /** The URL without its query string, which can carry keys or tokens. */
  private safeUrl(url: string): string {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  }
}
