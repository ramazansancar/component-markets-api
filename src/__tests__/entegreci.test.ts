import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { entegreciProvider } from "@/providers/entegreci/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const page = (file: string) => readFileSync(new URL(`./fixtures/woocommerce/entegreci-${file}.html`, import.meta.url), "utf8");

const shop = (...files: string[]) => {
  const { impl, calls } = fakeFetch(...files.map((file) => () => new Response(page(file))));
  return { provider: entegreciProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {} }), calls };
};

describe("Entegreci catalogue", () => {
  it("reads the displayed stock, VAT-inclusive price, part numbers and quote-only products", async () => {
    const { provider, calls } = shop("catalog-lm358");
    const { offers, warnings } = await provider.search("lm358", { limit: 2 });

    assert.deepEqual(warnings, []);
    assert.equal(calls.length, 1);
    for (const offer of offers) OfferSchema.parse(offer);
    const [local, quoted] = offers;
    assert.equal(local?.stock, 178);
    assert.equal(local?.sku, "EE00986");
    assert.equal(local?.mpn, "LM358DR");
    assert.equal(local?.manufacturer, "Texas Instruments");
    assert.equal(local?.priceBreaks[0]?.unitPriceIncVat, 42.2083);
    assert.equal(local?.datasheetUrl, "http://www.ti.com/lit/ds/symlink/lm358.pdf");
    assert.equal(quoted?.stock, 0);
    assert.equal(quoted?.extra.priceOnRequest, true);
    assert.deepEqual(quoted?.priceBreaks, []);
  });

  it("follows result pages and category links for a search that starts at a category overview", async () => {
    const paged = shop("catalog-lm358", "catalog-lm358-page2");
    const result = await paged.provider.search("lm358", { limit: 3 });
    assert.deepEqual(result.warnings, []);
    assert.equal(result.offers.at(-1)?.mpn, "LM358N");
    assert.equal(result.offers.at(-1)?.stock, 0);
    assert.match(paged.calls[1]!.url, /\/page\/2\/\?ara=lm358$/);

    const grouped = shop("search-arduino", "catalog-arduino-leaf");
    const boards = await grouped.provider.search("arduino", { limit: 1 });
    assert.deepEqual(boards.warnings, []);
    assert.equal(boards.offers[0]?.description, "Arduino Nano Sensor Shield");
    assert.match(grouped.calls[1]!.url, /gelistirme-kartlari-harici-kartlar\/\?ara=arduino$/);
  });

  it("reads quantity breaks on both the catalogue and details page", async () => {
    const { provider } = shop("catalog-ds1339", "product-sourced");
    const answer = await provider.search("ds1339", { limit: 2 });
    assert.deepEqual(answer.warnings, []);
    const offer = answer.offers[1]!;
    assert.equal(offer.stock, 0);
    assert.match(String(offer.extra.stockNote), /2-3 hafta/);
    assert.equal(offer.priceBreaks.at(-1)?.quantity, 1000);
    assert.equal(offer.priceBreaks.at(-1)?.unitPriceIncVat, 308.8858);

    const detail = await provider.getProduct!(offer.url);
    ProductDetailsSchema.parse(detail.product);
    assert.deepEqual(detail.warnings, []);
    assert.equal(detail.product.mpn, "DS1339C-33#T&R");
    assert.match(detail.product.datasheetUrl!, /\/DS1339\.pdf$/);
    assert.deepEqual(detail.product.priceBreaks, offer.priceBreaks);
    assert.ok(detail.product.specs.length > 0);
  });

  it("accepts an explicit empty search response", async () => {
    const { provider } = shop("search-empty");
    assert.deepEqual(await provider.search("cma-no-results-9b41", { limit: 5 }), { offers: [], warnings: [] });
  });
});
