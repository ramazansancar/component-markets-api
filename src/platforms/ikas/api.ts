import { z } from "zod";

/**
 * What ikas storefronts send.
 *
 * ikas (https://ikas.com) shops are Next.js sites whose pages load products
 * in the browser from the platform's storefront GraphQL API. Two parts are
 * read, both the way the shop's own theme reads them (checked on Samm Market
 * and Robocombo, 2026-11-08):
 *
 * 1. Any page of the shop carries, in `__NEXT_DATA__`, the storefront's
 *    public client settings (`props.pageProps.configJson`): the API address,
 *    the public storefront key every visitor's browser sends, the storefront
 *    and routing ids, the sales channel, stock locations and each routing's
 *    price list.
 *
 * 2. `POST <apiUrl>?op=searchProducts` with those as `x-api-key`, `x-sfid`
 *    and `x-sfrid` headers and a `searchProducts(input: SearchInput!)` query
 *    returns the search results in relevance order, with every variant's
 *    stock and prices.
 *
 * robots.txt (the ikas template) disallows admin, cart, checkout and account
 * pages, and `/_next/data/`, none of which is used.
 */

const id = z.union([z.string().min(1), z.number()]).transform(String);

const RawRouting = z.looseObject({
  id: z.string().min(1),
  /** The price list this routing sells at; null when the products' base prices apply. */
  priceListId: z.string().nullish(),
  currencyCode: z.string().nullish(),
  locale: z.string().nullish(),
});

export const RawIkasConfig = z.looseObject({
  apiKey: z.string().min(1),
  apiUrl: z.url().nullish(),
  storefrontId: z.string().min(1),
  storefrontRoutingId: z.string().min(1),
  salesChannelId: z.string().min(1),
  /** Where the shop's stock is counted; stock elsewhere is not for sale here. */
  stockLocationIds: z.array(z.string()).nullish(),
  routings: z.array(RawRouting).nullish(),
});
export type RawIkasConfig = z.infer<typeof RawIkasConfig>;

/** The part of `__NEXT_DATA__` read. */
export const RawNextData = z.looseObject({
  props: z.looseObject({ pageProps: z.looseObject({ configJson: RawIkasConfig }) }),
});

export const DEFAULT_IKAS_API_URL = "https://api.myikas.com/api/sf/graphql";

/** The fields read, nothing more: the theme asks for some hundred. */
export const SEARCH_QUERY =
  "query searchProducts($input: SearchInput!) { searchProducts(input: $input) { count results { " +
  "id name brand { name } categories { name } metaData { slug } " +
  "productVariantTypes { variantType { id name values { id name } } } " +
  "variants { id sku barcodeList isActive deleted sellIfOutOfStock variantValues { variantTypeId variantValueId } " +
  "prices { currencyCode sellPrice discountPrice priceListId } stocks { stockCount stockLocationId } } } } }";

export const RawGraphqlError = z.looseObject({
  message: z.string(),
  extensions: z.looseObject({ code: z.string().nullish() }).nullish(),
});

export const RawSearchResponse = z.looseObject({
  data: z
    .looseObject({
      searchProducts: z.looseObject({ count: z.number().nullish(), results: z.array(z.unknown()) }).nullable(),
    })
    .nullish(),
  errors: z.array(RawGraphqlError).nullish(),
});

const RawPrice = z.looseObject({
  /** Says TRY on Samm's base prices even though those are dollars; only the routing's price list is read. */
  currencyCode: z.string().regex(/^[A-Z]{3}$/, "expected an ISO 4217 code"),
  /** Unit price with VAT, before any discount. */
  sellPrice: z.number().nonnegative(),
  /** Discounted unit price with VAT, when there is a discount. */
  discountPrice: z.number().nonnegative().nullish(),
  priceListId: z.string().nullish(),
});

const RawVariant = z.looseObject({
  id,
  sku: z.string().nullish(),
  barcodeList: z.array(z.string()).nullish(),
  isActive: z.boolean().nullish(),
  deleted: z.boolean().nullish(),
  /** Sold even when out of stock (made or brought in to order). */
  sellIfOutOfStock: z.boolean().nullish(),
  variantValues: z.array(z.looseObject({ variantTypeId: z.string(), variantValueId: z.string() })).nullish(),
  prices: z.array(RawPrice).min(1),
  /** Stock per location; empty when there is none. */
  stocks: z.array(z.looseObject({ stockCount: z.number(), stockLocationId: z.string().nullish() })).nullish(),
});
export type RawIkasVariant = z.infer<typeof RawVariant>;

export const RawIkasProduct = z.looseObject({
  id,
  name: z.string(),
  brand: z.looseObject({ name: z.string().nullish() }).nullish(),
  categories: z.array(z.looseObject({ name: z.string().nullish() })).nullish(),
  /** The product page is /<slug>. */
  metaData: z.looseObject({ slug: z.string().min(1) }),
  productVariantTypes: z
    .array(
      z.looseObject({
        variantType: z.looseObject({
          id: z.string(),
          name: z.string().nullish(),
          values: z.array(z.looseObject({ id: z.string(), name: z.string() })),
        }),
      })
    )
    .nullish(),
  variants: z.array(RawVariant).min(1),
});
export type RawIkasProduct = z.infer<typeof RawIkasProduct>;

/** The JSON inside `<script id="__NEXT_DATA__">`, or null when the page has none. */
export const nextDataOf = (html: string): unknown => {
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) return null;
  try {
    return JSON.parse(match[1]!) as unknown;
  } catch {
    return match[1];
  }
};
