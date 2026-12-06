import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { komponentstoreProvider } from "@/providers/komponentstore/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const page = (name: string) => readFileSync(new URL(`./fixtures/komponentstore/${name}.html`, import.meta.url), "utf8");
const shop = (...pages: string[]) => {
  const { impl, calls } = fakeFetch(...pages.map((name) => () => new Response(page(name))));
  return { provider: komponentstoreProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} }), calls };
};

describe("Komponent Store catalogue", () => {
  it("uses the price including VAT in search and both prices stated on the product page", async () => {
    const { provider } = shop("sensor", "product");
    const result = await provider.search("sensör", { limit: 5 });
    const [offer] = result.offers;
    OfferSchema.parse(offer);
    assert.deepEqual(result.warnings, []);
    assert.equal(offer?.stock, null);
    assert.equal(offer?.extra.inStock, true);
    assert.equal(offer?.priceBreaks[0]?.unitPriceIncVat, 183.24);

    const detail = await provider.getProduct!(offer!.url);
    ProductDetailsSchema.parse(detail.product);
    assert.equal(detail.product.sku, "9BEPZBXAF6");
    assert.match(detail.product.description!, /pulse-oksimetre/);
    assert.equal(detail.product.priceBreaks[0]?.unitPriceExVat, 152.7);
  });

  it("keeps an exact product with no displayed price and distinguishes sold out from an unknown count", async () => {
    const { provider } = shop("2n2222");
    const { offers, warnings } = await provider.search("2N2222", { limit: 5 });
    assert.deepEqual(warnings, []);
    const [unpriced] = offers;
    assert.equal(unpriced?.description, "2N2222");
    assert.equal(unpriced?.extra.priceNotShown, true);
    assert.equal(unpriced?.stock, 0);
    assert.deepEqual(unpriced?.priceBreaks, []);
  });

  it("follows the catalogue pager and reads the explicit empty result state", async () => {
    const { provider, calls } = shop("lm358", "lm358-next", "empty");
    const { offers, warnings } = await provider.search("lm358", { limit: 2 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 2);
    assert.match(calls[1]!.url, /\/arama\?page=2&q=lm358/);
    assert.deepEqual(await provider.search("cma-no-results-9b41", { limit: 2 }), { offers: [], warnings: [] });
  });
});
