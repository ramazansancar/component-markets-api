import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "acilkomponent",
  name: "Acil Komponent",
  homepage: "https://www.acilkomponent.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "USD", url: "https://www.acilkomponent.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/acilkomponent.md",
  contract: { query: "arduino" },
};

export const acilkomponentProvider = createOpenCartProvider({ meta, baseUrl: "https://www.acilkomponent.com" });
