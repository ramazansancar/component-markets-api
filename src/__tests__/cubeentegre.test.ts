import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { tuncenerjiProvider } from "@/providers/tuncenerji/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const page = (name: string) => readFileSync(new URL(`./fixtures/cubeentegre/${name}.html`, import.meta.url), "utf8");
const shopWith = (...pages: string[]) => {
  const { impl, calls } = fakeFetch(...pages.map((body) => () => new Response(body)));
  return { provider: tuncenerjiProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} }), calls };
};

describe("Cube Entegre platform", () => {
  it("reads Tunç Enerji's relative product links, stock codes and TL prices across pages", async () => {
    const { provider, calls } = shopWith(page("inverter"), page("page2"));
    const answer = await provider.search("inverter", { limit: 5 });
    assert.equal(provider.meta.platform, "Cube Entegre");
    assert.deepEqual(
      calls.map((c) => c.url),
      ["https://tuncenerji.com/arama?k=inverter", "https://tuncenerji.com/arama?k=inverter&sayfa=2"]
    );
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 2);
    const first = OfferSchema.parse(answer.offers[0]);
    assert.equal(first.sku, "INV-TT-TF-M125K");
    assert.equal(first.extra.category, "Hibrit İnverterler");
    assert.equal(first.extra.inStock, true);
    assert.equal(first.stock, null);
    assert.equal(first.url, "https://tuncenerji.com/tommatech-trio-hybrid-maxi-serisi-uc-faz-hv-125kw-hibrit-inverter");
    assert.deepEqual(first.priceBreaks, [{ quantity: 1, unitPrice: 822280, currency: "TRY", unitPriceExVat: null, unitPriceIncVat: null }]);
    assert.equal(answer.offers[1]!.priceBreaks[0]?.unitPrice, 47176);
  });

  it("ranks later pages before applying the limit and stops on a repeated page", async () => {
    const html = page("inverter").replace("inverter&amp;", "prox&amp;");
    const { provider } = shopWith(html, page("page2"));
    assert.equal((await provider.search("prox", { limit: 1 })).offers[0]?.sku, "OFG-TT-PROX-8.0K-48MF");
    const repeated = shopWith(html, html);
    assert.equal((await repeated.provider.search("prox", { limit: 5 })).offers.length, 1);
    assert.equal(repeated.calls.length, 2);
  });

  it("distinguishes an explicit empty result from a broken page and rejects a different next search", async () => {
    assert.deepEqual(await shopWith(page("empty")).provider.search("missing", { limit: 5 }), { offers: [], warnings: [] });
    for (const html of [
      "<html></html>",
      page("inverter").replace("/arama?", "https://example.org/arama?"),
      page("inverter").replace("sayfa=2", "sayfa=3"),
      page("inverter").replace("k=inverter", "k=panel"),
    ]) {
      const { provider, calls } = shopWith(html);
      await assert.rejects(provider.search("inverter", { limit: 5 }), { code: "provider_schema_changed" });
      assert.equal(calls.length, 1);
    }
  });

  it("leaves out malformed cards and allows an empty price only for sold-out products", async () => {
    const html = page("page2");
    for (const changed of [
      html.replace("47.176,00 TL", ""),
      html.replace("47.176,00 TL", "USD 1"),
      html.replace('href="/tommatech', 'href="//outside.example/tommatech'),
    ]) {
      const result = await shopWith(changed).provider.search("inverter", { limit: 5 });
      assert.equal(result.warnings[0]?.skipped, 1);
      assert.deepEqual(result.offers, []);
    }
    const unavailable = html.replace("47.176,00 TL", "").replace('tk-stok">Stokta', 'tk-stok yok">Tükendi');
    const result = await shopWith(unavailable).provider.search("inverter", { limit: 5 });
    assert.deepEqual(result.warnings, []);
    assert.equal(result.offers[0]?.stock, 0);
    assert.deepEqual(result.offers[0]?.priceBreaks, []);
  });

  it("uses the description tab and the product's structured data", async () => {
    const { provider } = shopWith(page("product"));
    const { product } = await provider.getProduct!(
      "https://tuncenerji.com/tommatech-trio-hybrid-maxi-serisi-uc-faz-hv-125kw-hibrit-inverter"
    );
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "INV-TT-TF-M125K");
    assert.equal(product.manufacturer, "TommaTech");
    assert.match(product.description!, /125 kW Trifaze/);
  });
});
