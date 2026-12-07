import { isNoBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT } from "@/core/vat.js";
import { detailsFromPage, type ProductPageShape } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderContext, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { CARDS_PER_PAGE, RawCard, RawModel, RawProduct, RawSearchList } from "./api.js";

export const meta: ProviderMeta = {
  id: "turkiyesolarmarket",
  name: "Türkiye Solar Market",
  homepage: "https://www.turkiyesolarmarket.com.tr",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search list + search pages", stock: "In stock only" },
  platform: "estorepark",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.turkiyesolarmarket.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Every card says "+ KDV"; the product page's price with VAT is that figure at the rate it states.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes", details: "yes" },
  docs: "docs/providers/turkiyesolarmarket.md",
  contract: { query: "fronius" },
};

const BASE_URL = "https://www.turkiyesolarmarket.com.tr";
const VAT: Vat = { rate: TR_STANDARD_VAT, source: "standard-rate" };
const MAX_RESULTS = 500;
/** Card pages read for one search. A price further back is left to get_product. */
const MAX_CARD_PAGES = 3;
const CARD_START = '<div class="box-product">';

/** The product page takes everything from `modelData`; a page without schema.org data has nothing else. */
const PRODUCT_PAGE: ProductPageShape = { description: [] };

const searchUrl = (query: string, extra: Record<string, string> = {}): string =>
  `${BASE_URL}/arama/ara?${new URLSearchParams({ ...extra, key: query })}`;

const pathOf = (product: RawProduct): string => `/urunler/${product.SefUrl}`;

/**
 * The shop's own rule: its schema.org data repeats the stock code when it has no
 * spaces, and otherwise (the product's name again, or nothing) gives a number of
 * its own, "TSM-1408".
 */
const codeOf = (stockCode: string | null): string | null => {
  const code = stockCode?.trim();
  return code && !/\s/.test(code) ? code : null;
};

/** Digits alone are the shop's numbering ("005"), not a part number. */
const partNumberOf = (code: string | null): string | null => (code && !/^\d+$/.test(code) ? code : null);

export const extractCards = (html: string): unknown[] => {
  const [, ...cards] = html.split(CARD_START);
  if (cards.length === 0) {
    throw new ProviderSchemaError(meta.id, "search page", ["box-product: no product cards where the search list has products"]);
  }
  return cards.map((card) => {
    const path = /<a class="title" href="([^"]+)"/.exec(card)?.[1];
    return {
      path: path === undefined ? null : decodeEntities(path),
      price: /<span class="new">\s*([\d.,]+)/.exec(card)?.[1] ?? null,
      vatLabel: /<span class="kdv">([^<]*)</.exec(card)?.[1]?.trim() ?? null,
      outOfStock: card.includes('class="out-of-stock"'),
    };
  });
};

export const toTurkiyeSolarMarketOffer = (product: RawProduct, card: RawCard | undefined, fetchedAt: string): Offer => {
  const inStock = product.Stok > 0;
  const price = card?.price ?? null;
  const code = codeOf(product.StokKodu);
  return {
    provider: meta.id,
    sku: code,
    mpn: partNumberOf(code),
    manufacturer: product.Marka && !isNoBrand(product.Marka) ? product.Marka : null,
    description: product.UrunAdi,
    // Customers are told only "Stokta var" or "Stokta yok": whether the figure behind it is a real count is not known.
    stock: inStock ? null : 0,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: price !== null && price > 0 ? [priceBreak(1, price, "TRY", meta.priceBasis, VAT)] : [],
    vat: VAT,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(pathOf(product), BASE_URL).toString(),
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: {
      inStock,
      ...(inStock ? { statedStock: product.Stok } : {}),
      ...(product.OlcuBirimi && product.OlcuBirimi !== "Adet" ? { salesUnit: product.OlcuBirimi } : {}),
    },
    fetchedAt,
  };
};

