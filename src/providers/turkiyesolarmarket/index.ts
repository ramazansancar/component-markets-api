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
  platform: "estorepark",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.turkiyesolarmarket.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // Every card says "+ KDV".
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
/** The shop fills round thousands in for products it does not count: they say "STOK SORUNUZ". */
const uncounted = (stock: number): boolean => stock >= 1000 && stock % 1000 === 0;

const PRODUCT_PAGE: ProductPageShape = { description: [] };
const CARD_START = '<div class="box-product">';
/** What the shop's own pages say for a product with no code of its own, "TSM-1464": not a part number. */
const OWN_CODE = /^TSM-\d+$/;

const searchUrl = (query: string, extra: Record<string, string> = {}): string =>
  `${BASE_URL}/arama/ara?${new URLSearchParams({ ...extra, key: query })}`;

const pathOf = (product: RawProduct): string => `/urunler/${product.SefUrl}`;

/** A code has no spaces; with them the field holds the product's name again. */
const codeOf = (product: RawProduct): string | null => {
  const code = product.StokKodu?.trim();
  return code && !/\s/.test(code) ? code : null;
};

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
  const counted = !uncounted(product.Stok);
  const price = card?.price ?? null;
  const code = codeOf(product);
  return {
    provider: meta.id,
    sku: code,
    mpn: code,
    manufacturer: product.Marka && !isNoBrand(product.Marka) ? product.Marka : null,
    description: product.UrunAdi,
    stock: counted ? Math.max(product.Stok, 0) : null,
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
      ...(counted ? {} : { inStock: true }),
      ...(price === 0 || (card === undefined && product.SiralamaFiyat === 0) ? { priceOnRequest: true } : {}),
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
      const product = detailsFromPage(meta, url, body, PRODUCT_PAGE, now().toISOString(), model.UrunDetay ?? "");
      const vat: Vat = { rate: model.KDVOrani, source: "provider" };
      const statedSpecs = (model.Ozellikler ?? []).filter((spec) => spec.Ozellik.trim() && spec.Deger.trim());
      const inTurkishLira = model.DovizCinsi === null || model.DovizCinsi === "TL";
      const status = model.UrunStokDurumu?.[0]?.StokDurumu;
      return {
        product: {
          ...product,
          sku: product.sku && OWN_CODE.test(product.sku) ? null : product.sku,
          mpn: product.mpn && OWN_CODE.test(product.mpn) ? null : product.mpn,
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
            ...(uncounted(model.Stok) ? { inStock: true } : { stock: Math.max(model.Stok, 0) }),
            ...(status ? { stockText: status } : {}),
            ...(model.KDVDahilFiyati === 0 ? { priceOnRequest: true } : {}),
            ...(model.Stok <= 0 && model.KDVDahilFiyati > 0 ? { priceNotShown: true } : {}),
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
