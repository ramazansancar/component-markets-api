import { z } from "zod";
import { foldBrand } from "@/core/brand.js";

export const BASE_URL = "https://solarburda.com.tr";
export const CATALOG_URL = `${BASE_URL}/api/index.php?action=public`;
export const RawCatalog = z.looseObject({ products: z.array(z.unknown()).min(1) });

const Product = z.looseObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  active: z.boolean(),
  published: z.boolean(),
  archived: z.boolean().optional(),
  name: z.string().trim().min(1),
  code: z.string().trim().min(1),
  brand: z.string().trim(),
  description: z.string(),
  short: z.string(),
  specs: z.union([z.tuple([]), z.record(z.string().min(1), z.string().min(1))]),
  stock: z.enum(["available", "unavailable", "inquiry"]),
  stockLabel: z.string().min(1),
  vatRate: z.number().min(0).max(100),
});

// A hidden price can still have a numeric value in the feed. Only a public price may enter an offer.
export const RawProduct = z.discriminatedUnion("priceHidden", [
  Product.extend({ priceHidden: z.literal(true) }),
  Product.extend({
    priceHidden: z.literal(false),
    price: z.number().positive(),
    sourcePriceEntry: z.number().positive().nullable(),
    sourceCurrency: z.string().regex(/^[A-Z]{3}$/),
    sourcePriceVatMode: z.enum(["included", "excluded"]),
  }),
]);
export type RawProduct = z.infer<typeof RawProduct>;

export const productPath = ({ name, id }: RawProduct): string => {
  const slug = foldBrand(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `/urun/${slug}-${id}`;
};
