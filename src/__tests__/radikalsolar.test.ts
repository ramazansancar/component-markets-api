import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { flightPayload, flightValue } from "../core/next-flight.js";
import { HttpClient } from "../core/http.js";
import { radikalsolarProvider } from "../providers/radikalsolar/index.js";
import { OfferSchema, ProductDetailsSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/radikalsolar/${name}`, import.meta.url), "utf8");
const PRODUCT = "https://market.radikalsolar.com/urun/electrozirve-mc2420-20a-mppt-solar-charge-controller-12-24v-ekransiz-elz-1411001";

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: radikalsolarProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Next.js flight data", () => {
  it("joins a page's pushed strings and reads a value from them", () => {
    const html = `<script>self.__next_f.push([1,"0:{\\"a\\":1,"])</script><script>self.__next_f.push([1,"\\"items\\":[{\\"x\\":\\"]}\\"}]}"])</script>`;
    const payload = flightPayload(html);
    assert.equal(payload, '0:{"a":1,"items":[{"x":"]}"}]}');
    assert.deepEqual(flightValue(payload, "items"), [{ x: "]}" }]);
    assert.equal(flightValue(payload, "missing"), null);
  });
});

describe("Radikal Solar", () => {
  it("reads the search page's products: dollar price with VAT from the shop, stock, code, brand", async () => {
    const { provider, calls } = shopWith(page("search-mppt.html"));
    const answer = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://market.radikalsolar.com/arama?q=mppt");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const charger = answer.offers.find((offer) => offer.sku === "ELZ-1411001")!;
    assert.equal(charger.url, PRODUCT);
    assert.equal(charger.manufacturer, "Electrozirve");
    assert.deepEqual(charger.priceBreaks, [
      { quantity: 1, unitPrice: 81.25, unitPriceExVat: 67.708333, unitPriceIncVat: 81.25, currency: "USD" },
    ]);
    assert.deepEqual(charger.vat, { rate: 20, source: "provider" });
    assert.equal(charger.stock, 0);
    assert.equal(charger.extra.inStock, false);
    assert.equal(charger.extra.category, "MPPT Şarj Kontrol Cihazları");
  });

  it("says nothing about stock where the product leaves it out", async () => {
    const { provider } = shopWith(page("search-mppt.html").replace(',\\"inStock\\":false}', "}"));
    const { offers } = await provider.search("mppt", { limit: 10 });
    assert.ok(offers.some((offer) => offer.stock === null && offer.extra.inStock === undefined));
  });

  it("finds nothing on a page without a product list", async () => {
    const { provider } = shopWith(
      '<script>self.__next_f.push([1,"0:[\\"$\\",\\"p\\",null,{\\"children\\":\\"Ürün bulunamadı.\\"}]"])</script>'
    );
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page without its data a format change", async () => {
    const { provider } = shopWith("<html><body>yeni</body></html>");
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns when a product's pricing changes shape", async () => {
    const { provider } = shopWith(page("search-mppt.html").replace('\\"sellingPrice\\":81.25', '\\"fiyat\\":81.25'));
    const answer = await provider.search("mppt", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.subject, "product");
  });

  it("get_product: the technical table from the product page's schema.org data", async () => {
    const { provider } = shopWith(page("product-mc2420.html"));
    const { product } = await provider.getProduct!(PRODUCT);
    ProductDetailsSchema.parse(product);
    assert.equal(product.specs.find((spec) => spec.name === "Şarj akımı")?.value, "20 A");
    assert.equal(product.sku, "ELZ-1411001");
  });
});
