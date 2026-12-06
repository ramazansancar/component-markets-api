import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { isNoBrand } from "@/core/brand.js";
import { decodeEntities } from "@/core/html.js";
import { HttpClient } from "@/core/http.js";
import { createWooProvider } from "@/platforms/woocommerce/index.js";
import { entegreciProvider } from "@/providers/entegreci/index.js";
import { robotelektronikProvider } from "@/providers/robotelektronik/index.js";
import { robotikdevreProvider } from "@/providers/robotikdevre/index.js";
import { OfferSchema, type ProviderModule } from "@/providers/types.js";
import { watelotomasyonProvider } from "@/providers/watelotomasyon/index.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-08T10:00:00.000Z");
const entegreciStoreApiFixture = createWooProvider({ meta: entegreciProvider.meta, baseUrl: entegreciProvider.meta.homepage });
const list = (name: string): Record<string, unknown>[] =>
  JSON.parse(readFileSync(new URL(`./fixtures/woocommerce/${name}`, import.meta.url), "utf8"));

const shopWith = (module: ProviderModule, body: unknown) => {
  const { impl, calls } = fakeFetch(() => Response.json(body));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("WooCommerce platform", () => {
  it("reads the recorded Store API prices in minor units with VAT and stock from the order limit", async () => {
    const { provider, calls } = shopWith(entegreciStoreApiFixture, list("entegreci-products-arduino.json"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.entegreci.com/wp-json/wc/store/v1/products?search=arduino&per_page=10");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 4);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [nano] = answer.offers;
    assert.equal(nano!.description, "Arduino Nano 328 (Klon) – (USB Kablolu)");
    assert.equal(nano!.sku, "CV0015");
    assert.equal(nano!.stock, 9);
    assert.deepEqual(nano!.priceBreaks, [
      { quantity: 1, unitPrice: 356.54, unitPriceExVat: 297.116667, unitPriceIncVat: 356.54, currency: "TRY" },
    ]);
    assert.deepEqual(nano!.vat, { rate: 20, source: "standard-rate" });
    assert.equal(nano!.url, "https://www.entegreci.com/urun/arduino-nano-328-klon-usb-kablolu/");
    assert.equal(nano!.manufacturer, null, "'Made In China' is an origin, not a manufacturer");
    assert.equal(nano!.extra.brand, "Made In China");
    assert.equal(answer.offers[3]!.manufacturer, "IMRAD");
  });

  it("asks Robot Elektronik for TL, since its plugin otherwise answers in whole dollars, whose prices are without VAT", async () => {
    const { provider, calls } = shopWith(robotelektronikProvider, list("robotelektronik-search-dht11.json"));
    const answer = await provider.search("dht11", { limit: 3 });
    assert.equal(calls[0]!.url, "https://robotelektronik.com/wp-json/wc/store/v1/products?search=dht11&per_page=3&wmc-currency=TRY");
    assert.deepEqual(answer.warnings, []);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [sensor] = answer.offers;
    assert.equal(sensor!.sku, "RBEL0293");
    assert.equal(sensor!.extra.priceRounded, true);
    assert.equal(sensor!.stock, 5);
    assert.equal(sensor!.manufacturer, null);
    assert.equal(sensor!.priceBasis.vat, "excluded");
    assert.deepEqual(sensor!.vat, { rate: 20, source: "standard-rate" });
    assert.deepEqual(sensor!.priceBreaks, [{ quantity: 1, unitPrice: 21, unitPriceExVat: 21, unitPriceIncVat: 25.2, currency: "TRY" }]);
    assert.equal(answer.offers[2]!.manufacturer, "KEYESTUDIO");
  });

  it("reads Watel Otomasyon: TL with VAT, a discount, a product without a stock code", async () => {
    const { provider, calls } = shopWith(watelotomasyonProvider, list("watelotomasyon-search-sensor.json"));
    const { offers, warnings } = await provider.search("sensor", { limit: 3 });
    assert.equal(calls[0]!.url, "https://watelotomasyon.com.tr/wp-json/wc/store/v1/products?search=sensor&per_page=3");
    assert.deepEqual(warnings, []);
    for (const offer of offers) OfferSchema.parse(offer);

    const [sensor, reflector, current] = offers;
    assert.equal(sensor!.sku, "E3F1-RP11");
    assert.deepEqual(sensor!.otherCurrencyPrices, [{ amount: 33.59, currency: "USD", vat: "excluded", listAmount: null }]);
    assert.equal(sensor!.manufacturer, "OMRON", "stated as an attribute");
    assert.equal(sensor!.extra.priceRounded, undefined);
    assert.equal(sensor!.priceBreaks[0]!.unitPriceIncVat, 1990.9);
    assert.equal(reflector!.sku, null);
    assert.equal(current!.priceBreaks[0]!.unitPriceIncVat, 4020.78);
    assert.equal(current!.extra.listPrice, 6701.29);
  });

  it("reads products out of stock, and decodes references in stock codes", async () => {
    const { provider } = shopWith(entegreciStoreApiFixture, list("entegreci-products-outofstock.json"));
    const [rtc] = (await provider.search("DS1339C", { limit: 10 })).offers;
    assert.equal(rtc!.sku, "DS1339C-33#T&R");
    assert.equal(rtc!.description, "DS1339C-33#T&R");
    assert.equal(rtc!.stock, 0, "9999 on a product out of stock is no count");
    assert.equal(rtc!.extra.inStock, false);
    assert.equal(rtc!.manufacturer, "Analog Devices Inc.");
    assert.equal(rtc!.priceBreaks[0]!.unitPriceIncVat, 252.74);
  });

  it("reads Robotik Devre, decoding the category name", async () => {
    const { provider } = shopWith(robotikdevreProvider, list("robotikdevre-products-outofstock.json"));
    const [esp32] = (await provider.search("esp32", { limit: 10 })).offers;
    assert.equal(esp32!.extra.category, "NodeMCU & ESP");
    assert.equal(esp32!.description, "ESP32 WiFi Bluetooth Geliştirme Kartı – 38 Pin");
    assert.equal(esp32!.url, "https://robotikdevre.com/product/esp32-wifi-bluetooth-gelistirme-karti-38-pin/");
  });

  it("keeps the price before a discount, and a variable product's price range", async () => {
    // Shaped like Devre Marketi's variable products on sale (2026-11-08).
    const [product] = list("robotikdevre-products-sensor.json");
    const onSale = {
      ...product,
      type: "variable",
      prices: {
        ...(product!.prices as object),
        price: "90242",
        regular_price: "100269",
        sale_price: "90242",
        price_range: { min_amount: "90242", max_amount: "225604" },
      },
    };
    const { provider } = shopWith(robotikdevreProvider, [onSale]);
    const [offer] = (await provider.search("kart", { limit: 10 })).offers;
    assert.equal(offer!.priceBreaks[0]!.unitPrice, 902.42);
    assert.equal(offer!.extra.listPrice, 1002.69);
    assert.deepEqual(offer!.extra.priceRange, { min: 902.42, max: 2256.04 });
    assert.equal(offer!.extra.productType, "variable");
  });

  it("does not count stock the shop does not keep", async () => {
    const [product] = list("robotikdevre-products-sensor.json");
    const uncounted = { ...product, add_to_cart: { ...(product!.add_to_cart as object), maximum: 9999 } };
    const { provider } = shopWith(robotikdevreProvider, [uncounted]);
    const [offer] = (await provider.search("sensör", { limit: 10 })).offers;
    assert.equal(offer!.stock, null);
    assert.equal(offer!.extra.inStock, true);
  });

  it("skips a product whose price changed format and warns", async () => {
    const products = list("entegreci-products-arduino.json");
    (products[1]!.prices as Record<string, unknown>).price = "156,46";
    const { provider } = shopWith(entegreciStoreApiFixture, products);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 3);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].prices.price: expected an amount in minor units, digits only"]);
  });

  it("calls a response that is not a product list a format change", async () => {
    const { provider } = shopWith(entegreciStoreApiFixture, { code: "rest_no_route", message: "No route was found" });
    await assert.rejects(
      provider.search("arduino", { limit: 5 }),
      (error: { code?: string; subject?: string }) => error.code === "provider_schema_changed" && error.subject === "product list"
    );
  });

  it("decodes HTML character references the way WordPress writes them", () => {
    assert.equal(decodeEntities("Kablo &#8211; T&#038;R &amp; &#x20BA;5 &quot;x&quot; &bogus;"), 'Kablo – T&R & ₺5 "x" &bogus;');
  });

  it("tells a shop's no-brand and origin labels from manufacturers, in any case", () => {
    for (const name of ["Made In China", "MADE IN CHINA", "DİĞER", "Diğer", "Markasız"]) assert.equal(isNoBrand(name), true, name);
    for (const name of ["Arduino", "IMRAD", "Analog Devices Inc."]) assert.equal(isNoBrand(name), false, name);
  });
});
