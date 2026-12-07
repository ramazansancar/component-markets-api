import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "merterelektronik",
  name: "Merter Elektronik",
  homepage: "https://www.merterelektronik.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.merterelektronik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  terms: {
    freeShippingFrom: { amount: 1000, currency: "TRY" },
    flatShippingFee: null,
    source: "https://www.merterelektronik.com",
    checkedAt: "2026-11-09",
  },
  docs: "docs/providers/merterelektronik.md",
  contract: { query: "arduino" },
};

export const merterelektronikProvider = createTicimaxProvider({ meta, baseUrl: "https://www.merterelektronik.com" });
