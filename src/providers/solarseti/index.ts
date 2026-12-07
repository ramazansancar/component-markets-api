import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "solarseti",
  name: "SolarSeti",
  homepage: "https://www.solarseti.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "USD", url: "https://www.solarseti.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/solarseti.md",
  contract: { query: "mppt" },
};

export const solarsetiProvider = createOpenCartProvider({ meta, baseUrl: "https://www.solarseti.com" });
