import { exactSearchMatch, rankByPriority } from "@/core/rank.js";
import type { Offer, ProviderMeta, ShopTerms } from "@/providers/types.js";
import type { ProviderInfo, SearchResult } from "./service.js";

/**
 * Answers sized for a model's context. A search across a hundred shops in the
 * full format runs to hundreds of thousands of characters, mostly fields that
 * repeat on every offer (shipping, price basis, fetch time) or are null. The
 * compact format keeps what a comparison needs, states per-shop facts once,
 * and leaves the rest to detail "full".
 */
export const DETAILS = ["compact", "full"] as const;
export type Detail = (typeof DETAILS)[number];

/**
 * Flags that change what the price or stock means; the MCP instructions
 * explain each one. Other extra fields are adapter detail, in "full".
 */
const KEPT_EXTRA = [
  "priceOnRequest",
  "priceRounded",
  "priceNotShown",
  "priceFrom",
  "statedStock",
  "soldOutOnCard",
  "freeShipping",
  "salesUnit",
] as const;

const round = (value: number | null): number | null => (value === null ? null : Math.round(value * 100) / 100);

/** Seller, name (which usually carries the key spec), price, stock, address; what else changes their meaning. */
export interface CompactOffer {
  provider: string;
  name: string | null;
  /** One piece, with VAT; the shop's own figure when its VAT basis is not known (shops[provider].vat). */
  price?: number;
  /** Only when not TRY. */
  currency?: string;
  /** A count, when the shop gives one. */
  stock?: number;
  /** In stock or sold out, when the shop says so without a count. */
  inStock?: boolean;
  url: string;
  extra?: Record<string, unknown>;
}

export const compactOffer = (offer: Offer): CompactOffer => {
  const [first] = offer.priceBreaks;
  const price = first ? round(offer.priceBasis.vat === "unknown" ? first.unitPrice : (first.unitPriceIncVat ?? first.unitPrice)) : null;
  const inStock = offer.extra.inStock;
  const extra = Object.fromEntries(KEPT_EXTRA.filter((key) => offer.extra[key] !== undefined).map((key) => [key, offer.extra[key]]));
  return {
    provider: offer.provider,
    name: offer.description,
    ...(price === null ? {} : { price }),
    ...(first && first.currency !== "TRY" ? { currency: first.currency } : {}),
    ...(offer.stock !== null ? { stock: offer.stock } : typeof inStock === "boolean" ? { inStock } : {}),
    url: offer.url,
    ...(Object.keys(extra).length > 0 ? { extra } : {}),
  };
};

/** What holds for every offer of one shop, said once. */
export interface CompactShop {
  /** What its prices include: "included", "excluded" (price above has VAT added at vatRate) or "unknown". */
  vat: ProviderMeta["priceBasis"]["vat"];
  vatRate: number | null;
  duties: ProviderMeta["priceBasis"]["duties"];
  shipsFrom: string | null;
  customs: ProviderMeta["shipping"]["customsModel"];
  terms?: ShopTerms;
  /** With inStockOnly: offers left out as sold out. */
  soldOutHidden?: number;
}

export interface CompactSearchResult {
  query: string;
  limit: number;
  inStockOnly: boolean;
  detail: "compact";
  offers: CompactOffer[];
  shops: Record<string, CompactShop>;
  /** Providers that answered with nothing. */
  noOffers: string[];
  /** Providers whose answer was left out because not one offer mentions the query; keepUnmatched shows them. */
  unmatched?: string[];
  errors: { provider: string; code: string; message: string }[];
  skipped: SearchResult["skipped"];
  warnings: SearchResult["warnings"];
}

export const compactSearch = (result: SearchResult): CompactSearchResult => {
  const offers: Offer[] = [];
  const shops: Record<string, CompactShop> = {};
  const noOffers: string[] = [];
  const unmatched: string[] = [];
  const errors: CompactSearchResult["errors"] = [];
  for (const entry of result.results) {
    if (!entry.ok) {
      errors.push({ provider: entry.provider, code: entry.error.code, message: entry.error.message });
      continue;
    }
    if (entry.offers.length === 0) {
      (entry.unmatchedHidden ? unmatched : noOffers).push(entry.provider);
      continue;
    }
    const [sample] = entry.offers;
    shops[entry.provider] = {
      vat: sample!.priceBasis.vat,
      vatRate: sample!.vat.rate,
      duties: sample!.priceBasis.duties,
      shipsFrom: sample!.shipping.warehouseCountry,
      customs: sample!.shipping.customsModel,
      ...(entry.terms ? { terms: entry.terms } : {}),
      ...(entry.soldOutHidden ? { soldOutHidden: entry.soldOutHidden } : {}),
    };
    offers.push(...entry.offers);
  }
  const exactMatch = exactSearchMatch(result.query);
  const ranked = rankByPriority(offers, (offer) => exactMatch(offer.description ?? "", offer.sku, offer.mpn));
  return {
    query: result.query,
    limit: result.limit,
    inStockOnly: result.inStockOnly,
    detail: "compact",
    offers: ranked.map(compactOffer),
    shops,
    noOffers,
    ...(unmatched.length > 0 ? { unmatched } : {}),
    errors,
    skipped: result.skipped,
    warnings: result.warnings,
  };
};

export interface CompactProvider {
  id: string;
  name: string;
  kind: ProviderInfo["kind"];
  platform?: string;
  country: string | null;
  vat: ProviderInfo["priceBasis"]["vat"];
  configured: boolean;
  /** Left out through PROVIDERS or DISABLED_PROVIDERS. */
  disabled?: true;
  /** Variables to set to enable it. */
  missingEnv?: string[];
}

export const compactProviders = (list: ProviderInfo[]): CompactProvider[] =>
  list.map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    ...(p.platform ? { platform: p.platform } : {}),
    country: p.storefronts[0]?.country ?? null,
    vat: p.priceBasis.vat,
    configured: p.configured,
    ...(p.disabled ? { disabled: true as const } : {}),
    ...(!p.configured && !p.disabled && p.env.some((v) => !v.set) ? { missingEnv: p.env.filter((v) => !v.set).map((v) => v.name) } : {}),
  }));
