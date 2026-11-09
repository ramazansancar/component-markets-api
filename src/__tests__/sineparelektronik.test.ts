import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { sineparelektronikProvider } from "@/providers/sineparelektronik/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/sineparelektronik/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: sineparelektronikProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Sinepar Elektronik", () => {
  it("reads the cards: name, price, nothing about stock or VAT", async () => {
    const { provider, calls } = shopWith(page("search-sensor.html"));
    const answer = await provider.search("sensör", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.sineparelektronik.com/arama-sonuclari?s=sens%C3%B6r");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const proximity = answer.offers.find((offer) => offer.url.endsWith("/lj12a3-4-z-bx-npn-enduktif-yakinlik-sensoru"))!;
    assert.equal(proximity.description, "LJ12A3-4-Z/BX NPN Endüktif Yakınlık Sensörü", "the shop's leading space is not part of the name");
    assert.deepEqual(proximity.priceBreaks, [
      { quantity: 1, unitPrice: 145.75, unitPriceExVat: null, unitPriceIncVat: null, currency: "TRY" },
    ]);
    assert.equal(proximity.stock, null);
    assert.equal(proximity.extra.inStock, undefined);
    assert.deepEqual(proximity.vat, { rate: null, source: null });

    const scale = answer.offers.find((offer) => offer.url.endsWith("/50kg-agirlik-sensoru"))!;
    assert.equal(scale.priceBreaks[0]!.unitPrice, 1284.93);
    assert.deepEqual(sineparelektronikProvider.meta.terms?.freeShippingFrom, { amount: 2000, currency: "TRY" });
  });

  it("keeps the price before a discount", async () => {
    const html = page("search-sensor.html").replace(
      '<span class="product-price">145,75 ₺</span>',
      '<span class="old-price">160,00 ₺</span><span class="product-price">145,75 ₺</span>'
    );
    const { provider } = shopWith(html);
    const { offers } = await provider.search("sensör", { limit: 10 });
    assert.equal(offers.find((offer) => offer.priceBreaks[0]?.unitPrice === 145.75)!.extra.listPrice, 160);
  });

  it("warns about a price it cannot read, and keeps the other cards", async () => {
    const html = page("search-sensor.html").replace("145,75 ₺", "145.75 USD");
    const { provider } = shopWith(html);
    const answer = await provider.search("sensör", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount written like 1.234,56 ₺"]);
  });

  it("finds nothing on an empty result list, and calls a page without one a format change", async () => {
    const empty = shopWith('<aside class="col-md-9"><ul class="products-grid columns4"> </ul></aside>');
    assert.deepEqual(await empty.provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
    const other = shopWith("<html><body>yeni site</body></html>");
    await assert.rejects(other.provider.search("led", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("get_product: the stock code, the number after it kept as written, the page's stock word", async () => {
    const { provider } = shopWith(page("product-promini.html"));
    const { product } = await provider.getProduct!("https://www.sineparelektronik.com/urun/arduino-5v-16-mhz-pro-mini-atmega-328p");
    ProductDetailsSchema.parse(product);
    assert.equal(product.name, "Arduıno, 5v/16 MHz ,Pro, Mini ,ATMEGA 328P,");
    assert.equal(product.sku, "AA-A003");
    assert.equal(product.extra.stockCodeText, "AA-A003 (3)");
    assert.equal(product.extra.stockText, "Stokta Var");
    assert.equal(product.extra.inStock, true);
    assert.equal(product.priceBreaks[0]!.unitPrice, 192.1);
    assert.match(product.description!, /FTDI programlayıcısı/);
  });

  it("get_product on a page left behind: no name, no code, no price, Stok Yok", async () => {
    const { provider } = shopWith(page("product-gone.html"));
    const { product } = await provider.getProduct!("https://www.sineparelektronik.com/urun/1n4742");
    ProductDetailsSchema.parse(product);
    assert.equal(product.name, null);
    assert.equal(product.sku, null);
    assert.deepEqual(product.priceBreaks, []);
    assert.equal(product.extra.inStock, false);
  });
});
