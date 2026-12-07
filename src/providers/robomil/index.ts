import { createSofttrProvider } from "@/platforms/softtr/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "robomil",
  name: "Robomil",
  homepage: "https://www.robomil.com.tr",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.robomil.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2500, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.robomil.com.tr",
    checkedAt: "2026-11-10",
  },
  docs: "docs/providers/robomil.md",
  contract: { query: "filament" },
};

// Its product codes are its own (RM00835; FMX0001 on every colour of one filament), not manufacturers' part numbers.
export const robomilProvider = createSofttrProvider({ meta, baseUrl: "https://www.robomil.com.tr", codeIsPartNumber: false });
