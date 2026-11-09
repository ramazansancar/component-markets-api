import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { turkiyesolarmarketProvider } from "@/providers/turkiyesolarmarket/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-10T10:00:00.000Z");
const file = (name: string) => readFileSync(new URL(`./fixtures/turkiyesolarmarket/${name}`, import.meta.url), "utf8");

const LIST = file("search-kablo.json");

const shopAnswering = (list: string, pages: Record<string, string>) => {
  const answer = (url: string) => {
    if (url.includes("count=")) return new Response(list, { headers: { "content-type": "application/json; charset=utf-8" } });
    const page = /[?&]page=(\d+)/.exec(url)?.[1] ?? "1";
    return new Response(pages[page] ?? "", { headers: { "content-type": "text/html; charset=utf-8" } });
  };
  const { impl, calls } = fakeFetch(answer, answer, answer, answer);
  return {
    provider: turkiyesolarmarketProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

const standardShop = () => shopAnswering(LIST, { "1": file("cards-kablo-1.html"), "2": file("cards-kablo-2.html") });

describe("Türkiye Solar Market", () => {
  it("asks for the JSON list, then reads the prices from the cards", async () => {
    const { provider, calls } = standardShop();
    const answer = await provider.search("kablo", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.turkiyesolarmarket.com.tr/arama/ara?count=500&key=kablo");
    assert.equal(new Headers(calls[0]!.init.headers).get("x-requested-with"), "XMLHttpRequest");
    assert.equal(calls[1]!.url, "https://www.turkiyesolarmarket.com.tr/arama/ara?key=kablo");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 10);
    for (const offer of answer.offers) OfferSchema.parse(offer);
  });

  it("gives the card's price without VAT, not the list's sort key", async () => {
    const { provider } = standardShop();
    const { offers } = await provider.search("Interface MK3-USB", { limit: 1 });
    // The list's sort key for this product is 4635.618, which already has VAT in it.
    assert.equal(offers[0]!.priceBreaks[0]!.unitPriceExVat, 3863.02);
    assert.equal(offers[0]!.priceBreaks[0]!.unitPriceIncVat, 4635.624);
    assert.equal(offers[0]!.mpn, "ASS030140000");
    assert.equal(offers[0]!.vat.source, "standard-rate");
  });

  it("walks to a later page for a price, and stops when it has them", async () => {
    const { provider, calls } = standardShop();
    const { offers } = await provider.search("Fronius Smart Meter IP", { limit: 1 });
    assert.equal(offers[0]!.priceBreaks[0]!.unitPriceExVat, 19993.05);
    assert.equal(offers[0]!.stock, 33);
    assert.equal(calls.length, 3);
    assert.equal(calls[2]!.url, "https://www.turkiyesolarmarket.com.tr/arama/ara?page=2&key=Fronius+Smart+Meter+IP");
  });

  it("leaves a price it did not reach to get_product, and says nothing is wrong", async () => {
    const { provider } = shopAnswering(LIST, { "1": file("cards-kablo-1.html"), "2": file("cards-kablo-1.html") });
    const { offers, warnings } = await provider.search("Fronius Smart Meter IP", { limit: 1 });
    assert.deepEqual(offers[0]!.priceBreaks, []);
    assert.equal(offers[0]!.extra.priceOnRequest, undefined);
    assert.deepEqual(warnings, []);
  });

  it("does not take round thousands for a count, and keeps other stock", async () => {
    const { provider } = standardShop();
    const { offers } = await provider.search("kablo", { limit: 40 });
    const nexans = offers.find((offer) => offer.description?.startsWith("Nexans FotoVoltaik"))!;
    assert.equal(nexans.stock, null);
    assert.equal(nexans.extra.inStock, true);
    assert.ok(offers.some((offer) => offer.stock === 33));
  });

  it("marks a zero price as sold by quote, and a name in the code field as no code", async () => {
    const list = JSON.parse(LIST) as { SefUrl: string; StokKodu: string }[];
    const charger = list.find((product) => product.SefUrl.includes("osarj-dc-30-kw"))!;
    const { provider } = shopAnswering(JSON.stringify([{ ...charger, StokKodu: "OSARJ DC 30 KW" }]), { "1": file("cards-kablo-1.html") });
    const { offers } = await provider.search("osarj", { limit: 5 });
    assert.deepEqual(offers[0]!.priceBreaks, []);
    assert.equal(offers[0]!.extra.priceOnRequest, true);
    assert.equal(offers[0]!.sku, null);
    assert.equal(offers[0]!.mpn, null);
  });

  it("keeps the sales unit when it is not a single piece", async () => {
    const { provider } = standardShop();
    const { offers } = await provider.search("kablo", { limit: 40 });
    assert.ok(offers.some((offer) => offer.extra.salesUnit === "Makara (1.000 Metre)"));
  });

  it("reads no card page for products out of stock", async () => {
    const [first] = JSON.parse(LIST) as object[];
    const { provider, calls } = shopAnswering(JSON.stringify([{ ...first, Stok: 0 }]), {});
    const { offers } = await provider.search("anything", { limit: 5 });
    assert.equal(calls.length, 1);
    assert.equal(offers[0]!.stock, 0);
    assert.deepEqual(offers[0]!.priceBreaks, []);
  });

  it("takes a card that says out of stock as having no price", async () => {
    const [first] = JSON.parse(LIST) as { SefUrl: string }[];
    const card = `<div class="box-product"><div class="box-product-inner"><a class="title" href="/urunler/${first!.SefUrl}">Ad</a><div class="out-of-stock">Stokta yok</div></div></div>`;
    const { provider } = shopAnswering(JSON.stringify([first]), { "1": card });
    const { offers, warnings } = await provider.search("kablo", { limit: 5 });
    assert.deepEqual(warnings, []);
    assert.deepEqual(offers[0]!.priceBreaks, []);
  });

  it("finds nothing when the list is empty, without reading a page", async () => {
    const { provider, calls } = shopAnswering("[]", {});
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
    assert.equal(calls.length, 1);
  });

  it("calls a list that is not a list a format change", async () => {
    const { provider } = shopAnswering('{"sonuc":[]}', {});
    await assert.rejects(provider.search("kablo", { limit: 5 }), (error: { subject?: string }) => error.subject === "search list");
  });

  it("calls a page without cards a format change", async () => {
    const { provider } = shopAnswering(LIST, { "1": "<html><body>yeni tasarım</body></html>" });
    await assert.rejects(provider.search("kablo", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns when the VAT label beside a price changes", async () => {
    const { provider } = shopAnswering(LIST, { "1": file("cards-kablo-1.html").replaceAll("+ KDV", "KDV Dahil"), "2": "" });
    const { warnings } = await provider.search("kablo", { limit: 5 });
    assert.deepEqual(warnings[0]!.issues.at(0), '[].vatLabel: expected "+ KDV" beside the price');
  });

  it("get_product: description, specs, price with VAT, price in euros", async () => {
    const { impl } = fakeFetch(() => new Response(file("product-gx.html"), { headers: { "content-type": "text/html; charset=utf-8" } }));
    const provider = turkiyesolarmarketProvider.create({
      http: new HttpClient({ fetch: impl, sleep: noSleep }),
      credentials: {},
      now: NOW,
    });
    const { product } = await provider.getProduct!(
      "https://www.turkiyesolarmarket.com.tr/urunler/solar-malzemeler/victron-color-control-gx"
    );
    ProductDetailsSchema.parse(product);
    assert.equal(product.mpn, "BPP010300100R");
    assert.equal(product.manufacturer, "Victron");
    assert.match(product.description!, /Renk Kontrolü/);
    assert.deepEqual(product.specs[0], { name: "Ekran", value: "Dokunmatik" });
    assert.equal(product.priceBreaks[0]!.unitPriceIncVat, 33816.239);
    assert.deepEqual(product.otherCurrencyPrices, [{ amount: 488.39166666666665, currency: "EUR", vat: "excluded", listAmount: null }]);
    assert.equal(product.extra.inStock, true);
    assert.equal(product.extra.stockText, "STOK SORUNUZ");
  });

  it("get_product: the shop's own TSM- code is not a part number", async () => {
    const page = file("product-gx.html").replaceAll("BPP010300100R", "TSM-1279");
    const { impl } = fakeFetch(() => new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } }));
    const provider = turkiyesolarmarketProvider.create({
      http: new HttpClient({ fetch: impl, sleep: noSleep }),
      credentials: {},
      now: NOW,
    });
    const { product } = await provider.getProduct!("https://www.turkiyesolarmarket.com.tr/urunler/a/b");
    assert.equal(product.mpn, null);
    assert.equal(product.sku, null);
  });

  it("get_product: a page without the product's data is a format change", async () => {
    const { impl } = fakeFetch(() => new Response("<html></html>", { headers: { "content-type": "text/html" } }));
    const provider = turkiyesolarmarketProvider.create({
      http: new HttpClient({ fetch: impl, sleep: noSleep }),
      credentials: {},
      now: NOW,
    });
    await assert.rejects(
      provider.getProduct!("https://www.turkiyesolarmarket.com.tr/urunler/a/b"),
      (error: { subject?: string }) => error.subject === "product page"
    );
  });
});
