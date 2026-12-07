import { readFileSync, writeFileSync } from "node:fs";
import { PROVIDERS } from "../src/providers/registry.js";

const destination = new URL("../docs/providers/README.md", import.meta.url);
const document = readFileSync(destination, "utf8").replaceAll("\r\n", "\n");
const tablePattern = /(?<=<!-- BEGIN PROVIDER TABLE -->\n\n)[\s\S]*?(?=\n\n<!-- END PROVIDER TABLE -->)/;
const existingTable = tablePattern.exec(document)?.[0];
if (existingTable === undefined) throw new Error("Provider table markers are missing in docs/providers/README.md.");

const cells = (row) => row.slice(1, -1).split(/(?<!\\)\|/).map((value) => value.trim());
const [header, , ...existingRows] = existingTable.split("\n");
const columns = cells(header);
const accessColumn = columns.indexOf("Access");
const stockColumn = columns.indexOf("Stock");
if (accessColumn === -1 || stockColumn === -1) throw new Error("The provider table needs Access and Stock columns.");

// These two storefront observations are maintained in the directory alongside the provider guides.
const observations = new Map(existingRows.map((row) => {
  const values = cells(row);
  return [values[0].slice(1, -1), { access: values[accessColumn], stock: values[stockColumn] }];
}));

const cell = (value) => value.replaceAll("|", "\\|");
const kinds = { distributor: "Distributor", "maker-shop": "Maker shop", marketplace: "Marketplace", aggregator: "Aggregator" };
const accessLabels = { "official-api": "Official API", "public-endpoints": "Public endpoints", scrape: "Storefront pages" };

const rows = PROVIDERS.map(({ meta }) => {
  const storefronts = meta.storefronts.map(({ country, currency }) => `${country} (${currency})`).join(", ");
  const capabilities = Object.entries(meta.capabilities)
    .map(([name, status]) => `\`${name}\`${status === "planned" ? " (planned)" : ""}`)
    .join(", ");
  const configuration = meta.env.map(({ name }) => `\`${name}\``).join(", ");
  const guide = `[Guide](${meta.docs.replace(/^docs\/providers\//, "")})`;
  const observation = observations.get(meta.id);
  return [
    `\`${meta.id}\``,
    `[${cell(meta.name)}](${meta.homepage})`,
    kinds[meta.kind],
    cell(meta.platform ?? "Own software"),
    storefronts,
    observation?.access || accessLabels[meta.access],
    observation?.stock || "See guide",
    capabilities || "None",
    configuration || "None",
    guide,
  ];
});

const tableColumns = ["Id", "Provider", "Kind", "Platform", "Storefronts", "Access", "Stock", "Capabilities", "Configuration variables", "Guide"];
const table = [
  tableColumns,
  tableColumns.map(() => "---"),
  ...rows,
].map((row) => `| ${row.join(" | ")} |`).join("\n");

if (process.argv.includes("--check")) {
  if (existingTable !== table) {
    console.error("docs/providers/README.md is out of date. Run pnpm providers:docs and commit the result.");
    process.exitCode = 1;
  }
} else {
  writeFileSync(destination, document.replace(tablePattern, () => table));
}
