import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "pilevreni",
  name: "Pil Evreni",
  homepage: "https://www.pilevreni.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.pilevreni.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2999, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.pilevreni.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/pilevreni.md",
  contract: { query: "18650" },
};

export const pilevreniProvider = createQukasoftProvider({ meta, baseUrl: "https://www.pilevreni.com" });
