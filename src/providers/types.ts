import { z } from "zod";
import type { HttpClient } from "@/core/http.js";

/**
 * The provider contract.
 *
 * Every shape here is a zod schema with its TypeScript type inferred from it,
 * so the same definition is checked at compile time in the adapters and at run
 * time on what they return. The rule carried over from extension-stores-api:
 * a value the provider did not give is `null`, never a missing key, so a
 * caller can tell "not said" from "forgot to map".
 */

const countryCode = z.string().regex(/^[A-Z]{2}$/, "ISO 3166-1 alpha-2, upper case");
const currencyCode = z.string().regex(/^[A-Z]{3}$/, "ISO 4217, upper case");

export const ShippingSchema = z.object({
  /** Where the stock ships from, ISO-2: "TR", "US", "CN", "DE". */
  warehouseCountry: countryCode,
  /** Countries delivered to, or "*" for worldwide. */
  shipsTo: z.union([z.array(countryCode).min(1), z.literal("*")]),
  /**
   * LOCAL: domestic sale, no customs. DDP: duties paid by the seller and in
   * the price. DAP: duties and import VAT paid by the buyer on arrival.
   */
  customsModel: z.enum(["LOCAL", "DDP", "DAP"]),
  estimatedDeliveryDays: z.object({ min: z.number().int().nonnegative(), max: z.number().int().nonnegative() }).nullable(),
});
export type Shipping = z.infer<typeof ShippingSchema>;

/** What a price includes. Prices on different bases are not comparable as they stand. */
export const PriceBasisSchema = z.object({
  vat: z.enum(["included", "excluded", "unknown"]),
  duties: z.enum(["included", "excluded", "n/a"]),
});
export type PriceBasis = z.infer<typeof PriceBasisSchema>;

export const PriceBreakSchema = z
  .object({
    /** Unit price applies from this quantity up. */
    quantity: z.number().int().positive(),
    /** As the provider quotes it, on the offer's priceBasis. */
    unitPrice: z.number().nonnegative(),
    /** Without VAT: what a business that reclaims VAT compares. null when it cannot be known. */
    unitPriceExVat: z.number().nonnegative().nullable(),
    /** With VAT: what an individual pays. null when it cannot be known. */
    unitPriceIncVat: z.number().nonnegative().nullable(),
    currency: currencyCode,
  })
  .refine((price) => price.unitPriceExVat == null || price.unitPriceIncVat == null || price.unitPriceIncVat >= price.unitPriceExVat, {
    message: "unitPriceIncVat must not be below unitPriceExVat",
    path: ["unitPriceIncVat"],
  });
export type PriceBreak = z.infer<typeof PriceBreakSchema>;

export const VatSchema = z.object({
  /** Percent, e.g. 20. null when unknown. */
  rate: z.number().nonnegative().max(100).nullable(),
  /** provider: the provider states the rate. standard-rate: the country's standard rate, assumed. */
  source: z.enum(["provider", "standard-rate"]).nullable(),
});
export type Vat = z.infer<typeof VatSchema>;

/**
 * The same price in another currency, as the shop itself states it: many shops
 * price a product in dollars or euros and sell it in TL at their own rate.
 */
export const OtherCurrencyPriceSchema = z.object({
  amount: z.number().nonnegative(),
  currency: currencyCode,
  vat: z.enum(["included", "excluded"]),
  /** Before a discount, in the same currency and on the same VAT basis. */
  listAmount: z.number().nonnegative().nullable(),
});
export type OtherCurrencyPrice = z.infer<typeof OtherCurrencyPriceSchema>;

export const LIFECYCLES = ["active", "nrnd", "eol", "obsolete"] as const;

