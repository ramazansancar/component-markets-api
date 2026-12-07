import { readFileSync } from "node:fs";
import type { Config } from "@/core/config.js";
import type { Offer, Provider, ProviderAnswer, ProviderMeta, ProviderModule, SearchOptions } from "@/providers/types.js";

export const configFor = (overrides: Partial<Config> = {}): Config => ({
  host: "127.0.0.1",
  port: 0,
  allowedHosts: [],
  logLevel: "silent",
  cacheTtlMs: 0,
  cacheMaxEntries: 10,
  enabledProviders: [],
  disabledProviders: [],
  credentials: {},
  secrets: [],
  ...overrides,
});

type Responder = (url: string, init: RequestInit) => Response | Promise<Response>;

/** A fetch that answers from a queue, recording every call. */
export const fakeFetch = (...responders: Responder[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    const next = responders.shift();
    if (!next) throw new Error(`unexpected request to ${url}`);
    return next(url, init);
  }) as typeof fetch;
  return { impl, calls };
};

export const noSleep = async () => {};

export const fixture = (path: string): unknown => JSON.parse(readFileSync(new URL(`./fixtures/${path}`, import.meta.url), "utf8"));

export const metaFor = (id: string, overrides: Partial<ProviderMeta> = {}): ProviderMeta => ({
  id,
  name: `Provider ${id}`,
  homepage: `https://${id}.test`,
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Public endpoints", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: `https://${id}.test` }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: `docs/providers/${id}.md`,
  contract: { query: "NE555" },
  ...overrides,
});

export const offerFor = (provider: string, overrides: Partial<Offer> = {}): Offer => ({
  provider,
  sku: "SKU-1",
  mpn: "NE555P",
  manufacturer: "Texas Instruments",
  description: "Timer IC",
  stock: 100,
  moq: 1,
  orderMultiple: 1,
  packaging: null,
  priceBreaks: [{ quantity: 1, unitPrice: 12.5, unitPriceExVat: 12.5, unitPriceIncVat: 15, currency: "TRY" }],
  vat: { rate: 20, source: "provider" },
  leadTimeDays: null,
  lifecycle: "active",
  datasheetUrl: null,
  url: `https://${provider}.test/p/1`,
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  extra: {},
  fetchedAt: "2026-11-08T00:00:00.000Z",
  ...overrides,
});

/** A provider module answering from a function, counting calls. */
export const fakeModule = (
  meta: ProviderMeta,
  search: (query: string, options: SearchOptions) => ProviderAnswer | Promise<ProviderAnswer>
): ProviderModule & { calls: () => number } => {
  let calls = 0;
  return {
    meta,
    calls: () => calls,
    create: (): Provider => ({
      meta,
      search: async (query, options) => {
        calls++;
        return search(query, options);
      },
    }),
  };
};
