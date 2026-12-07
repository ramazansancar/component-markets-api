import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "pusula3d",
  name: "Pusula3D",
  homepage: "https://www.pusula3d.com",
  kind: "maker-shop",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.pusula3d.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 2000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.pusula3d.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/pusula3d.md",
  contract: { query: "filament" },
};

export const pusula3dProvider = createQukasoftProvider({ meta, baseUrl: "https://www.pusula3d.com" });
