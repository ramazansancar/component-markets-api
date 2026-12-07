import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "solardepo",
  name: "Solar Depo",
  homepage: "https://www.solardepo.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.solardepo.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The pages do not say whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/solardepo.md",
  contract: { query: "inverter" },
};

export const solardepoProvider = createQukasoftProvider({ meta, baseUrl: "https://www.solardepo.com" });
