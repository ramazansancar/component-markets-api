import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { matchPaths, radikalsolarProvider } from "../providers/radikalsolar/index.js";
import { OfferSchema, ProductDetailsSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/radikalsolar/${name}`, import.meta.url), "utf8");
const PRODUCT = "/urun/electrozirve-mc2420-20a-mppt-solar-charge-controller-12-24v-ekransiz-elz-1411001";

const sitemap = (paths: string[]) =>
  `<?xml version="1.0"?><urlset>${["/", "/kategori/inverter", ...paths].map((path) => `<url><loc>https://market.radikalsolar.com${path}</loc></url>`).join("")}</urlset>`;

const shopWith = (...bodies: string[]) => {
  const { impl, calls } = fakeFetch(
    ...bodies.map((body) => () => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } }))
  );
  return {
    provider: radikalsolarProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Radikal Solar", () => {
  it("matches a query against the sitemap's product addresses", () => {
    const paths = [PRODUCT, "/urun/tommatech-3kw-inverter", "/urun/electrozirve-mc2430-30a-mppt-solar-charge-controller"];
    assert.deepEqual(matchPaths("mppt 20a", paths), [PRODUCT]);
    assert.deepEqual(matchPaths("MPPT", paths), [PRODUCT, "/urun/electrozirve-mc2430-30a-mppt-solar-charge-controller"]);
    assert.deepEqual(matchPaths("elz-1411001", paths), [PRODUCT]);
    assert.deepEqual(matchPaths("zzqqxx", paths), []);
  });

  it("reads the matching product pages: price with VAT, stock, code and brand", async () => {
    const { provider, calls } = shopWith(sitemap([PRODUCT, "/urun/tommatech-3kw-inverter"]), page("product-mc2420.html"));
    const answer = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://market.radikalsolar.com/sitemap.xml");
    assert.equal(calls[1]!.url, `https://market.radikalsolar.com${PRODUCT}`);
    assert.equal(calls.length, 2, "only matching products are read");
    assert.deepEqual(answer.warnings, []);
    const [offer] = answer.offers;
    OfferSchema.parse(offer);
    assert.equal(offer!.sku, "ELZ-1411001");
    assert.equal(offer!.manufacturer, "Electrozirve");
    assert.deepEqual(offer!.priceBreaks, [
      { quantity: 1, unitPrice: 4190.53, unitPriceExVat: 3492.108333, unitPriceIncVat: 4190.53, currency: "TRY" },
    ]);
    assert.equal(offer!.stock, 0);
    assert.equal(offer!.extra.inStock, false);
  });

  it("keeps the sitemap for a while", async () => {
    const { provider, calls } = shopWith(sitemap([PRODUCT]), page("product-mc2420.html"), page("product-mc2420.html"));
    await provider.search("mppt", { limit: 1 });
    await provider.search("mppt", { limit: 1 });
    assert.equal(calls.filter((call) => call.url.endsWith("sitemap.xml")).length, 1);
  });

  it("finds nothing without asking for a page", async () => {
    const { provider, calls } = shopWith(sitemap([PRODUCT]));
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
    assert.equal(calls.length, 1);
  });

  it("warns when a product page's data changes", async () => {
    const { provider } = shopWith(sitemap([PRODUCT]), page("product-mc2420.html").replace('"price":"4190.53"', '"fiyat":"4190.53"'));
    const answer = await provider.search("mppt", { limit: 5 });
    assert.deepEqual(answer.offers, []);
    assert.equal(answer.warnings[0]!.subject, "product page");
  });

  it("calls a sitemap without product addresses a format change", async () => {
    const { provider } = shopWith(sitemap([]));
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "sitemap");
  });

  it("get_product: the technical table from schema.org", async () => {
    const { provider } = shopWith(page("product-mc2420.html"));
    const { product } = await provider.getProduct!(`https://market.radikalsolar.com${PRODUCT}`);
    ProductDetailsSchema.parse(product);
    assert.equal(product.specs.find((spec) => spec.name === "Şarj akımı")?.value, "20 A");
    assert.equal(product.sku, "ELZ-1411001");
  });
});
