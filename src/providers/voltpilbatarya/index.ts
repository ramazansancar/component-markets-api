import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "voltpilbatarya",
  name: "Volt Pil Batarya",
  homepage: "https://voltpilbatarya.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://voltpilbatarya.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/voltpilbatarya.md",
  contract: { query: "lifepo4" },
};

export const voltpilbataryaProvider = createTicimaxProvider({ meta, baseUrl: "https://voltpilbatarya.com" });
