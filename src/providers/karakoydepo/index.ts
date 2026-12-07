import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "karakoydepo",
  name: "Karaköy Depo",
  homepage: "https://www.karakoydepo.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.karakoydepo.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 4000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.karakoydepo.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/karakoydepo.md",
  contract: { query: "sensör" },
};

export const karakoydepoProvider = createTicimaxProvider({ meta, baseUrl: "https://www.karakoydepo.com" });
