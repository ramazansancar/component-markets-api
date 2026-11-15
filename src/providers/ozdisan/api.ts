import { z } from "zod";

/**
 * Raw responses of the endpoints ozdisan.com's own web app calls. No
 * documented API exists; these were found by mert-ozkul/ozdisan-mcp (MIT,
 * https://github.com/mert-ozkul/ozdisan-mcp, src/api.ts and src/types.ts)
 * and checked against the live site on 2026-11-08.
 *
 *   POST /api/categories/categories  { filters: { search } }
 *        the category tree narrowed to the search, with product counts
 *   POST /api/ps  { type: "GetListData", catSequenceId, search, pagination, currencyCode }
 *        products in one category, with price breaks and stock;
 *        catSequenceId is required ("catSequenceId is required" otherwise)
 *
 * Only the fields the adapter reads are described.
 */

export interface RawCategoryNode {
  sequenceId: number;
  name: string;
  productCount?: number | null;
  subCategories?: RawCategoryNode[] | null;
}

export const RawCategoryNode: z.ZodType<RawCategoryNode> = z.lazy(() =>
  z.looseObject({
    sequenceId: z.number().int(),
    name: z.string(),
    productCount: z.number().int().nullish(),
    subCategories: z.array(RawCategoryNode).nullish(),
  })
);

/**
 * "<category slug>-<catSequenceId>/<product slug>-<erpRefId>", as in
 * "tek-kart-bilgisayarlar-866/raspberry-raspberry-pi-5-8gb-1199995".
 */
export const REDIRECT_VARIANT_URL = /^[^/?]+-(\d+)\/[^/?]+-([^/?-]+)(?:\?.*)?$/;

/**
 * When a search names one product exactly ("raspberry pi 5 8gb", checked
 * 2026-11-15), the answer has no totalCount and no categories, only
 * redirectVariantUrl, the product the site's own search jumps to.
 */
export const RawCategorySearch = z
  .looseObject({
    totalCount: z.number().int().nonnegative().optional(),
    categories: z.array(RawCategoryNode),
    redirectVariantUrl: z.string().regex(REDIRECT_VARIANT_URL).nullish(),
  })
  .superRefine((tree, context) => {
    if (tree.totalCount === undefined && !tree.redirectVariantUrl) {
      context.addIssue({ code: "custom", path: ["totalCount"], message: "expected a number, or a redirectVariantUrl" });
    }
  });

export const RawListResponse = z.looseObject({
  variantList: z.looseObject({
    totalCount: z.number().int().nonnegative(),
    // Each variant is parsed on its own with RawVariant.
    data: z.array(z.unknown()),
  }),
  /** The category listed; its name stands in for the path the category search would give. */
  categoryTree: z.looseObject({ name: z.string() }).nullish(),
});

export const RawPrice = z.looseObject({
  breakQuantity: z.number().int().positive(),
  price: z.number().nonnegative(),
  currencyCode: z.string().length(3).nullish(),
});

export const RawVariant = z
  .looseObject({
    /** Özdisan's own product code; the number at the end of product URLs. */
    erpRefId: z.string().min(1),
    /** The manufacturer part number. */
    sku: z.string().min(1),
    fullPath: z.string().nullish(),
    description: z.string().nullish(),
    variantPackageType: z.string().nullish(),
    packagingOptions: z.array(z.string()).nullish(),
    upcomingStock: z.number().nullish(),
    isRohs: z.boolean().nullish(),
    availability: z.looseObject({
      mpq: z.number().nullish(),
      minimumOrderQuantity: z.number().nullish(),
      orderQuantityMultiplier: z.number().nullish(),
      totalStock: z.number().nullish(),
      isShowPrice: z.boolean().nullish(),
      isShowStock: z.boolean().nullish(),
    }),
    manufacturer: z.looseObject({ name: z.string() }).nullish(),
    medias: z.looseObject({ pdfPath: z.string().nullish() }).nullish(),
    /** Left out of the response when availability.isShowPrice is false (seen 2026-11-08 on out-of-stock items). */
    prices: z.array(RawPrice).nullish(),
  })
  .superRefine((variant, context) => {
    // Missing prices are normal for a product whose price is hidden, and a
    // format change anywhere else.
    if (variant.availability.isShowPrice !== false && variant.prices == null) {
      context.addIssue({ code: "custom", path: ["prices"], message: "expected an array when availability.isShowPrice is not false" });
    }
  });
export type RawVariant = z.infer<typeof RawVariant>;
