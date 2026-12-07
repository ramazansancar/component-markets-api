import { createQukasoftProvider } from "@/platforms/qukasoft/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "pilpaketi",
  name: "Pil Paketi",
  homepage: "https://www.pilpaketi.com",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Every search page", stock: "In stock only" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.pilpaketi.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // No page says whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/pilpaketi.md",
  contract: { query: "18650" },
};

export const pilpaketiProvider = createQukasoftProvider({ meta, baseUrl: "https://www.pilpaketi.com" });
