import { z } from "zod";
import { foldBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { elementMatching, elementsMatching, firstPdfLink, htmlToText } from "@/core/product-page.js";

export const BASE_URL = "https://www.entegreci.com";

export const RawTier = z.looseObject({ quantity: z.number().int().positive(), amount: z.number().positive() });

export const RawCard = z.looseObject({
  url: z.url(),
  name: z.string().min(1),
  sku: z.string().min(1).nullable(),
  brand: z.string().min(1).nullable(),
  stock: z.number().int().nonnegative(),
  stockNote: z.string().nullable(),
  tiers: z.array(RawTier),
  priceOnRequest: z.boolean(),
  datasheetUrl: z.url().nullable(),
});
export type RawCard = z.infer<typeof RawCard>;

const textIn = (html: string, selector: string): string => htmlToText(elementMatching(html, selector) ?? "");
const digits = (value: string): number => Number(value.replaceAll(".", ""));

const amountIn = (html: string): number | null => {
  const text = textIn(html, "woocommerce-Price-amount").replace(/\s+/g, "");
  const amount = /^(\d+(?:\.\d{3})*(?:,\d+)?)TL$/.exec(text)?.[1];
  return amount === undefined ? null : Number(amount.replaceAll(".", "").replace(",", "."));
};

const fromCard = (card: string): unknown => {
  const name = textIn(card, "woocommerce-loop-product__title");
  const link = /<a\b[^>]*\bclass="[^"]*\bwoocommerce-LoopProduct-link\b[^>]*>/i.exec(card)?.[0];
  const href = /\bhref="([^"]+)"/.exec(link ?? "")?.[1];
  const [brand, sku] = textIn(card, "eg-urun__kod").split(" · ");
  const stockLabel = textIn(card, "eg-urun__stok");
  const stockCount = /^([\d.]+)\s+stokta$/i.exec(stockLabel)?.[1];
  const backorder = /^Terminli\b/i.test(stockLabel);
  const soldOut = backorder || foldBrand(stockLabel) === "stokta yok";
  const stock = soldOut ? 0 : stockCount === undefined ? null : digits(stockCount);
  const price = elementMatching(card, "price") ?? "";
  const priceOnRequest = elementMatching(card, "eg-urun__fiyatsiz") !== null;
  const rows = elementsMatching(price, "eg-kademe-liste__satir");
  const tiers = rows.map((row) => {
    const quantity = /^([\d.]+)\s*\+/.exec(htmlToText(row))?.[1];
    return { quantity: quantity && digits(quantity), amount: amountIn(row) };
  });
  if (!priceOnRequest && rows.length === 0) {
    const sale = /<ins\b[^>]*>([\s\S]*?)<\/ins>/i.exec(price)?.[1] ?? price;
    tiers.push({ quantity: 1, amount: amountIn(sale) });
  }
  return {
    url: href && decodeEntities(href),
    name,
    sku: sku || null,
    brand: sku && brand ? brand : null,
    stock,
    stockNote: backorder ? stockLabel : null,
    tiers,
    priceOnRequest,
    datasheetUrl: firstPdfLink(elementMatching(card, "eg-urun__dokumanlar") ?? "", BASE_URL),
  };
};

const catalogLink = (tag: string, query: string): URL | null => {
  const href = /\bhref="([^"]+)"/.exec(tag)?.[1];
  const address = href && decodeEntities(href);
  if (!address || !URL.canParse(address, BASE_URL)) return null;
  const url = new URL(address, BASE_URL);
  const term = url.searchParams.get("ara");
  return url.origin === BASE_URL && url.pathname.startsWith("/urun-kategori/") && term && foldBrand(term) === foldBrand(query) ? url : null;
};

export const readCatalog = (id: string, html: string, query: string): { cards: unknown[]; links: string[] } => {
  const main = elementMatching(html, "eg-icerik");
  if (main !== null) {
    const cards = elementsMatching(elementMatching(main, "eg-urun-listesi") ?? "", "product type-product").map(fromCard);
    const anchors = [...main.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => tag);
    if (cards.length > 0) {
      const pager = anchors.find((tag) => /\bclass="[^"]*\bnext\s+page-numbers\b/.test(tag));
      const next = pager && catalogLink(pager, query);
      return { cards, links: next ? [next.href] : [] };
    }
    const categories = anchors.flatMap((tag) => {
      const url = catalogLink(tag, query);
      return url ? [url] : [];
    });
    const leaves = categories.filter(
      (url) => !categories.some((other) => other.pathname !== url.pathname && other.pathname.startsWith(url.pathname))
    );
    if (leaves.length > 0) return { cards, links: [...new Set(leaves.map((url) => url.href))] };
    if (textIn(main, "eg-talep__baslik").includes("katalogda bulunamadı")) return { cards, links: [] };
  }
  throw new ProviderSchemaError(id, "search page", ["expected product cards, search categories or a no-results message"]);
};

export const productTiers = (html: string): unknown[] => {
  const table = elementMatching(html, "eg-kademe__tablo") ?? "";
  return [...table.matchAll(/<tr\b[^>]*\bdata-adet="(\d+)"[^>]*>([\s\S]*?)<\/tr>/gi)].map(([, quantity, row]) => ({
    quantity: Number(quantity),
    amount: amountIn(row!),
  }));
};
