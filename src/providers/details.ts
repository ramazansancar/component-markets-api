import { foldBrand, isNoBrand } from "../core/brand.js";
import { ProviderSchemaError } from "../core/errors.js";
import type { HttpClient } from "../core/http.js";
import {
  type ElementMatch,
  elementMatching,
  elementsMatching,
  firstPdfLink,
  htmlToText,
  specsFromText,
  type Spec,
  structuredProduct,
} from "../core/product-page.js";
import type { ProductAnswer, ProductDetails, ProviderMeta } from "./types.js";

/** Long enough for a datasheet's worth of text, short enough for one tool result. */
const MAX_DESCRIPTION = 8000;

export interface ProductPageShape {
  /** Classes of the element holding the description, best first. */
  description: readonly ElementMatch[];
  /** Classes of further elements holding technical data, read for specs only. */
  specs?: readonly ElementMatch[];
  /** The class is repeated on the page, and the description is its longest element. */
  longestDescription?: boolean;
}

const SKU_NAMES = new Set(["stok kodu", "urun kodu", "sku"]);
const BRAND_NAMES = new Set(["marka", "urun markasi"]);
const MODEL_NAMES = new Set(["model", "model no"]);
/** Shop facts that say nothing about the product itself. */
const NOT_SPECS = new Set(["stok durumu", "stok", "urun adi", "urun kategorisi"]);

/** Takes out the lines that fill other fields, and the ones about the shop rather than the product. */
export const separateSpecs = (lines: readonly Spec[]) => {
  const lineValue = (names: Set<string>) => lines.find((line) => names.has(foldBrand(line.name)))?.value ?? null;
  const known = [SKU_NAMES, BRAND_NAMES, MODEL_NAMES, NOT_SPECS];
  return {
    sku: lineValue(SKU_NAMES),
    brand: lineValue(BRAND_NAMES),
    model: lineValue(MODEL_NAMES),
    specs: lines.filter((line) => !known.some((names) => names.has(foldBrand(line.name)))),
  };
};

/**
 * The first element that says something, else the first that exists: an empty
 * one still shows the page is the one the adapter knows, and null that it is not.
 */
const firstBlock = (html: string, shape: ProductPageShape): { html: string; text: string } | null => {
  let empty: { html: string; text: string } | null = null;
  for (const match of shape.description) {
    const elements = elementsMatching(html, match);
    const [inner] = shape.longestDescription ? elements.sort((a, b) => htmlToText(b).length - htmlToText(a).length) : elements;
    if (inner === undefined) continue;
    const text = htmlToText(inner);
    if (text) return { html: inner, text };
    empty ??= { html: inner, text: "" };
  }
  return empty;
};

/** Addresses of the images in a description, for a shop that writes its text as a picture. */
const imagesIn = (html: string, baseUrl: string): string[] =>
  [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].flatMap((match) => {
    try {
      return [new URL(match[1]!, baseUrl).toString()];
    } catch {
      return [];
    }
  });

/**
 * What a shop's product page says about a product, from the platform's element
 * and the page's schema.org data. A page with neither is no longer the page
 * the adapter was written for; a product with no description is normal, and so
 * is an empty element. `descriptionHtml` is for a page that carries its
 * description in its data rather than in an element; the adapter reads it.
 */
export const detailsFromPage = (
  meta: ProviderMeta,
  url: string,
  html: string,
  shape: ProductPageShape,
  fetchedAt: string,
  descriptionHtml?: string
): ProductDetails => {
  const structured = structuredProduct(html);
  const block = descriptionHtml === undefined ? firstBlock(html, shape) : { html: descriptionHtml, text: htmlToText(descriptionHtml) };
  if (!structured && !block) {
    throw new ProviderSchemaError(meta.id, "product page", [
      "description: no schema.org Product and none of the expected elements on the page; the shop's theme has probably changed",
    ]);
  }
  const description = block?.text || structured?.description || null;
  // Digits only is a barcode (Samm) or the shop's own number (Merter), not a part number.
  const statedMpn = structured?.mpn ?? null;
  const mpn = statedMpn && !/^\d+$/.test(statedMpn) ? statedMpn : null;
  const barcodes = [structured?.gtin, statedMpn && /^\d{12,14}$/.test(statedMpn) ? statedMpn : null].filter((code) => code != null);
  // A description that is only the product's name, or nothing, says the rest in its pictures.
  const saysNothing = (text: string) =>
    !text || text.replace(/\s+/g, " ").toLowerCase() === (structured?.name ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  const descriptionImages = block && saysNothing(block.text) ? imagesIn(block.html, url) : [];
  const specBlocks = (shape.specs ?? []).map((match) => elementMatching(html, match)).filter((inner) => inner !== null);
  const specText = [...specBlocks.map(htmlToText), description ?? ""].join("\n");
  const fromText = specsFromText(specText);
  const stated = structured?.properties ?? [];
  const lifted = separateSpecs([...stated, ...fromText.filter((line) => !stated.some((property) => property.name === line.name))]);
  const brand = structured?.brand ?? lifted.brand;
  const model = structured?.model ?? lifted.model;
  // Only these elements: elsewhere on a page a PDF is a catalogue or a brochure, not this part's datasheet.
  const pdfSource = [block?.html ?? "", ...specBlocks].join("\n");
  return {
    provider: meta.id,
    url,
    name: structured?.name ?? null,
    description: description && description.length > MAX_DESCRIPTION ? `${description.slice(0, MAX_DESCRIPTION)}…` : description,
    specs: lifted.specs,
    sku: structured?.sku ?? lifted.sku,
    mpn,
    // A shop's own name in the brand field says who sells it, not who makes it.
    manufacturer: brand && !isNoBrand(brand) && foldBrand(brand) !== foldBrand(meta.name) ? brand : null,
    datasheetUrl: firstPdfLink(pdfSource, url),
    priceBreaks: [],
    extra: {
      ...(barcodes.length ? { barcodes: [...new Set(barcodes)] } : {}),
      ...(model ? { model } : {}),
      ...(descriptionImages.length ? { descriptionImages } : {}),
    },
    fetchedAt,
  };
};

/** A `getProduct` for a shop whose details are on its product page. */
export const readProductPage =
  (http: HttpClient, meta: ProviderMeta, shape: ProductPageShape, now: () => Date) =>
  async (url: string): Promise<ProductAnswer> => {
    const { body } = await http.text(meta.id, url, { headers: { accept: "text/html", "accept-language": "tr" } });
    return { product: detailsFromPage(meta, url, body, shape, now().toISOString()), warnings: [] };
  };
