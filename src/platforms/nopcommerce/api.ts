import { z } from "zod";

/**
 * What nopCommerce storefronts send.
 *
 * nopCommerce (https://www.nopcommerce.com) shops with an instant search box
 * answer it with JSON (SolarAVM, 2026-11-09):
 *
 *   GET /instantSearchFor?q=<query>        X-Requested-With: XMLHttpRequest
 *   { Products: [{ Id, Name, Sku, SeName, ShortDescription, FullDescription,
 *                  ProductPrice: { Price: "12.514,18 TL", PriceValue, OldPrice, DisableBuyButton },
 *                  CustomProperties: { Url: "/product-slug" } }],
 *     TotalProducts: 86 }
 *
 * Ten products an answer, best matches first. The search result page
 * (/search?q=) is disallowed in the shop's robots.txt; this endpoint is not.
 */

export const INSTANT_SEARCH_PATH = "/instantSearchFor";

export const RawInstantSearch = z.looseObject({
  Products: z.array(z.unknown()).nullable(),
  TotalProducts: z.number().nullish(),
});

/** "12.514,18 TL" as the shop writes it. */
const shownPrice = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*(?:,\d+)?\s*TL$|^\d+(?:,\d+)?\s*TL$/, "expected an amount in TL, written like 1.234,56 TL")
  .transform((text) =>
    Number(
      text
        .replace(/\s*TL$/, "")
        .replace(/\./g, "")
        .replace(",", ".")
    )
  );

export const RawNopProduct = z.looseObject({
  Id: z.number(),
  Name: z.string().min(1),
  Sku: z.string().nullish(),
  ShortDescription: z.string().nullish(),
  FullDescription: z.string().nullish(),
  ProductPrice: z.looseObject({
    Price: shownPrice,
    OldPrice: shownPrice.nullish(),
    DisableBuyButton: z.boolean(),
  }),
  CustomProperties: z.looseObject({ Url: z.string().startsWith("/") }),
});
export type RawNopProduct = z.infer<typeof RawNopProduct>;
