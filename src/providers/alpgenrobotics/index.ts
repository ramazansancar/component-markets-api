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
  // Prices include VAT: the cart's total with VAT equals the product price (checked by hand, 2026-11-09).
  priceBasis: { vat: "included", duties: "n/a" },
  capabilities: { search: "yes" },
  docs: "docs/providers/alpgenrobotics.md",
  contract: { query: "arduino" },
};

export const alpgenroboticsProvider = createSuperketProvider({ meta, baseUrl: "https://www.alpgenrobotics.com" });
