import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { jetsolarProvider } from "@/providers/jetsolar/index.js";
import { robomilProvider } from "@/providers/robomil/index.js";
import { robotronikProvider } from "@/providers/robotronik/index.js";
import { OfferSchema, ProductDetailsSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name = "jetsolar-search-mppt.html") => readFileSync(new URL(`./fixtures/softtr/${name}`, import.meta.url), "utf8");

const shopWith = (html: string, module: ProviderModule = jetsolarProvider) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("softtr platform", () => {
  it("reads Jet Solar's cards: full names, English-format prices with VAT, a product sold by quote", async () => {
    const { provider, calls } = shopWith(page());
    const answer = await provider.search("mppt", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.jetsolar.com.tr/index.php?pagename=search&q=mppt");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const inverter = answer.offers.find((offer) => offer.extra.productId === "33201")!;
    assert.equal(inverter.description, "Max 4.2 Kw Mppt Akıllı İnverter");
    assert.equal(inverter.url, "https://www.jetsolar.com.tr/max-42-kw-mppt-akilli-inverter-vm-ii-premium--42k");
    assert.deepEqual(inverter.priceBreaks, [
      { quantity: 1, unitPrice: 18500, unitPriceExVat: 15416.666667, unitPriceIncVat: 18500, currency: "TRY" },
    ]);
    assert.equal(inverter.extra.badge, "Aynı Gün Kargo");

    const victron = answer.offers.find((offer) => offer.description?.includes("SCC115085411"))!;
    assert.equal(victron.priceBreaks[0]!.unitPrice, 27849, "the alt text has the full name, the title is cut");

    const quoted = answer.offers.find((offer) => offer.extra.priceOnRequest === true)!;
    assert.deepEqual(quoted.priceBreaks, []);
    assert.equal(answer.offers.at(-1), quoted);
  });

  it("finds nothing on a page of the platform without cards", async () => {
    const { provider } = shopWith('<a href="index.php?pagename=search">Arama</a>');
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page that is not the platform's a format change", async () => {
    const { provider } = shopWith("<html><body>yeni</body></html>");
    await assert.rejects(provider.search("mppt", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns about a price it cannot read", async () => {
    const { provider } = shopWith(page().replace("18,500.00&nbsp;TL", "18.500,00 USD"));
    const answer = await provider.search("mppt", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.equal(answer.warnings[0]!.subject, "search result card");
  });

  it("keeps the price before a discount (Jet Solar)", async () => {
    const { provider } = shopWith(page("jetsolar-search-mppt-discount.html"));
    const { offers, warnings } = await provider.search("mppt", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers[0]!.priceBreaks[0]!.unitPrice, 158060.7);
    assert.equal(offers[0]!.extra.listPrice, 210747.6);
  });

  it("reads Robotronik: the sign before the amount, a sold-out badge on a card that keeps its cart button", async () => {
    const { provider, calls } = shopWith(page("robotronik-search-esp32.html"), robotronikProvider);
    const answer = await provider.search("esp32", { limit: 10 });
    assert.equal(calls[0]!.url, "https://www.robotronik.com.tr/index.php?pagename=search&q=esp32");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const relay = answer.offers.find((offer) => offer.description?.startsWith("ESP32 WiFi Bluetooth 4 Kanal"))!;
    assert.equal(relay.priceBreaks[0]!.unitPrice, 1038.68);
    assert.equal(relay.priceBreaks[0]!.unitPriceIncVat, 1038.68);
    assert.equal(relay.extra.inStock, true);
    assert.equal(relay.stock, null);

    const soldOut = answer.offers.find((offer) => offer.description?.startsWith("ESP32-C6"))!;
    assert.equal(soldOut.url, "https://www.robotronik.com.tr/esp32-c6-super-mini-wifi-ve-bluetooth-modulu-ab0044");
    assert.equal(soldOut.stock, 0);
    assert.equal(soldOut.extra.inStock, false);
    assert.equal(answer.offers.at(-1), soldOut);
    assert.deepEqual(robotronikProvider.meta.terms?.freeShippingFrom, { amount: 2000, currency: "TRY" });
  });

  it("get_product on Robotronik: the product code and the stock count", async () => {
    const { provider } = shopWith(page("robotronik-product.html"), robotronikProvider);
    const { product } = await provider.getProduct!(
      "https://www.robotronik.com.tr/esp32-wroom-cp2102-wifi-ve-bluetooth-modulu---38-pin-type-c-a0819"
    );
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "A0819");
    assert.equal(product.mpn, null, "the shop's own code, also written as mpn");
    assert.equal(product.manufacturer, null);
    assert.equal(product.extra.stock, 4);
    assert.match(product.description!, /CP2102 USB-seri/);
  });

  it("reads Robomil's column3 cards: a free-shipping badge, a discount, a sold-out badge, VAT unknown", async () => {
    const { provider, calls } = shopWith(page("robomil-search-yazici.html"), robomilProvider);
    const answer = await provider.search("yazıcı", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.robomil.com.tr/index.php?pagename=search&q=yaz%C4%B1c%C4%B1");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const combo = answer.offers.find((offer) => offer.extra.productId === "1176")!;
    assert.equal(combo.url, "https://www.robomil.com.tr/bambu-lab-a2l-combo-3d-yazici--on-siparis--rm00903");
    assert.equal(combo.extra.freeShipping, true);
    assert.equal(combo.extra.badge, undefined);
    assert.deepEqual(combo.priceBreaks, [
      { quantity: 1, unitPrice: 34121.04, unitPriceExVat: null, unitPriceIncVat: null, currency: "TRY" },
    ]);
    assert.deepEqual(combo.vat, { rate: null, source: null });

    const sparkx = answer.offers.find((offer) => offer.extra.productId === "1173")!;
    assert.equal(sparkx.priceBreaks[0]!.unitPrice, 27096.12);
    assert.equal(sparkx.extra.listPrice, 31110.36);

    const nozzle = answer.offers.find((offer) => offer.extra.productId === "609")!;
    assert.equal(nozzle.extra.freeShipping, undefined);
    assert.equal(nozzle.extra.inStock, true);

    const soldOut = answer.offers.find((offer) => offer.extra.productId === "1175")!;
    assert.equal(soldOut.stock, 0);
    assert.equal(soldOut.extra.inStock, false);
    assert.deepEqual(robomilProvider.meta.terms?.freeShippingFrom, { amount: 2500, currency: "TRY" });
  });

  it("get_product on Robomil: the shop's code is the sku, not a part number; the brand is the maker", async () => {
    const { provider } = shopWith(page("robomil-product.html"), robomilProvider);
    const { product } = await provider.getProduct!("https://www.robomil.com.tr/esun-pla-hs-soft-pembe-filament-1172-esnph0003");
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "ESNPH0003");
    assert.equal(product.mpn, null);
    assert.equal(product.manufacturer, "Esun");
    assert.equal(product.extra.stock, undefined);
  });

  it("names the platform", () => {
    assert.equal(jetsolarProvider.meta.platform, "softtr");
    assert.equal(robotronikProvider.meta.capabilities.details, "yes");
  });
});
