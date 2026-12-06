import { readFileSync, writeFileSync } from "node:fs";
import { PROVIDERS } from "../src/providers/registry.js";

const destination = new URL("../docs/providers.md", import.meta.url);
const cell = (value) => value.replaceAll("|", "\\|");

const rows = PROVIDERS.map(({ meta }) => {
  const storefronts = meta.storefronts.map(({ country, currency }) => `${country} (${currency})`).join(", ");
  const capabilities = Object.entries(meta.capabilities)
    .map(([name, status]) => `\`${name}\`${status === "planned" ? " (planned)" : ""}`)
    .join(", ");
  const configuration = meta.env.map(({ name }) => `\`${name}\``).join(", ");
  const guide = `[Guide](${meta.docs.replace(/^docs\//, "")})`;
  return `| \`${meta.id}\` | ${cell(meta.name)} | ${cell(meta.platform ?? "Own software")} | ${storefronts} | ${capabilities} | ${configuration || "None"} | ${guide} |`;
});

const document = [
  "# Provider capabilities",
  "",
  "Generated from the provider registry. Run `pnpm providers:docs` to regenerate this table.",
  "",
  "| ID | Provider | Platform | Storefronts | Capabilities | Configuration variables | Details |",
  "| --- | --- | --- | --- | --- | --- | --- |",
  ...rows,
  "",
].join("\n");

if (process.argv.includes("--check")) {
  if (readFileSync(destination, "utf8").replaceAll("\r\n", "\n") !== document) {
    console.error("docs/providers.md is out of date. Run pnpm providers:docs and commit the result.");
    process.exitCode = 1;
  }
} else {
  writeFileSync(destination, document);
}