export const OfferSchema = z.object({
  provider: z.string().min(1),
  /** The provider's own part code. */
  sku: z.string().min(1).nullable(),
  /** Manufacturer part number. Modules and kits in maker shops often have none. */
  mpn: z.string().min(1).nullable(),
  manufacturer: z.string().min(1).nullable(),
  /** Product name or description as the provider gives it. */
  description: z.string().nullable(),
  /** null: the provider did not say. 0: out of stock. */
  stock: z.number().int().nonnegative().nullable(),
  moq: z.number().int().positive().nullable(),
  orderMultiple: z.number().int().positive().nullable(),
  /** Cut Tape, Reel, Tray, ... */
  packaging: z.string().nullable(),
  /** Ascending by quantity. Empty when the provider shows no price. */
  priceBreaks: z.array(PriceBreakSchema),
  /** The product's price in other currencies, when the shop states one. Absent otherwise. */
  otherCurrencyPrices: z.array(OtherCurrencyPriceSchema).optional(),
  /** The VAT rate behind unitPriceExVat / unitPriceIncVat. */
  vat: VatSchema,
  leadTimeDays: z.number().int().nonnegative().nullable(),
  lifecycle: z.enum(LIFECYCLES).nullable(),
  datasheetUrl: z.url().nullable(),
  url: z.url(),
  shipping: ShippingSchema,
  priceBasis: PriceBasisSchema,
  /** Provider-specific fields that have no place above. */
  extra: z.record(z.string(), z.unknown()),
  fetchedAt: z.iso.datetime(),
});
export type Offer = z.infer<typeof OfferSchema>;

/** What a shop says about one product beyond a search result: for telling apart and matching products. */
export const ProductDetailsSchema = z.object({
  provider: z.string().min(1),
  url: z.url(),
  name: z.string().nullable(),
  /** The shop's description as plain text, one line per paragraph. */
  description: z.string().nullable(),
  /** "Name: value" lines and table rows found in it, as the shop writes them. Not normalised or checked. */
  specs: z.array(z.object({ name: z.string().min(1), value: z.string().min(1) })),
  sku: z.string().min(1).nullable(),
  /** As the shop states it; some shops fill it with their own code. */
  mpn: z.string().min(1).nullable(),
  manufacturer: z.string().min(1).nullable(),
  datasheetUrl: z.url().nullable(),
  /** The product's price in other currencies, when the shop states one. Absent otherwise. */
  otherCurrencyPrices: z.array(OtherCurrencyPriceSchema).optional(),
  /** Quantity prices shown only on this page. Empty when there are none or the page shows none. */
  priceBreaks: z.array(PriceBreakSchema),
  extra: z.record(z.string(), z.unknown()),
  fetchedAt: z.iso.datetime(),
});
export type ProductDetails = z.infer<typeof ProductDetailsSchema>;

const moneyAmount = z.object({ amount: z.number().nonnegative(), currency: currencyCode });

/**
 * What a shop charges beyond its prices, as it states it: changes without
 * notice, so it carries where it was seen and when.
 */
export const ShopTermsSchema = z.object({
  /** Shipping is free from this cart total. */
  freeShippingFrom: moneyAmount.nullable(),
  /** The same shipping fee whatever the destination. */
  flatShippingFee: moneyAmount.nullable(),
  /** Where it says so. */
  source: z.url(),
  checkedAt: z.iso.date(),
});
export type ShopTerms = z.infer<typeof ShopTermsSchema>;

export const PROVIDER_KINDS = ["distributor", "maker-shop", "marketplace", "aggregator"] as const;
export const PROVIDER_ACCESS = ["official-api", "public-endpoints", "scrape"] as const;
export const CAPABILITIES = ["search", "byMpn", "bySku", "details"] as const;
export type Capability = (typeof CAPABILITIES)[number];

