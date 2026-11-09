import { z } from "zod";

/**
 * What Ticimax storefronts send.
 *
 * Ticimax (https://www.ticimax.com) shops draw their product lists in the
 * browser, from a JSON endpoint their own pages call (seen in the platform's
 * bundles, ticimax.structureV2 and ticimax.productlist, v8.13, 2026-11-09):
 *
 *   GET /api/product/GetProductList?FilterJson=<json>&PagingJson=<json>
 *
 * The answer holds the product's prices in three ways, shown here for a
 * product priced in euros on e2onlinemarket:
 *
 *   currencyISOCode "EUR"          the currency the product is priced in
 *   productSellPrice 17.3          before a discount, that currency, no VAT
 *   productPriceOriginal 8.65      now, that currency, no VAT
 *   productCartPrice 484.06        now, in the shop's currency (TL), no VAT
 *   productCartPriceKDV 96.81      the VAT on productCartPrice
 *   productCartPriceStr "₺484,06"  what the page shows: with VAT when kdvIncluded, without it otherwise
 *
 * A product at price 0 has no price: its page shows 0,00 ₺ and a link to ask
 * for a quote (half of Anka Online's sensors).
 */

/** The filter the search page sends, from the platform's createProductFilterModel, with the query in it. */
export const searchFilter = (query: string) => ({
  CategoryIdList: [],
  BrandIdList: [],
  SupplierIdList: [],
  TagIdList: [],
  TagId: -1,
  FilterObject: [],
  MinStockAmount: -1,
  IsShowcaseProduct: -1,
  IsOpportunityProduct: -1,
  FastShipping: -1,
  IsNewProduct: -1,
  IsBestSeller: -1,
  IsDiscountedProduct: -1,
  IsShippingFree: -1,
  IsProductCombine: -1,
  MinPrice: 0,
  MaxPrice: 0,
  Point: -1,
  SearchKeyword: query,
  StrProductIds: "",
  IsSimilarProduct: false,
  RelatedProductId: 0,
  ProductKeyword: "",
  PageContentId: 0,
  StrProductIDNotEqual: "",
  IsVariantList: -1,
  IsVideoProduct: -1,
  ShowBlokVideo: -1,
  VideoSetting: { ShowProductVideo: 0, AutoPlayVideo: -1 },
  ShowList: 1,
  VisibleImageCount: 0,
  ShowCounterProduct: -1,
  ImageSliderActive: false,
  ProductListPageId: 0,
  ShowGiftHintActive: false,
  IsInStock: false,
  IsPriceRequest: true,
});

export const searchPaging = (count: number) => ({
  PageItemCount: count,
  PageNumber: 1,
  OrderBy: "KATEGORISIRA",
  OrderDirection: "ASC",
});

export const RawTicimaxList = z.looseObject({
  /** null or empty when nothing matched. */
  products: z.array(z.unknown()).nullable(),
  isError: z.boolean(),
  errorMessage: z.string().nullish(),
});

const amount = z.number().nonnegative();

/** One product in the list. Only what the adapter reads. */
export const RawTicimaxProduct = z
  .looseObject({
    productId: z.number(),
    name: z.string().min(1),
    /** Path of the product page. */
    url: z.string().startsWith("/"),
    stockCode: z.string().nullish(),
    barcode: z.string().nullish(),
    brand: z.string().nullish(),
    /** Over all variants of the product. */
    totalStockAmount: z.number(),
    inStock: z.boolean(),
    showPrice: z.boolean(),
    currencyISOCode: z.string().regex(/^[A-Z]{3}$/),
    productCartPrice: amount,
    productCartPriceKDV: amount,
    productCartPriceStr: z.string(),
    productPriceOriginal: amount,
    productSellPrice: amount,
    kdvRate: z.number().min(0).max(100),
    /** Whether the page shows this product's price with VAT. */
    kdvIncluded: z.boolean(),
    discountRate: z.number(),
    freeShipping: z.boolean(),
    fastShipping: z.boolean(),
    hasVariants: z.boolean(),
    variantCount: z.number(),
    /** 0 on some products: not set. */
    productQuantityBoxMinValue: z.number(),
    productQuantityBoxStepValue: z.number(),
    /** "Adet", or a code like "02" on e2onlinemarket. */
    salesUnit: z.string().nullish(),
    productCampaignActive: z.boolean(),
    productCampaignPriceStr: z.string().nullish(),
    productCampaignMinCartAmountStr: z.string().nullish(),
    productCampaignMaxQuantity: z.number(),
  })
  .superRefine((product, context) => {
    // The offer's price rests on these two facts; a change in either must not pass as a wrong price.
    if (!/₺|TL/.test(product.productCartPriceStr)) {
      context.addIssue({ code: "custom", path: ["productCartPriceStr"], message: "expected a price in TL" });
    }
    const expectedVat = (product.productCartPrice * product.kdvRate) / 100;
    if (product.productCartPrice > 0 && Math.abs(expectedVat - product.productCartPriceKDV) > Math.max(0.02, expectedVat * 0.005)) {
      context.addIssue({ code: "custom", path: ["productCartPriceKDV"], message: "expected the VAT on productCartPrice at kdvRate" });
    }
  });
export type RawTicimaxProduct = z.infer<typeof RawTicimaxProduct>;
