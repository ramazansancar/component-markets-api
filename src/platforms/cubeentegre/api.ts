import { z } from "zod";

/** Tunç Enerji's Cube Entegre theme, checked 2026-12-28. */
export const RawCubePage = z
  .object({
    cards: z.array(z.string()),
    empty: z.boolean(),
    next: z.string().nullable(),
  })
  .refine((page) => page.cards.length > 0 || page.empty, {
    message: "expected product cards or the no-results message",
  });

const amount = z
  .string()
  .regex(/^\d{1,3}(?:\.\d{3})*,\d{2} TL$/, "expected an amount like 1.234,56 TL")
  .transform((value) => Number(value.slice(0, -3).replaceAll(".", "").replace(",", ".")));

export const RawCubeCard = z
  .object({
    id: z.string().regex(/^prod_[A-Z0-9]+$/),
    path: z.string().regex(/^\/[^/\\\s][^\\\s]*$/, "expected a product path on this shop"),
    name: z.string().min(1),
    sku: z.string().min(1),
    category: z.string().min(1),
    status: z.enum(["Stokta", "Tükendi"]),
    price: amount.nullable(),
  })
  .refine((card) => card.price !== null || card.status === "Tükendi", {
    message: "expected a price for an available product",
    path: ["price"],
  });
export type RawCubeCard = z.infer<typeof RawCubeCard>;
