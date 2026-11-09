import { rankByQuery } from "../../core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../../core/vat.js";
import { type ProductPageShape, readProductPage } from "../../providers/details.js";
import { parseEnvelope, parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "../../providers/types.js";
import { INSTANT_SEARCH_PATH, RawInstantSearch, RawNopProduct } from "./api.js";

export interface NopShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://solaravm.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** nopCommerce's product page: the full description, and SKU and stock in the details beside it. */
const PRODUCT_PAGE: ProductPageShape = { description: ["full-description", "short-description"], specs: ["additional-details"] };

export const toNopOffer = (shop: NopShop, raw: RawNopProduct, fetchedAt: string): Offer => {
  const vat = shop.meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : ({ rate: TR_STANDARD_VAT, source: "standard-rate" } as const);
  const price = raw.ProductPrice.Price;
  const before = raw.ProductPrice.OldPrice;
  return {
    provider: shop.meta.id,
    sku: raw.Sku?.trim() || null,
    mpn: null,
    manufacturer: null,
    description: raw.Name.replace(/\s+/g, " ").trim(),
    // The search says nothing about stock; get_product reads the page's stock line.
    stock: null,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: price > 0 ? [priceBreak(1, price, "TRY", shop.meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(raw.CustomProperties.Url, shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      productId: raw.Id,
      ...(before && before > price ? { listPrice: before } : {}),
      // A disabled buy button: not for sale on the site as it stands (out of stock, or price on request).
      ...(raw.ProductPrice.DisableBuyButton ? { buyable: false } : {}),
    },
    fetchedAt,
  };
};

/**
 * A provider for one nopCommerce storefront with instant search:
 *
 *   export const solaravmProvider = createNopProvider({ meta, baseUrl: "https://solaravm.com" });
 */
export const createNopProvider = (shop: NopShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "nopCommerce", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const data = await http.json(shop.meta.id, `${shop.baseUrl}${INSTANT_SEARCH_PATH}?${new URLSearchParams({ q: query })}`, {
          headers: { "x-requested-with": "XMLHttpRequest", "accept-language": "tr" },
        });
        const list = parseEnvelope(shop.meta.id, "instant search answer", RawInstantSearch, data);
        const { items, warnings } = parseItems(shop.meta.id, "product", RawNopProduct, list.Products ?? []);
        const ranked = rankByQuery(query, items, (product) => ({
          text: `${product.Name} ${product.Sku ?? ""}`,
          available: !product.ProductPrice.DisableBuyButton,
        }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((product) => toNopOffer(shop, product, fetchedAt)), warnings };
      },
    }),
  };
};
