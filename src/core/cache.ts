/**
 * In-memory response cache keyed by the exact request.
 *
 * Prices and stock move during the day, but an agent comparing parts asks the
 * same question several times in a row, and the scraped shops are the slowest
 * and most rate-sensitive calls this project makes. Repeating an identical
 * read inside the TTL returns identical data while spending the shop's
 * patience. The cache is per-process and holds no credentials, only responses
 * already fetched for the caller.
 */
export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  entries: number;
  ttlSeconds: number;
  maxEntries: number;
}

export class ResponseCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  /** Fetches already running, so parallel callers share one upstream request. */
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 200
  ) {}

  get enabled(): boolean {
    return this.ttlMs > 0;
  }

  /**
   * Returns the cached value for `key`, or computes and stores it.
   *
   * A rejected promise is never stored: a transient 429 or a network blip must
   * not be replayed for the rest of the TTL.
   */
  async resolve<T>(key: string, compute: () => Promise<T>): Promise<T> {
    if (!this.enabled) return compute();

    const existing = this.store.get(key);

    if (existing && existing.expiresAt > Date.now()) {
      this.hits++;
      // Re-inserting moves the key to the end of the Map's insertion order,
      // which is what makes the eviction below least-recently-used.
      this.store.delete(key);
      this.store.set(key, existing);
      return existing.value as T;
    }

    if (existing) this.store.delete(key);

    // A request for a key already being fetched joins that fetch rather than
    // starting a second one. Without this, callers that fan out over several
    // providers at once - a search across every provider does - spend one upstream
    // request per caller for what is a single query, since nothing has been
    // stored yet when the parallel calls arrive.
    const pending = this.inFlight.get(key);
    if (pending) {
      this.hits++;
      return pending as Promise<T>;
    }

    this.misses++;

    const promise = compute()
      .then((value) => {
        this.set(key, value);
        return value;
      })
      .finally(() => {
        // Cleared on failure too, so a rejected fetch is not replayed to every
        // later caller for the rest of the TTL.
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);

    return promise;
  }

  /** Remember an answer that came with a different request, such as details included in a catalogue. */
  set<T>(key: string, value: T): void {
    if (!this.enabled) return;
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    this.evict();
  }

  /** Drops expired entries first, then the oldest, until under the ceiling. */
  private evict(): void {
    if (this.store.size <= this.maxEntries) return;

    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt <= now) this.store.delete(key);
    }

    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next();
      if (oldest.done) break;
      this.store.delete(oldest.value);
    }
  }

  clear(): void {
    this.store.clear();
    // In-flight fetches are deliberately left alone: they have callers waiting
    // on them, and cancelling would fail those requests rather than refresh
    // them. They simply will not be stored once they land.
  }

  stats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      entries: this.store.size,
      ttlSeconds: Math.round(this.ttlMs / 1000),
      maxEntries: this.maxEntries,
    };
  }
}

/**
 * Builds a stable cache key from a request.
 *
 * Object keys are sorted so two equivalent requests that happen to serialise
 * their parameters in a different order still hit the same entry.
 */
export const cacheKey = (parts: unknown): string =>
  JSON.stringify(parts, (_key, value) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    }
    return value;
  });
