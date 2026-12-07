import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "milenerjieticaret",
  name: "Mil Enerji",
  homepage: "https://www.milenerjieticaret.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.milenerjieticaret.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/milenerjieticaret.md",
  contract: { query: "mppt" },
};

export const milenerjieticaretProvider = createTicimaxProvider({ meta, baseUrl: "https://www.milenerjieticaret.com" });
