import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "../core/http.js";
import { solarmerkeziProvider } from "../providers/solarmerkezi/index.js";
import { OfferSchema, ProductDetailsSchema } from "../providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/solarmerkezi/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: solarmerkeziProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Solar Merkezi", () => {
  it("reads each card once: model as part number, price with VAT, stock badge", async () => {
    const { provider, calls } = shopWith(page("search-mppt.html"));
    const answer = await provider.search("mppt", { limit: 20 });

    assert.equal(calls[0]!.url, "https://solarmerkezi.com/arama?q=mppt");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3, "the page draws every card twice");
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const charger = answer.offers.find((offer) => offer.mpn === "RG060.18MPMX.006")!;
    assert.equal(charger.description, "Mexxsun (MPK8) 60A MPPT 12/24/48V RG060.18MPMX.006");
    assert.equal(charger.url, "https://solarmerkezi.com/mexxsun/mpk8-60a-mppt-12-24-48v");
    assert.equal(charger.manufacturer, "Mexxsun");
    assert.deepEqual(charger.priceBreaks, [
      { quantity: 1, unitPrice: 7733.18, unitPriceExVat: 6444.316667, unitPriceIncVat: 7733.18, currency: "TRY" },
    ]);
    assert.equal(charger.extra.inStock, true);
    assert.equal(charger.stock, null);
  });

  it("gives a product sold by quote without a price, after what can be bought", async () => {
    const { provider } = shopWith(page("search-mppt.html"));
    const { offers } = await provider.search("mppt", { limit: 20 });
    const inverter = offers.find((offer) => offer.manufacturer === "Solplanet")!;
    assert.deepEqual(inverter.priceBreaks, []);
    assert.equal(inverter.extra.priceOnRequest, true);
    assert.equal(offers.at(-1), inverter);
  });

  it("finds nothing on a search page without cards", async () => {
    const { provider } = shopWith('<form role="search" action="/arama" method="get"></form><p>Sonuç yok</p>');
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page without cards or the search form a format change", async () => {
    const { provider } = shopWith("<html><body>yeni tasarım</body></html>");
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns when the VAT label beside a price changes", async () => {
    const { provider } = shopWith(page("search-mppt.html").replaceAll("KDV Dahil", "+ KDV"));
    const answer = await provider.search("mppt", { limit: 20 });
    assert.equal(answer.offers.length, 1, "only the card without a price is left");
    assert.deepEqual(answer.warnings[0]!.issues, ['[].vatLabel: expected "KDV Dahil" beside the price']);
  });

  it("get_product: description and the maker's part number", async () => {
    const { provider } = shopWith(page("product-mpk8.html"));
    const { product } = await provider.getProduct!("https://solarmerkezi.com/mexxsun/mpk8-60a-mppt-12-24-48v");
    ProductDetailsSchema.parse(product);
    assert.equal(product.mpn, "RG060.18MPMX.006");
    assert.equal(product.manufacturer, "Mexxsun");
    assert.match(product.description!, /MPPT Şarj Kontrol Cihazı/);
  });
});
