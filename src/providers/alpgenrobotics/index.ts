import { createSuperketProvider } from "../../platforms/superket/index.js";
import type { ProviderMeta } from "../types.js";

export const meta: ProviderMeta = {
  id: "alpgenrobotics",
  name: "ALPGEN Robotics",
  homepage: "https://www.alpgenrobotics.com",
  kind: "maker-shop",
  access: "scrape",
  env: [],
  storefronts: [{ country: "TR", currency: "TRY", url: "https://www.alpgenrobotics.com" }],
  shipping: { warehouseCountry: "TR", shipsTo: ["TR"], customsModel: "LOCAL", estimatedDeliveryDays: null },
  // The pages do not say whether prices include VAT; see the guide.
  priceBasis: { vat: "unknown", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/alpgenrobotics.md",
  contract: { query: "arduino" },
};

export const alpgenroboticsProvider = createSuperketProvider({ meta, baseUrl: "https://www.alpgenrobotics.com" });