/** The object the product page hands to Vue, ending at the line's semicolon. */
const modelJson = (html: string): unknown => {
  const text = /this\.modelData = (\{.*\});\s*$/m.exec(html)?.[1];
  if (text === undefined) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Türkiye Solar Market: its JSON search list, prices from the search pages, details from the product page. */
export const turkiyesolarmarketProvider: ProviderModule = {
  meta,
  hostIntervals: { "www.turkiyesolarmarket.com.tr": 1500 },
  create: ({ http, now = () => new Date() }: ProviderContext) => ({
    meta,
    async getProduct(url) {
      const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
      const model = parseEnvelope(meta.id, "product page", RawModel, modelJson(body));
      // An address can lead to another product (seen: 1475's goes to 1479), so the answer names the page it came from.
      const pageUrl = new URL(`/urunler/${model.SefUrl}`, BASE_URL).toString();
      const product = detailsFromPage(meta, pageUrl, body, PRODUCT_PAGE, now().toISOString(), model.UrunDetay ?? "");
      const vat: Vat = { rate: model.KDVOrani, source: "provider" };
      const statedSpecs = (model.Ozellikler ?? []).filter((spec) => spec.Ozellik.trim() && spec.Deger.trim());
      const inTurkishLira = model.DovizCinsi === null || model.DovizCinsi === "TL";
      const status = model.UrunStokDurumu?.[0]?.StokDurumu;
      const code = codeOf(model.StokKodu);
      const inStock = model.Stok > 0;
      return {
        product: {
          ...product,
          name: model.UrunAdi,
          sku: code,
          mpn: partNumberOf(code),
          manufacturer: product.manufacturer ?? (model.Marka && !isNoBrand(model.Marka) ? model.Marka : null),
          specs: [...statedSpecs.map((spec) => ({ name: spec.Ozellik.trim(), value: spec.Deger.trim() })), ...product.specs],
          priceBreaks:
            model.KDVDahilFiyati > 0 ? [priceBreak(1, model.KDVDahilFiyati, "TRY", { ...meta.priceBasis, vat: "included" }, vat)] : [],
          ...(inTurkishLira || model.BizdekiFiyati === 0
            ? {}
            : {
                otherCurrencyPrices: [
                  {
                    amount: model.BizdekiFiyati,
                    currency: model.DovizCinsi!,
                    vat: "excluded" as const,
                    listAmount: model.PiyasaFiyati > model.BizdekiFiyati ? model.PiyasaFiyati : null,
                  },
                ],
              }),
          extra: {
            ...product.extra,
            inStock,
            ...(inStock ? { statedStock: model.Stok } : {}),
            ...(status ? { stockText: status } : {}),
            ...(!inStock && model.KDVDahilFiyati > 0 ? { priceNotShown: true } : {}),
          },
        },
        warnings: [],
      };
    },
    async search(query, { limit }) {
      const list = await http.json(meta.id, searchUrl(query, { count: String(MAX_RESULTS) }), {
        headers: { accept: "application/json", "x-requested-with": "XMLHttpRequest" },
      });
      const found = parseItems(meta.id, "search result", RawProduct, parseEnvelope(meta.id, "search list", RawSearchList, list));
      const ranked = rankByQuery(query, found.items, (product) => ({
        text: `${product.UrunAdi} ${product.Marka ?? ""} ${product.StokKodu ?? ""}`,
        available: product.Stok > 0 && product.SiralamaFiyat > 0,
      })).slice(0, limit);

      // The pages hold the same products as the list, but not in the same order: walk them until the prices are in.
      const wanted = new Set(ranked.filter((product) => product.Stok > 0 && product.SiralamaFiyat > 0).map(pathOf));
      const pageCount = Math.min(Math.ceil(found.items.length / CARDS_PER_PAGE), MAX_CARD_PAGES);
      const cards = new Map<string, RawCard>();
      const warnings = [...found.warnings];
      for (let page = 1; page <= pageCount && wanted.size > 0; page++) {
        const { body } = await http.text(meta.id, searchUrl(query, page === 1 ? {} : { page: String(page) }), {
          headers: { accept: "text/html", "accept-language": "tr" },
        });
        // Fewer pages than the list suggests is normal: only a first page without cards is news.
        if (page > 1 && !body.includes(CARD_START)) break;
        const parsed = parseItems(meta.id, "search result card", RawCard, extractCards(body));
        warnings.push(...parsed.warnings);
        for (const card of parsed.items) {
          cards.set(card.path, card);
          wanted.delete(card.path);
        }
      }
      const fetchedAt = now().toISOString();
      return {
        offers: ranked.map((product) => toTurkiyeSolarMarketOffer(product, cards.get(pathOf(product)), fetchedAt)),
        warnings,
      };
    },
  }),
};
