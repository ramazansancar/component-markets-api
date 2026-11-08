import { z } from "zod";

/**
 * The provider's raw response, as zod schemas.
 *
 * Describe only the fields the adapter reads. `z.looseObject` keeps fields
 * the provider adds from failing the parse; mark a field `.nullish()` only
 * where the provider really leaves it out, so a field that disappears is
 * reported as a type change rather than silently mapped to null.
 *
 * This template targets an imaginary JSON API:
 *   GET https://parts.example.com/api/v1/search?q=<query>&limit=<n>
 */

export const RawPrice = z.looseObject({
  qty: z.number().int().positive(),
  price: z.number().nonnegative(),
});

export const RawProduct = z.looseObject({
  code: z.string().min(1),
  mpn: z.string().nullish(),
  brand: z.string().nullish(),
  name: z.string(),
  stock: z.number().int().nullish(),
  url: z.string(),
  datasheet: z.string().nullish(),
  prices: z.array(RawPrice),
});
export type RawProduct = z.infer<typeof RawProduct>;

/**
 * The envelope only checks that `products` is a list: each product is parsed
 * on its own with {@link RawProduct}, so one odd item is skipped with a
 * warning instead of failing the whole search.
 */
export const RawSearchResponse = z.looseObject({
  total: z.number().int().nonnegative(),
  currency: z.string().length(3),
  products: z.array(z.unknown()),
});
