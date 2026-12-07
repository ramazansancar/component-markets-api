import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "ankarabataryapil",
  name: "Ankara Batarya Pil",
  homepage: "https://ankarabataryapil.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://ankarabataryapil.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/ankarabataryapil.md",
  contract: { query: "mppt" },
};

export const ankarabataryapilProvider = createOpenCartProvider({ meta, baseUrl: "https://ankarabataryapil.com" });
