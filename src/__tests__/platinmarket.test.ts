import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { deneystoreProvider } from "@/providers/deneystore/index.js";
import { domirobotProvider } from "@/providers/domirobot/index.js";
import { enerjipaneliProvider } from "@/providers/enerjipaneli/index.js";
import { komponentciProvider } from "@/providers/komponentci/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/platinmarket/${name}`, import.meta.url), "utf8");

const shopWith = (module: ProviderModule, html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("PlatinMarket platform", () => {
  it("reads Komponentci's search cards: TL price with VAT, the product's own USD price beside it", async () => {
    const { provider, calls } = shopWith(komponentciProvider, page("komponentci-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.komponentci.net/arama?tip=1&kat=0&word=arduino");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [moto] = answer.offers;
    assert.equal(moto!.description, "ArduMoto Arduino Motor Sürücü - Arduino Motor Shield");
    assert.equal(moto!.url, "https://www.komponentci.net/ardumoto-arduino-motor-surucu-arduino-motor-shield-pmu46490");
    assert.deepEqual(moto!.priceBreaks, [
      { quantity: 1, unitPrice: 790.16, unitPriceExVat: 658.466667, unitPriceIncVat: 790.16, currency: "TRY" },
    ]);
    assert.deepEqual(moto!.otherCurrencyPrices, [{ amount: 13.09, currency: "USD", vat: "excluded", listAmount: null }]);
    assert.equal(moto!.stock, null);
    assert.equal(moto!.extra.inStock, true);
    assert.equal(moto!.extra.sameDayShipping, undefined);
    assert.equal(answer.offers[1]!.extra.sameDayShipping, true);
  });

  it("keeps the price before a discount and the low-stock badge (Domirobot)", async () => {
    const { provider } = shopWith(domirobotProvider, page("domirobot-search-arduino.html"));
    const [redboard] = (await provider.search("arduino", { limit: 10 })).offers;
    assert.equal(redboard!.priceBreaks[0]!.unitPriceIncVat, 909);
    assert.equal(redboard!.otherCurrencyPrices![0]!.listAmount, 18.48);
    assert.equal(redboard!.extra.lowStock, true);
  });

  it("reads Enerji Paneli's other theme: TL prices with VAT only", async () => {
    const { provider } = shopWith(enerjipaneliProvider, page("enerjipaneli-search-aku.html"));
    const answer = await provider.search("akü", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 5);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [battery] = answer.offers;
    assert.equal(battery!.description, "12.8 V Volt 100 Ah Amper 1280 Wh Lityum Batarya Lifepo4 Lityum Akü");
    assert.equal(battery!.url, "https://www.enerjipaneli.com/128-v-volt-100-ah-amper-1280-wh-lityum-batarya-lifepo4-lityum-aku-pmu280");
    assert.equal(battery!.priceBreaks[0]!.unitPriceIncVat, 17350.2);
    assert.deepEqual(battery!.extra.listPriceWithVat, { amount: 20655, currency: "TRY" });
    assert.equal(battery!.otherCurrencyPrices, undefined);
    assert.equal(battery!.extra.inStock, true);
    assert.equal(battery!.extra.productId, "280");

    assert.equal(answer.offers[3]!.extra.freeShipping, true);

    const soldOut = answer.offers[4]!;
    assert.equal(soldOut.description, "Tommatech 430 Wp Topcon Hulf Cut Multi Busbar Güneş Paneli 430 W Watt Solar Panel");
    assert.equal(soldOut.stock, 0);
    assert.equal(soldOut.extra.inStock, false);
    assert.equal(soldOut.extra.priceNotShown, true);
    assert.equal(soldOut.priceBreaks[0]!.unitPriceIncVat, 7650);
    assert.equal(battery!.extra.priceNotShown, undefined);
  });

  it("finds nothing on a page with no results", async () => {
    const { provider } = shopWith(komponentciProvider, page("komponentci-search-empty.html"));
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("reads a thousands separator in prices", async () => {
    const html = page("komponentci-search-arduino.html").replace("790,16&nbsp;<span>TL</span>", "1.790,16&nbsp;<span>TL</span>");
    const { provider } = shopWith(komponentciProvider, html);
    const [moto] = (await provider.search("arduino", { limit: 1 })).offers;
    assert.equal(moto!.priceBreaks[0]!.unitPriceIncVat, 1790.16);
  });

  it("does not take a discount badge beside the old price for part of it (Deneystore)", async () => {
    const html = page("domirobot-search-arduino.html").replace(
      /<strike>[\s\S]*?<\/strike>/,
      '<span>20,00&nbsp;USD + KDV</span> <div class="indirimli_urun">-%25'
    );
    const { provider } = shopWith(domirobotProvider, html);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers[0]!.otherCurrencyPrices![0]!.listAmount, 20);
  });

  it("reads a card sold by quote, without a price, as price on request and not sold out (Deneystore)", async () => {
    const { provider } = shopWith(deneystoreProvider, page("deneystore-search-raspberry-pi-4.html"));
    const answer = await provider.search("raspberry pi 4", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const quote = answer.offers.find((offer) => offer.url.endsWith("-pmu4465"))!;
    assert.match(quote.description!, /^GY-302 BH1750/);
    assert.deepEqual(quote.priceBreaks, []);
    assert.equal(quote.extra.priceOnRequest, true);
    assert.equal(quote.stock, null);
    assert.equal(quote.extra.inStock, undefined, "a quote says nothing about stock");

    const soldOut = answer.offers.find((offer) => offer.url.endsWith("-pmu2843"))!;
    assert.equal(soldOut.stock, 0);
    assert.equal(soldOut.extra.inStock, false);
    assert.equal(soldOut.extra.priceOnRequest, undefined);
  });

  it("reads price on request in the default theme too (Domirobot)", async () => {
    const { provider } = shopWith(domirobotProvider, page("domirobot-search-sicaklik-sensoru.html"));
    const answer = await provider.search("sıcaklık sensörü", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    const quote = answer.offers.find((offer) => offer.url.endsWith("-pmu6957"))!;
    assert.match(quote.description!, /NTC Sıcaklık Sensörü/);
    assert.equal(quote.extra.priceOnRequest, true);
    assert.deepEqual(quote.priceBreaks, []);
    assert.deepEqual(quote.otherCurrencyPrices ?? [], []);
  });

  it("reads a price with a label before it (SolarFırsat)", async () => {
    const html = page("enerjipaneli-search-aku.html").replace("<span>17.350,20&nbsp;TL</span>", "<span>KDV Dahil 17.350,20&nbsp;TL</span>");
    const { provider } = shopWith(enerjipaneliProvider, html);
    const answer = await provider.search("akü", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers[0]!.priceBreaks[0]!.unitPriceIncVat, 17350.2);
  });

  it("skips a card whose price is no longer where it was and warns", async () => {
    const html = page("komponentci-search-arduino.html").replace('<div class="urun_kdvdahil_fiyati">', '<div class="fiyat_yeni">');
    const { provider } = shopWith(komponentciProvider, html);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.equal(answer.warnings[0]!.subject, "search result card");
    assert.deepEqual(answer.warnings[0]!.issues, ["[].priceWithVat: expected a price on a card not marked out of stock"]);
  });

  it("calls a page without the result list a format change", async () => {
    const { provider } = shopWith(komponentciProvider, "<html><body>yeni tema</body></html>");
    await assert.rejects(provider.search("arduino", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });
});
