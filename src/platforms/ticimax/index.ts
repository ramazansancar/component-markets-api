import { isNoBrand } from "../../core/brand.js";
import { ProviderApiError } from "../../core/errors.js";
import { rankByQuery } from "../../core/rank.js";
import { UNKNOWN_VAT } from "../../core/vat.js";
import { type ProductPageShape, readProductPage } from "../../providers/details.js";
import { parseEnvelope, parseItems } from "../../providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule } from "../../providers/types.js";
import { RawTicimaxList, RawTicimaxProduct, searchFilter, searchPaging } from "./api.js";

export interface TicimaxShop {
  meta: ProviderMeta;
  /** Origin of the storefront, e.g. https://www.tlsrobotik.com */
  baseUrl: string;
  /** Spacing between requests to the shop, in ms. Default 1500. */
  intervalMs?: number;
  /** Brand names the shop puts on what it resells, which name no manufacturer ("TLS Robotik"). */
  ownBrands?: readonly string[];
}

/**
 * Products asked for per search, ranked here before the limit applies: the
 * platform's search also matches descriptions and lists by category.
 */
const CANDIDATES = 40;

const clean = (value: string | null | undefined): string | null => {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text : null;
};

/** To the kuruş the page shows. The small nudge keeps 195.615 from rounding down through floating point. */
const toShownPrice = (value: number): number => Math.round((value + 1e-9) * 100) / 100;

const wholePositive = (value: number): number | null => (Number.isInteger(value) && value > 0 ? value : null);

const isPriced = (raw: RawTicimaxProduct): boolean => raw.showPrice && raw.productCartPrice > 0;

export const toTicimaxOffer = (shop: TicimaxShop, raw: RawTicimaxProduct, fetchedAt: string): Offer => {
  const exVat = toShownPrice(raw.productCartPrice);
  const incVat = toShownPrice(raw.productCartPrice + raw.productCartPriceKDV);
  const brand = clean(raw.brand);
  const unit = clean(raw.salesUnit);
  const barcode = clean(raw.barcode);
  const priced = isPriced(raw);
  const inProductCurrency = { amount: raw.productPriceOriginal, currency: raw.currencyISOCode, vat: "excluded" };
  return {
    provider: shop.meta.id,
    sku: clean(raw.stockCode),
    mpn: null,
    manufacturer: brand && !isNoBrand(brand) && !shop.ownBrands?.includes(brand) ? brand : null,
    description: clean(raw.name),
    stock: Math.max(0, Math.floor(raw.totalStockAmount)),
    moq: wholePositive(raw.productQuantityBoxMinValue),
    orderMultiple: wholePositive(raw.productQuantityBoxStepValue),
    packaging: null,
    // The shop prices the product in this currency and converts it to TL at its own rate.
    ...(priced && raw.currencyISOCode !== "TRY"
      ? {
          otherCurrencyPrices: [
            {
              amount: raw.productPriceOriginal,
              currency: raw.currencyISOCode,
              vat: "excluded" as const,
              listAmount: raw.productSellPrice > raw.productPriceOriginal ? raw.productSellPrice : null,
            },
          ],
        }
      : {}),
    // Both views come from the shop itself: no rate arithmetic.
    priceBreaks: priced
      ? [{ quantity: 1, unitPrice: raw.kdvIncluded ? incVat : exVat, unitPriceExVat: exVat, unitPriceIncVat: incVat, currency: "TRY" }]
      : [],
    vat: priced ? { rate: raw.kdvRate, source: "provider" } : UNKNOWN_VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(raw.url, shop.baseUrl).toString(),
    shipping: shop.meta.shipping,
    // Set per product: a shop that shows prices with VAT can have a product that does not.
    priceBasis: { vat: raw.kdvIncluded ? "included" : "excluded", duties: shop.meta.priceBasis.duties },
    extra: {
      productId: raw.productId,
      ...(priced && raw.productSellPrice > raw.productPriceOriginal
        ? { listPrice: { ...inProductCurrency, amount: raw.productSellPrice }, discountPercent: raw.discountRate }
        : {}),
      // No price is how these shops say "ask for a quote" ("Fiyat Teklifi İste"); the stock is still real.
      ...(priced ? {} : { priceOnRequest: true }),
      ...(barcode ? { barcodes: [barcode] } : {}),
      ...(raw.freeShipping ? { freeShipping: true } : {}),
      ...(raw.fastShipping ? { fastShipping: true } : {}),
      // The price is the default variant's, the stock the total of all of them.
      ...(raw.hasVariants ? { variantCount: raw.variantCount } : {}),
      ...(unit && /\p{L}/u.test(unit) ? { salesUnit: unit } : {}),
      // "From this cart total on, this product at this price."
      ...(raw.productCampaignActive
        ? {
            cartCampaign: {
              price: raw.productCampaignPriceStr ?? null,
              minCartAmount: raw.productCampaignMinCartAmountStr ?? null,
              maxQuantity: raw.productCampaignMaxQuantity,
            },
          }
        : {}),
    },
    fetchedAt,
  };
};

/** Where a product page keeps its description. */
const PRODUCT_PAGE: ProductPageShape = { description: ["urunDetayPanel"] };

/**
 * A provider for one Ticimax storefront. The shop's provider folder only
 * passes its meta and address:
 *
 *   export const tlsrobotikProvider = createTicimaxProvider({ meta, baseUrl: "https://www.tlsrobotik.com" });
 */
export const createTicimaxProvider = (shop: TicimaxShop): ProviderModule => {
  const meta: ProviderMeta = { ...shop.meta, platform: "Ticimax", capabilities: { ...shop.meta.capabilities, details: "yes" } };
  return {
    meta,
    hostIntervals: { [new URL(shop.baseUrl).host]: shop.intervalMs ?? 1500 },
    create: ({ http, now = () => new Date() }: ProviderContext) => ({
      meta,
      getProduct: readProductPage(http, shop.meta, PRODUCT_PAGE, now),
      async search(query, { limit }) {
        const params = new URLSearchParams({
          FilterJson: JSON.stringify(searchFilter(query)),
          PagingJson: JSON.stringify(searchPaging(Math.max(limit, CANDIDATES))),
        });
        const answer = await http.json(shop.meta.id, `${shop.baseUrl}/api/product/GetProductList?${params}`, {
          headers: { "accept-language": "tr" },
        });
        const list = parseEnvelope(shop.meta.id, "product list", RawTicimaxList, answer);
        if (list.isError) {
          throw new ProviderApiError(shop.meta.id, `The shop answered with an error: ${list.errorMessage ?? "no message"}`, 200);
        }
        const { items, warnings } = parseItems(shop.meta.id, "product", RawTicimaxProduct, list.products ?? []);
        const ranked = rankByQuery(query, items, (product) => ({
          text: `${product.name} ${product.stockCode ?? ""}`,
          available: product.inStock && isPriced(product),
        }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((product) => toTicimaxOffer(shop, product, fetchedAt)), warnings };
      },
    }),
  };
};
