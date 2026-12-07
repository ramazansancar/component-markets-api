import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ledurunleri",
  name: "LED Ürünleri",
  homepage: "https://www.ledurunleri.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.ledurunleri.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/ledurunleri.md",
  contract: { query: "led" },
};

export const ledurunleriProvider = createOpenCartProvider({ meta, baseUrl: "https://www.ledurunleri.com" });