export const ProviderMetaSchema = z.object({
  /** Folder name under src/providers: lower case, digits and dashes. */
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  name: z.string().min(1),
  homepage: z.url(),
  kind: z.enum(PROVIDER_KINDS),
  access: z.enum(PROVIDER_ACCESS),
  /** Directory descriptions of the access method and the stock information the adapter reads. */
  documentation: z.object({
    access: z.string().trim().min(1),
    stock: z.string().trim().min(1),
  }),
  /** Variables that enable this provider; empty when it works without any. Read as one group. */
  env: z.array(
    z.object({
      name: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
      secret: z.boolean(),
      description: z.string().min(1),
    })
  ),
  /** One company can sell to different countries through different sites and currencies. */
  storefronts: z.array(z.object({ country: countryCode, currency: currencyCode, url: z.url() })).min(1),
  /** Default logistics; an offer may override it. */
  shipping: ShippingSchema,
  priceBasis: PriceBasisSchema,
  capabilities: z.partialRecord(z.enum(CAPABILITIES), z.enum(["yes", "planned"])),
  /**
   * The e-commerce platform the shop runs on ("T-Soft", "IdeaSoft", ...), set
   * by the platform adapter; absent for a provider with its own software.
   */
  platform: z.string().min(1).optional(),
  /** Absent when not looked up. */
  terms: ShopTermsSchema.optional(),
  /** docs/providers/<id>.md */
  docs: z.string().regex(/^docs\/providers\/[a-z0-9-]+\.md$/),
  /**
   * A query that should always find something here, used by the live contract
   * check (`pnpm contract`) to notice a format change before users do.
   */
  contract: z.object({ query: z.string().min(1), mpn: z.string().min(1).optional() }),
});
export type ProviderMeta = z.infer<typeof ProviderMetaSchema>;

export interface SearchOptions {
  /** Most offers to return. The service passes its own limit; adapters may stop fetching early. */
  limit: number;
  /**
   * Only products in stock are wanted. An adapter whose shop can filter on
   * its side (Qukasoft's list=stoktakiler) asks it to, reading fewer pages;
   * the service drops offers known to be sold out either way.
   */
  inStockOnly?: boolean;
}

export type LookupOptions = Pick<SearchOptions, "limit">;

/**
 * A provider's answer had parts its adapter could not read. Shown to the
 * caller as a warning next to the offers that could be read, with a link that
 * opens a pre-filled issue.
 */
export interface ProviderWarning {
  code: "provider_schema_changed" | "adapter_output_invalid";
  provider: string;
  /** What was being read, e.g. "search response" or "search item". */
  subject: string;
  message: string;
  /** Paths and expectations, never values. */
  issues: string[];
  /** Items left out because of this; "all" when the response as a whole could not be read. */
  skipped: number | "all";
  reportIssueUrl: string;
}

export interface ProviderAnswer {
  offers: Offer[];
  warnings: ProviderWarning[];
  /** A returned product's longer description mentions the query. Keep the evidence local to this search. */
  matchedInDescription?: boolean;
}

export interface ProductAnswer {
  product: ProductDetails;
  warnings: ProviderWarning[];
}

export interface Provider {
  readonly meta: ProviderMeta;
  search(query: string, options: SearchOptions): Promise<ProviderAnswer>;
  /** Exact manufacturer part number match; no offers when not found. One MPN can come in several packagings. */
  byMpn?(mpn: string, options: LookupOptions): Promise<ProviderAnswer>;
  bySku?(sku: string): Promise<ProviderAnswer>;
  /** One product's details, from an address on this shop that a search returned. Costs a request, so it is asked for per product. */
  getProduct?(url: string): Promise<ProductAnswer>;
}

export interface ProviderContext {
  http: HttpClient;
  /** Values of the variables in meta.env, by name. Empty when the provider declares none. */
  credentials: Record<string, string>;
  /** Injected in tests for a stable fetchedAt. */
  now?: () => Date;
}

/** What each provider folder exports and the registry lists. */
export interface ProviderModule {
  meta: ProviderMeta;
  /** Use node:https for GETs to the shop's primary host on Linux. */
  linuxHttpsGet?: boolean;
  /** Minimum spacing between requests per host, in ms. Scraped shops need one. */
  hostIntervals?: Record<string, number>;
  create(context: ProviderContext): Provider;
}
