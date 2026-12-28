import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { elementMatching, elementsMatching, htmlToText } from "@/core/product-page.js";
import { rankByQuery } from "@/core/rank.js";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "@/core/vat.js";
import { readProductPage } from "@/providers/details.js";
import { parseEnvelope, parseItems } from "@/providers/schema.js";
import type { Offer, ProviderMeta, ProviderModule, Vat } from "@/providers/types.js";
import { RawCubeCard, RawCubePage } from "./api.js";

const readPage = (id: string, html: string) => {
  const pager = elementMatching(html, "pagination") ?? "";
  const next = /<a\b[^>]*\brel="next"[^>]*>/.exec(pager)?.[0];
  return parseEnvelope(id, "search page", RawCubePage, {
    cards: elementsMatching(html, "card-product tk-kart"),
    empty: htmlToText(elementMatching(html, "alert-warning") ?? "") === "Ürün bulunamadı.",
    next: next ? decodeEntities(/\bhref="([^"]+)"/.exec(next)?.[1] ?? "") : null,
  });
};

const readCard = (html: string) => {
  const link = /<a\b[^>]*\bclass="be-baslik"[^>]*>/.exec(html)?.[0];
  const [category, sku] = htmlToText(elementMatching(html, "tk-kart-tur") ?? "").split(" · ");
  const price = /<b>([\s\S]*?)<\/b>/.exec(elementMatching(html, "tk-kart-fiyat") ?? "")?.[1];
  return {
    id: /\bdata-favori="([^"]+)"/.exec(html)?.[1],
    name: htmlToText(elementMatching(html, "be-baslik") ?? ""),
    path: decodeEntities(/\bhref="([^"]+)"/.exec(link ?? "")?.[1] ?? ""),
    category,
    sku,
    status: htmlToText(elementMatching(html, "tk-stok") ?? ""),
    price: price === undefined ? undefined : htmlToText(price) || null,
  };
};

const toOffer = (meta: ProviderMeta, card: RawCubeCard, fetchedAt: string): Offer => {
  const vat: Vat = meta.priceBasis.vat === "unknown" ? UNKNOWN_VAT : { rate: TR_STANDARD_VAT, source: "standard-rate" };
  const inStock = card.status === "Stokta";
  return {
    provider: meta.id,
    sku: card.sku,
    mpn: null,
    manufacturer: null,
    description: card.name,
    stock: inStock ? null : 0,
    moq: null,
    orderMultiple: null,
    packaging: null,
    priceBreaks: card.price ? [priceBreak(1, card.price, "TRY", meta.priceBasis, vat)] : [],
    vat,
    leadTimeDays: null,
    lifecycle: null,
    datasheetUrl: null,
    url: new URL(card.path, meta.homepage).href,
    shipping: meta.shipping,
    priceBasis: meta.priceBasis,
    extra: { productId: card.id, category: card.category, inStock },
    fetchedAt,
  };
};

export const createCubeEntegreProvider = (shop: ProviderMeta): ProviderModule => {
  const meta: ProviderMeta = { ...shop, platform: "Cube Entegre", capabilities: { ...shop.capabilities, details: "yes" } };
  const origin = new URL(meta.homepage);
  return {
    meta,
    hostIntervals: { [origin.host]: 1500 },
    create: ({ http, now = () => new Date() }) => ({
      meta,
      getProduct: readProductPage(http, meta, { description: [/^sekme-mod_\w+-0$/] }, now),
      async search(query, { limit }) {
        const url = new URL("/arama", origin);
        url.searchParams.set("k", query);
        const cards: ReturnType<typeof readCard>[] = [];
        const seen = new Set<string>();
        for (let page = 1; ; page++) {
          const { body } = await http.text(meta.id, url.href, { headers: { accept: "text/html", "accept-language": "tr" } });
          const result = readPage(meta.id, body);
          const before = seen.size;
          for (const html of result.cards) {
            const card = readCard(html);
            if (card.id && seen.has(card.id)) continue;
            if (card.id) seen.add(card.id);
            cards.push(card);
          }
          if (result.next === null || seen.size === before) break;
          const next = URL.canParse(result.next, origin.href) ? new URL(result.next, origin) : null;
          if (
            !next ||
            next.origin !== url.origin ||
            next.pathname !== url.pathname ||
            next.searchParams.get("k") !== query ||
            next.searchParams.get("sayfa") !== String(page + 1)
          ) {
            throw new ProviderSchemaError(meta.id, "search page", ["pagination: expected the next page of the same search"]);
          }
          url.searchParams.set("sayfa", String(page + 1));
        }
        const { items, warnings } = parseItems(meta.id, "search result card", RawCubeCard, cards);
        const ranked = rankByQuery(query, items, (card) => ({
          text: [card.name, card.sku].join(" "),
          available: card.status === "Stokta",
        }));
        const fetchedAt = now().toISOString();
        return { offers: ranked.slice(0, limit).map((card) => toOffer(meta, card, fetchedAt)), warnings };
      },
    }),
  };
};
