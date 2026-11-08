import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PROVIDERS } from "../providers/registry.js";

const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");

/** The number on a shields.io badge, e.g. providers-30 in https://img.shields.io/badge/providers-30-2ea44f */
const badge = (label: string): number | null => {
  const encoded = label.replace(/ /g, "%20");
  const match = new RegExp(`img\\.shields\\.io/badge/${encoded}-(\\d+)-`).exec(readme);
  return match ? Number(match[1]) : null;
};

const kindCount = (kind: string) => PROVIDERS.filter((module) => module.meta.kind === kind).length;

describe("README", () => {
  it("has badges whose numbers match the registry", () => {
    const platforms = readdirSync(new URL("../platforms/", import.meta.url), { withFileTypes: true }).filter((entry) =>
      entry.isDirectory()
    ).length;
    const expected: Record<string, number> = {
      providers: PROVIDERS.length,
      distributors: kindCount("distributor"),
      "maker shops": kindCount("maker-shop"),
      marketplaces: kindCount("marketplace"),
      "platform adapters": platforms,
      countries: new Set(PROVIDERS.map((module) => module.meta.shipping.warehouseCountry)).size,
    };
    for (const [label, count] of Object.entries(expected)) {
      assert.equal(
        badge(label),
        count,
        `README badge "${label}" should say ${count}: https://img.shields.io/badge/${label.replace(/ /g, "%20")}-${count}-...`
      );
    }
  });

  it("lists every provider in the Supported table, and nothing else", () => {
    const section = readme.slice(readme.indexOf("### Supported"), readme.indexOf("### Coming"));
    const ids = [...section.matchAll(/^\| `([a-z0-9-]+)` \|/gm)].map((match) => match[1]);
    assert.deepEqual([...ids].sort(), PROVIDERS.map((module) => module.meta.id).sort());
    for (const module of PROVIDERS) {
      assert.ok(section.includes(`(${module.meta.docs})`), `README row for ${module.meta.id} should link ${module.meta.docs}`);
    }
  });
});
