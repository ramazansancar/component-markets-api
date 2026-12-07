import { createNopProvider } from "@/platforms/nopcommerce/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "solaravm",
  name: "SolarAVM",
  homepage: "https://solaravm.com",
  kind: "distributor",
  access: "public-endpoints",
  documentation: { access: "Instant search API", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://solaravm.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The pages do not say whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/solaravm.md",
  contract: { query: "mppt" },
};

export const solaravmProvider = createNopProvider({ meta, baseUrl: "https://solaravm.com" });
