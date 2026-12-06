import { z } from "zod";
import { foldBrand } from "@/core/brand.js";
import { ProviderSchemaError } from "@/core/errors.js";
import { decodeEntities } from "@/core/html.js";
import { elementMatching, elementsMatching, htmlToText } from "@/core/product-page.js";

export const BASE_URL = "https://www.komponentstore.com";
const money = z.number().positive().nullable();

export const RawCard = z.looseObject({
  name: z.string().min(1),
  path: z.string().startsWith("/urun/"),
  category: z.string().nullable(),
  amount: money,
  inStock: z.boolean().nullable(),
});
export type RawCard = z.infer<typeof RawCard>;

export const RawProduct = z.looseObject({
  name: z.string().min(1),
  description: z.string(),
  facts: z.array(z.looseObject({ name: z.string().min(1), value: z.string().min(1) })),
  amount: money,
  net: money,
  inStock: z.boolean(),
});

const textIn = (html: string, selector: string): string => htmlToText(elementMatching(html, selector) ?? "");

const amountOf = (text: string): number | null | undefined => {
  if (text === "Fiyat bilgisi yok") return null;
  const digits = /^(\d+(?:\.\d{3})*(?:,\d+)?)\s+TL$/.exec(text)?.[1];
  return digits === undefined ? undefined : Number(digits.replaceAll(".", "").replace(",", "."));
};

export const readCatalog = (id: string, html: string, query: string): { cards: unknown[]; next: string | null } => {
  const cards = elementsMatching(html, "product-card").map((card) => {
    const link = /<h3>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(card);
    const amount = /<strong>([\s\S]*?)<\/strong>/.exec(elementMatching(card, "item-action") ?? "")?.[1] ?? "";
    const control = /<(button|a)\b[^>]*\bclass="item-add"/i.exec(card)?.[1];
    return {
      name: htmlToText(link?.[2] ?? ""),
      path: link && decodeEntities(link[1]!),
      category: textIn(card, "item-category") || null,
      amount: amountOf(htmlToText(amount)),
      inStock: control === undefined ? null : control.toLowerCase() === "button",
    };
  });
  if (cards.length === 0 && !textIn(html, "empty").includes("Ürün bulunamadı")) {
    throw new ProviderSchemaError(id, "search page", ["expected product cards or an empty search result"]);
  }
  const href = /<a\b[^>]*\bhref="([^"]+)"[^>]*>\s*Sonraki\s*<\/a>/.exec(elementMatching(html, "pages") ?? "")?.[1];
  if (!href) return { cards, next: null };
  const next = new URL(decodeEntities(href), `${BASE_URL}/arama`);
  if (next.origin !== BASE_URL || next.pathname !== "/arama" || foldBrand(next.searchParams.get("q") ?? "") !== foldBrand(query)) {
    throw new ProviderSchemaError(id, "search page", ["the next page does not link to this storefront search"]);
  }
  return { cards, next: next.href };
};

export const readProduct = (html: string): unknown => {
  const name = htmlToText(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "");
  const facts = [...(elementMatching(html, "product-specifications") ?? "").matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map(
    ([, name, value]) => ({ name: htmlToText(name!), value: htmlToText(value!) })
  );
  const net = elementsMatching(html, "product-net-price")
    .map(htmlToText)
    .find((text) => text.endsWith("+ KDV"));
  const stock = textIn(html, "product-stock");
  return {
    name,
    description: textIn(html, "product-description-copy"),
    facts,
    amount: amountOf(textIn(html, "product-price")),
    net: net === undefined ? null : amountOf(net.replace(/\s*\+ KDV$/, "")),
    inStock: stock === "Stokta" ? true : stock === "Stokta yok" ? false : null,
  };
};
