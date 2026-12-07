import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "pildunyasi",
  name: "Pil Dünyası",
  homepage: "https://www.pildunyasi.net",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.pildunyasi.net" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.pildunyasi.net",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/pildunyasi.md",
  contract: { query: "18650" },
};

export const pildunyasiProvider = createQukasoftProvider({ meta, baseUrl: "https://www.pildunyasi.net", numberFormat: "en" });
