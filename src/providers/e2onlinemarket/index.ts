import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "e2onlinemarket",
  name: "E2 Online Market",
  homepage: "https://www.e2onlinemarket.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.e2onlinemarket.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/e2onlinemarket.md",
  contract: { query: "sensör" },
};

export const e2onlinemarketProvider = createTicimaxProvider({ meta, baseUrl: "https://www.e2onlinemarket.com" });
