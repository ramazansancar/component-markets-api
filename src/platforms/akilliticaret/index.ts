import { isNoBrand } from "../../core/brand.js";
import { ProviderSchemaError } from "../../core/errors.js";
import { flightPayload, flightText, flightValue } from "../../core/next-flight.js";
import { rankByQuery } from "../../core/rank.js";
import { detailsFromPage, type ProductPageShape } from "../../providers/details.js";
import { parseItems } from "../../providers/schema.js";
import type { Offer, OtherCurrencyPrice, ProviderContext, ProviderMeta, ProviderModule } from "../../providers/types.js";
import { RawAkilliProduct } from "./api.js";

export interface AkilliShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://enerjimar.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
}

/** The product page's schema.org data gives code, barcode and brand; the description comes from the page's data. */
const PRODUCT_PAGE: ProductPageShape = { description: [] };

const currencyCode = (name: string): string => (name.toUpperCase() === "TL" ? "TRY" : name.toUpperCase());
const round = (value: number): number => Math.round(value * 100) / 100;

export const toAkilliOffer = (shop: AkilliShop, raw: RawAkilliProduct, fetchedAt: string): Offer => {
  const brand = raw.brand?.mname?.trim() || null;
  const vatRate = raw.salePrice > 0 ? Math.round((raw.salePriceWithTax / raw.salePrice - 1) * 100) : null;
  const others: OtherCurrencyPrice[] = (raw.otherCurrencies ?? []).map((other) => ({
    amount: other.unitPrice,
    currency: other.name,
    vat: "excluded",
    listAmount: other.oldPrice && other.oldPrice > other.unitPrice ? other.oldPrice : null,
  }));
  const step = raw.incrementRange && raw.incrementRange > 1 ? raw.incrementRange : null;
  return {
    provider: shop.meta.id,
    sku: raw.stockCode?.trim() || null,
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) ? brand : null,
    description: raw.name.replace(/\s+/g, " ").trim(),
    stock: raw.stock == null ? null : Math.max(0, Math.floor(raw.stock)),
    moq: raw.minQuantity && raw.minQuantity > 1 ? raw.minQuantity : null,
    orderMultiple: step,
    packaging: null,
    ...(others.length ? { otherCurrencyPrices: others } : {}),
    // Both views come from the shop itself.
    priceBreaks:
      raw.salePrice > 0
        ? [
            {
              quantity: 1,
              unitPrice: round(raw.salePriceWithTax),
              unitPriceExVat: round(raw.salePrice),
              unitPriceIncVat: round(raw.salePriceWithTax),
              currency: currencyCode(raw.currency),
            },
          ]
        : [],
    vat: vatRate === null ? { rate: null, source: null } : { rate: vatRate, source: "provider" },
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(raw.url.replace(/^\/+/, "/"), shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    priceBasis: shop.meta.priceBasis,
    extra: {
      productId: raw.id,
      ...(raw.oldPriceWithTax && raw.oldPriceWithTax > raw.salePriceWithTax ? { listPrice: round(raw.oldPriceWithTax) } : {}),
    },
    fetchedAt,
  };
};

/**
 * A provider for one akıllıticaret storefront:
 *
 *   export const enerjimarProvider = createAkilliProvider({ meta, baseUrl: "https://enerjimar.com" });
 */
export const createAkilliProvider = (shop: AkilliShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "akıllıticaret", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      async getProduct(url) {
        const { body } = await http.text(shop.meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
        // The full description is in the page's data, as HTML, sometimes in a row of its own; the
        // schema.org text is only the name. "productDescriptions" is the page's product; the
        // related products further down each have a "productDescription".
        const payload = flightPayload(body);
        const described = flightValue(payload, "productDescriptions") as { description?: unknown } | null;
        const html = typeof described?.description === "string" ? (flightText(payload, described.description) ?? "") : undefined;
        return { product: detailsFromPage(shop.meta, url, body, PRODUCT_PAGE, now().toISOString(), html), warnings: [] };
      },
      async search(query, { limit }) {
        const { body } = await http.text(shop.meta.id, `${shop.baseUrl}/search?${new URLSearchParams({ keyword: query })}`, {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        const payload = flightPayload(body);
        const products = flightValue(payload, "products");
        if (!Array.isArray(products)) {
          throw new ProviderSchemaError(shop.meta.id, "search page", [
            "products: no product list in the page's data; the storefront has probably changed",
          ]);
        }
        const { items, warnings } = parseItems(shop.meta.id, "product", RawAkilliProduct, products);
        const ranked = rankByQuery(query, items, (product) => ({
          text: `${product.name} ${product.stockCode ?? ""}`,
          available: (product.stock ?? 1) > 0,
        }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((product) => toAkilliOffer(shop, product, fetchedAt)), warnings };
      },
    }),
  };
};
