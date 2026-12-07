import { createSofttrProvider } from "@/platforms/softtr/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "jetsolar",
  name: "Jet Solar",
  homepage: "https://www.jetsolar.com.tr",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.jetsolar.com.tr" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The product page shows the price "Kdv Dahil".
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/jetsolar.md",
  contract: { query: "mppt" },
};

export const jetsolarProvider = createSofttrProvider({ meta, baseUrl: "https://www.jetsolar.com.tr" });
