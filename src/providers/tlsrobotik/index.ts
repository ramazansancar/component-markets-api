import { createTicimaxProvider } from "@/platforms/ticimax/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "tlsrobotik",
  name: "TLS Robotik",
  homepage: "https://www.tlsrobotik.com",
  kind: "maker-shop",
  access: "public-endpoints",
  documentation: { access: "Product list API", stock: "Count" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.tlsrobotik.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // How the shop shows its prices; each offer states its own, since the platform sets it per product.
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/tlsrobotik.md",
  contract: { query: "arduino" },
};

export const tlsrobotikProvider = createTicimaxProvider({ meta, baseUrl: "https://www.tlsrobotik.com", ownBrands: ["TLS Robotik"] });
