import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "mkselektromarket",
  name: "MKS Elektro Market",
  homepage: "https://mkselektromarket.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://mkselektromarket.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/mkselektromarket.md",
  contract: { query: "role" },
};

export const mkselektromarketProvider = createOpenCartProvider({ meta, baseUrl: "https://mkselektromarket.com" });
