import { z } from "zod";

/**
 * What akıllıticaret storefronts send (Enerjimar, 2026-11-09). The platform
 * runs on kommerz.io (cdn.kommerz.io, rigelapi.kommerz.io) with a Next.js
 * front end.
 *
 * The search page `/search?keyword=<query>` renders on the server and carries
 * its products in the page's flight data (`self.__next_f.push`), as "products":
 *
 *   { id, stockCode: "MC2420", name, url: "linetech-mc2420-...", stock: 99,
 *     salePrice: 2934.8, salePriceWithTax: 3521.76, oldPrice, oldPriceWithTax, currency: "TL",
 *     otherCurrencies: [{ name: "USD", unitPrice, unitPriceWithTax, oldPrice, ... }],
 *     discountRate, minQuantity, incrementRange, brand: { mname: "Linetech" } }
 *
 * A search with no results has an empty list. (The page also takes `q`, but
 * then lists the newest products whatever the query.)
 */

const amount = z.number().nonnegative();

export const RawAkilliProduct = z
  .looseObject({
    id: z.number(),
    stockCode: z.string().nullish(),
    name: z.string().min(1),
    url: z.string().min(1),
    stock: z.number().nullish(),
    salePrice: amount,
    salePriceWithTax: amount,
    oldPrice: amount.nullish(),
    oldPriceWithTax: amount.nullish(),
    currency: z.string().min(1),
    otherCurrencies: z
      .array(z.looseObject({ name: z.string().regex(/^[A-Z]{3}$/), unitPrice: amount, oldPrice: amount.nullish() }))
      .nullish(),
    minQuantity: z.number().nullish(),
    incrementRange: z.number().nullish(),
    brand: z.looseObject({ mname: z.string().nullish() }).nullish(),
  })
  .superRefine((product, context) => {
    if (product.salePriceWithTax < product.salePrice) {
      context.addIssue({
        code: "custom",
        path: ["salePriceWithTax"],
        message: "expected the price with VAT not to be below the one without",
      });
    }
  });
export type RawAkilliProduct = z.infer<typeof RawAkilliProduct>;
