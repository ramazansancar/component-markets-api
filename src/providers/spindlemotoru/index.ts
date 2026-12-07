import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "spindlemotoru",
  name: "Spindlemotoru.com",
  homepage: "https://spindlemotoru.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://spindlemotoru.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/spindlemotoru.md",
  contract: { query: "spindle" },
};

export const spindlemotoruProvider = createOpenCartProvider({ meta, baseUrl: "https://spindlemotoru.com" });
