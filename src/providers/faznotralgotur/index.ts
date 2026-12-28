import { createOpenCartProvider } from "@/platforms/opencart/index.js";
import type { ProviderMeta } from "@/providers/types.js";

export const meta: ProviderMeta = {
  id: "faznotralgotur",
  name: "Faz Nötr",
  homepage: "https://www.faznotralgotur.net",
  kind: "distributor",
  access: "scrape",
  documentation: { access: "Search page", stock: "Not shown" },
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.faznotralgotur.net" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  priceBasis: { vat: "excluded", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/faznotralgotur.md",
  contract: { query: "role" },
};

export const faznotralgoturProvider = {
  ...createOpenCartProvider({ meta, baseUrl: meta.homepage }),
  linuxHttpsGet: true,
};
