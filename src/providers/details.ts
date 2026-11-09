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

/** First element that exists and says something, as text, without what follows the description on every page. */
const firstBlock = (html: string, shape: ProductPageShape): { html: string; text: string } | null => {
  for (const match of shape.description) {
    const elements = elementsMatching(html, match);
    const [inner] = shape.longestDescription ? elements.sort((a, b) => htmlToText(b).length - htmlToText(a).length) : elements;
    if (inner === undefined) continue;
    const text = htmlToText(inner);
    if (text) return { html: inner, text };
  }
  return null;
};

/**
 * What a shop's product page says about a product, from the platform's element
 * and the page's schema.org data. A page with neither is no longer the page
 * the adapter was written for; a product with no description is normal.
 */
export const detailsFromPage = (
  meta: ProviderMeta,
  url: string,
  html: string,
  shape: ProductPageShape,
  fetchedAt: string
): ProductDetails => {
  const structured = structuredProduct(html);
  const block = firstBlock(html, shape);
  if (!structured && !block) {
    throw new ProviderSchemaError(meta.id, "product page", [
      "description: no schema.org Product and none of the expected elements on the page; the shop's theme has probably changed",
    ]);
  }
  const description = block?.text ?? structured?.description ?? null;
  const specBlocks = (shape.specs ?? []).map((match) => elementMatching(html, match)).filter((inner) => inner !== null);
  const specText = [...specBlocks.map(htmlToText), description ?? ""].join("\n");
  const lifted = separateSpecs(specsFromText(specText));
  const brand = structured?.brand ?? lifted.brand;
  const model = structured?.model ?? lifted.model;
  const pdfSource = [block?.html ?? "", ...specBlocks].join("\n") || html;
  return {
    provider: meta.id,
    url,
    name: structured?.name ?? null,
    description: description && description.length > MAX_DESCRIPTION ? `${description.slice(0, MAX_DESCRIPTION)}…` : description,
    specs: lifted.specs,
    sku: structured?.sku ?? lifted.sku,
    mpn: structured?.mpn ?? null,
    // A shop's own name in the brand field says who sells it, not who makes it.
    manufacturer: brand && !isNoBrand(brand) && foldBrand(brand) !== foldBrand(meta.name) ? brand : null,
    datasheetUrl: firstPdfLink(pdfSource, url),
    priceBreaks: [],
    extra: {
      ...(structured?.gtin ? { barcodes: [structured.gtin] } : {}),
      ...(model ? { model } : {}),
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
