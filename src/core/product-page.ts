import { decodeEntities } from "./html.js";

/**
 * Reading a shop's product page: what its structured data says, one element's
 * content, and that content as plain text. Nothing on the page is executed.
 * Which element holds the description is the platform adapter's knowledge;
 * see providers/details.ts.
 */

export interface StructuredProduct {
  name: string | null;
  description: string | null;
  sku: string | null;
  mpn: string | null;
  brand: string | null;
  gtin: string | null;
  model: string | null;
  /** schema.org additionalProperty: technical data, on the shops that fill it in. */
  properties: Spec[];
}

/** Name and value of each entry; a value a shop leaves as "N/A" says nothing. */
const propertiesOf = (value: unknown): Spec[] =>
  (Array.isArray(value) ? value : []).flatMap((entry: { name?: unknown; value?: unknown }) => {
    const name = asText(entry?.name);
    const text = asText(entry?.value);
    return name && text && text.toUpperCase() !== "N/A" ? [{ name, value: text }] : [];
  });

const asText = (value: unknown): string | null => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = decodeEntities(String(value)).replace(/\s+/g, " ").trim();
  return text ? text : null;
};

/** Finds a schema.org Product in a parsed block, which may be the object itself, a list or a @graph. */
const findProduct = (value: unknown): Record<string, unknown> | null => {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findProduct(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const item = value as Record<string, unknown>;
  const type = item["@type"];
  if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) return item;
  return findProduct(item["@graph"]);
};

/** The page's schema.org Product, or null without one or when it cannot be read. */
export const structuredProduct = (html: string): StructuredProduct | null => {
  for (const [, raw] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw!);
    } catch {
      continue;
    }
    const product = findProduct(parsed);
    if (!product) continue;
    const brand = product.brand;
    return {
      name: asText(product.name),
      description: asText(product.description),
      sku: asText(product.sku),
      mpn: asText(product.mpn),
      brand: asText(typeof brand === "object" && brand !== null ? (brand as { name?: unknown }).name : brand),
      gtin: asText(product.gtin13 ?? product.gtin ?? product.gtin8 ?? product.gtin12 ?? product.gtin14),
      model: asText(product.model),
      properties: propertiesOf(product.additionalProperty),
    };
  }
  return null;
};

/** A class or id to look for: one exact name, or a pattern for names with a number in them. */
export type ElementMatch = string | RegExp;

const attribute = (attributes: string, name: string): string => new RegExp(`\\b${name}="([^"]*)"`, "i").exec(attributes)?.[1] ?? "";

/** A string with a space names several classes the element must all have: "tab-pane p-g-b-c-0". */
const isMatch = (attributes: string, match: ElementMatch): boolean => {
  const names = [...attribute(attributes, "class").split(/\s+/), attribute(attributes, "id")].filter(Boolean);
  if (typeof match !== "string") return names.some((name) => match.test(name));
  return match.split(" ").every((wanted) => names.includes(wanted));
};

/** The inside of each element with this class or id, up to its own closing tag, nested elements included. */
export const elementsMatching = (html: string, match: ElementMatch): string[] => {
  const found: string[] = [];
  const openings = html.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/gi);
  let resumeAt = 0;
  for (const opening of openings) {
    if (opening.index < resumeAt || !isMatch(opening[2]!, match)) continue;
    const tag = opening[1]!;
    const start = opening.index + opening[0].length;
    const tags = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    tags.lastIndex = start;
    let depth = 1;
    let end = html.length;
    for (let tag = tags.exec(html); tag; tag = tags.exec(html)) {
      if (tag[0].endsWith("/>")) continue;
      depth += tag[1] ? -1 : 1;
      if (depth === 0) {
        end = tag.index;
        break;
      }
    }
    found.push(html.slice(start, end));
    resumeAt = end;
  }
  return found;
};

/** The first element with this class or id. */
export const elementMatching = (html: string, match: ElementMatch): string | null => elementsMatching(html, match)[0] ?? null;

const BLOCK_END = /<\/(?:p|div|li|tr|h[1-6]|ul|ol|table|section|article)>|<br\b[^>]*>/gi;

const stripMarkup = (html: string): string =>
  html
    .replace(/<(script|style|noscript|svg|iframe)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/t[dh]>\s*<t[dh]\b[^>]*>/gi, ": ")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(BLOCK_END, "\n")
    .replace(/<[^>]*>/g, " ");

/**
 * An element's content as plain text, one line per block. Some shops store
 * descriptions with their markup escaped, so what decoding brings to light is
 * removed as well.
 */
export const htmlToText = (html: string): string => {
  const once = decodeEntities(stripMarkup(html));
  const text = /<[a-z!/][^>]*>/i.test(once) ? decodeEntities(stripMarkup(once)) : once;
  const lines = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "" && line !== "-");
  return lines.filter((line, index) => line !== lines[index - 1]).join("\n");
};

export interface Spec {
  name: string;
  value: string;
}

const SPEC_LINE = /^(?:- )?([^:]{2,50}):\s*(.{1,100})$/;

/** "Boyutları: 44mm x 62mm" lines and two-column table rows, as written; the same name is kept once. */
export const specsFromText = (text: string): Spec[] => {
  const specs = new Map<string, string>();
  // Some tables end up with the value on a line of its own ("GPIO\n: 40 pin"), or with a list of values over several.
  for (const line of text
    .replace(/\n:\s*/g, ": ")
    .replace(/\n,\s*/g, ", ")
    .split("\n")) {
    const match = SPEC_LINE.exec(line);
    if (!match) continue;
    const name = match[1]!.trim();
    // A link is not a value, and a long name is a sentence with a colon in it.
    if (/^https?$/i.test(name) || name.split(" ").length > 5) continue;
    if (!specs.has(name)) specs.set(name, match[2]!.trim());
  }
  return [...specs].map(([name, value]) => ({ name, value }));
};

/** The first link to a PDF in the given HTML, absolute. */
export const firstPdfLink = (html: string, baseUrl: string): string | null => {
  const href = /href="([^"]+\.pdf(?:\?[^"]*)?)"/i.exec(html)?.[1];
  if (!href) return null;
  try {
    return new URL(decodeEntities(href), baseUrl).toString();
  } catch {
    return null;
  }
};
