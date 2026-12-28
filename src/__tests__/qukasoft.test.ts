import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { akimlaProvider } from "@/providers/akimla/index.js";
import { alpgenroboticsProvider } from "@/providers/alpgenrobotics/index.js";
import { ankarobotProvider } from "@/providers/ankarobot/index.js";
import { makerfabrikaProvider } from "@/providers/makerfabrika/index.js";
import { pilpaketiProvider } from "@/providers/pilpaketi/index.js";
import { robotdepomProvider } from "@/providers/robotdepom/index.js";
import { voltajProvider } from "@/providers/voltaj/index.js";
import { OfferSchema, ProductDetailsSchema, type ProviderModule } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/qukasoft/${name}`, import.meta.url), "utf8");

const shopWith = (module: ProviderModule, html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return { provider: module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }), calls };
};

describe("Qukasoft platform", () => {
  it("reads Akımla's article cards, including discounts and explicit stock labels", async () => {
    const { provider } = shopWith(akimlaProvider, page("akimla-nv.html"));
    const { offers, warnings } = await provider.search("motor", { limit: 10 });
    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 3);
    const motor = offers[0]!;
    assert.equal(motor.description, "MG90S Servo Motor");
    assert.equal(motor.extra.productId, "9002");
    assert.equal(motor.extra.inStock, true);
    assert.equal(motor.url, "https://www.akimla.com/mg90s-servo-motor");
    assert.equal(motor.priceBreaks[0]?.unitPriceIncVat, 17.6);
    assert.equal(motor.extra.listPrice, 97.12);
    const sold = offers.find((o) => o.extra.productId === "9340")!;
    assert.equal(sold.stock, 0);
    assert.equal(sold.extra.inStock, false);
    assert.equal(sold.priceBreaks[0]?.unitPrice, 209.3);
    assert.equal(offers.find((o) => o.extra.productId === "11009")!.priceBreaks[0]?.unitPrice, 1904.9);
  });

  it("marks Pil Paketi's disabled coming-soon cards as unavailable without inventing a price", async () => {
    const html = page("pilpaketi-soon.html");
    const { provider } = shopWith(pilpaketiProvider, html);
    const { offers, warnings } = await provider.search("powerbank", { limit: 5 });
    assert.deepEqual(warnings, []);
    const offer = OfferSchema.parse(offers[0]);
    assert.equal(offer.extra.stockText, "Yakında");
    assert.equal(offer.extra.productId, "3402");
    assert.equal(offer.stock, 0);
    assert.equal(offer.extra.inStock, false);
    assert.deepEqual(offer.priceBreaks, []);
    for (const changed of [
      html.replaceAll(" disabled", ""),
      html.replaceAll("Yakında", "Fiyat değişti"),
      html.replace("pp-price-soon", "unknown"),
    ]) {
      const invalid = await shopWith(pilpaketiProvider, changed).provider.search("powerbank", { limit: 5 });
      assert.deepEqual(invalid.offers, []);
      assert.equal(invalid.warnings[0]?.skipped, 1);
    }
  });

  it("reads a Maker Fabrika outer card with a theme class and skips its inner container", async () => {
    const { provider } = shopWith(makerfabrikaProvider, page("makerfabrika-search-filament.html"));
    const { offers, warnings } = await provider.search("filament", { limit: 10 });

    assert.deepEqual(warnings, []);
    assert.equal(offers.length, 1);
    assert.equal(offers[0]?.extra.productId, "1932");
    assert.equal(offers[0]?.priceBreaks[0]?.unitPrice, 1089.87);
    assert.equal(offers[0]?.extra.listPrice, 1362.6);
  });

  it("reads Akımla's cards: a discount, a disabled cart button, prices with VAT", async () => {
    const { provider, calls } = shopWith(akimlaProvider, page("akimla-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.akimla.com/arama?k=arduino");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const beetle = answer.offers.find((offer) => offer.description?.startsWith("Beetle BLE"))!;
    assert.equal(beetle.url, "https://www.akimla.com/beetle-ble-arduino-bluetooth-4.0-modul-ble");
    assert.equal(beetle.extra.productId, "9282");
    assert.equal(beetle.stock, 0);
    assert.equal(beetle.extra.inStock, false);
    assert.equal(beetle.extra.listPrice, 1331.18);
    assert.deepEqual(beetle.priceBreaks, [
      { quantity: 1, unitPrice: 1277.3, unitPriceExVat: 1064.416667, unitPriceIncVat: 1277.3, currency: "TRY" },
    ]);
    assert.deepEqual(beetle.vat, { rate: 20, source: "standard-rate" });
    assert.equal(beetle.priceBasis.vat, "included");
    assert.deepEqual(akimlaProvider.meta.terms?.freeShippingFrom, { amount: 1000, currency: "TRY" });
  });

  it("reads ALPGEN Robotics' other theme: no cart button says nothing about stock", async () => {
    const { provider } = shopWith(alpgenroboticsProvider, page("alpgenrobotics-search-arduino.html"));
    const answer = await provider.search("motor", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const [motor] = answer.offers;
    assert.match(motor!.description!, /Redüktörlü DC Motor/);
    assert.equal(motor!.stock, null);
    assert.equal(motor!.extra.inStock, undefined);

    const camp = answer.offers.find((offer) => offer.description?.includes("Yaz Kampı"))!;
    assert.equal(camp.priceBreaks[0]!.unitPrice, 9900);
    assert.equal(camp.extra.listPrice, 11900);
  });

  it("reads Voltaj's amounts in its English format, VAT unknown", async () => {
    const { provider } = shopWith(voltajProvider, page("voltaj-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const sim = answer.offers.find((offer) => offer.description?.startsWith("SIM808"))!;
    assert.deepEqual(sim.priceBreaks, [{ quantity: 1, unitPrice: 1249.52, unitPriceExVat: null, unitPriceIncVat: null, currency: "TRY" }]);
    assert.equal(sim.extra.listPrice, 1561.89);
    const box = answer.offers.find((offer) => offer.description?.includes("Hobi Kutusu"))!;
    assert.equal(box.priceBreaks[0]!.unitPrice, 85.32, "a dot is the decimal point here, not a thousands mark");
  });

  it("reads Pil Paketi's cards: attributes on the card, a price per kilogram", async () => {
    const { provider } = shopWith(pilpaketiProvider, page("pilpaketi-search-18650.html"));
    const answer = await provider.search("18650", { limit: 10 });
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);
    const [strip] = answer.offers;
    assert.equal(strip!.priceBreaks[0]!.unitPrice, 1905.61);
    assert.equal(strip!.extra.salesUnit, "kilogram");
    assert.equal(strip!.extra.inStock, true);
  });

  it("reads RobotDepom's own card template, not the style sheet after each card", async () => {
    const { provider, calls } = shopWith(robotdepomProvider, page("robotdepom-search-arduino.html"));
    const answer = await provider.search("arduino", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.robotdepom.com/arama?k=arduino");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const set = answer.offers.find((offer) => offer.extra.productId === "50")!;
    assert.equal(set.description, "Arduino Süper Başlangıç Uno Seti");
    assert.equal(set.url, "https://www.robotdepom.com/arduino-super-baslangic-uno-seti");
    assert.deepEqual(set.priceBreaks, [{ quantity: 1, unitPrice: 2640, unitPriceExVat: 2200, unitPriceIncVat: 2640, currency: "TRY" }]);
    assert.equal(set.stock, null);
    assert.equal(set.extra.inStock, true);
    assert.equal(set.extra.listPrice, undefined);
    assert.deepEqual(set.vat, { rate: 20, source: "standard-rate" });

    const deneyap = answer.offers.find((offer) => offer.extra.productId === "51")!;
    assert.match(deneyap.description!, /WiFi & Bluetooth/);
    assert.deepEqual(robotdepomProvider.meta.terms?.freeShippingFrom, { amount: 1000, currency: "TRY" });
  });

  it("RobotDepom: a disabled button is out of stock, another label says nothing", async () => {
    const html = page("robotdepom-search-arduino.html")
      .replace(`<button class="add-btn" onclick="addCart(50,`, `<button class="add-btn" disabled onclick="addCart(50,`)
      .replace(/(addCart\(18, 'card'\)"><i class="fas fa-shopping-cart"><\/i>) Sepete Ekle/, "$1 Ön Sipariş");
    const { provider } = shopWith(robotdepomProvider, html);
    const { offers, warnings } = await provider.search("arduino", { limit: 10 });
    assert.deepEqual(warnings, []);
    const set = offers.find((offer) => offer.extra.productId === "50")!;
    assert.equal(set.stock, 0);
    assert.equal(set.extra.inStock, false);
    const mega = offers.find((offer) => offer.extra.productId === "18")!;
    assert.equal(mega.stock, null);
    assert.equal(mega.extra.inStock, undefined);
  });

  it("RobotDepom: a second amount on a card is a format change, not a price", async () => {
    const html = page("robotdepom-search-arduino.html").replace("2.640,00 TL", '2.640,00 TL <span class="old-price">3.000,00 TL</span>');
    const { provider } = shopWith(robotdepomProvider, html);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount in TL, written like 1.234,56 TL"]);
  });

  it("get_product on RobotDepom: the shop's code, an empty brand and part number", async () => {
    const { provider } = shopWith(robotdepomProvider, page("robotdepom-product.html"));
    const { product } = await provider.getProduct!("https://www.robotdepom.com/arduino-uno-cnc-shield");
    ProductDetailsSchema.parse(product);
    assert.equal(product.name, "Arduino UNO CNC Shield");
    assert.equal(product.sku, "30X8SFDYQ9");
    assert.equal(product.mpn, null);
    assert.equal(product.manufacturer, null);
    assert.match(product.description!, /GRBL tabanlı CNC/);
  });

  it("puts what can be bought first among equal matches", async () => {
    const html = page("akimla-search-arduino.html").replace("btn btn-cart btn-color-1 disabled", "btn btn-cart btn-color-1");
    const { provider } = shopWith(akimlaProvider, html);
    const { offers } = await provider.search("arduino", { limit: 10 });
    assert.equal(offers[0]!.stock, null);
    assert.equal(offers[0]!.extra.inStock, true);
  });

  it("prioritizes Ankarobot's exact title before truncating, including when an accessory is in stock", async () => {
    const html = page("akimla-search-arduino.html")
      .replaceAll("Beetle BLE - Arduino Bluetooth 4.0 Modül (BLE)", "Raspberry Pi Pico")
      .replaceAll("Neo-m8n Arduino Shield Mini Gps Modülü", "Raspberry Pi Pico Shield");
    const board = await shopWith(ankarobotProvider, html).provider.search("raspberry pi pico", { limit: 1 });
    const accessory = await shopWith(ankarobotProvider, html).provider.search("raspberry pi pico shield", { limit: 1 });

    assert.deepEqual(board.warnings, []);
    assert.deepEqual(accessory.warnings, []);
    assert.equal(board.offers[0]?.description, "Raspberry Pi Pico");
    assert.equal(board.offers[0]?.stock, 0);
    assert.equal(accessory.offers[0]?.description, "Raspberry Pi Pico Shield");
  });

  it("finds nothing on a page of the platform with no cards", async () => {
    const { provider } = shopWith(
      akimlaProvider,
      '<link href="https://www.akimla.com/template/smartv2/default/a.css"><div class="no-container"></div>'
    );
    assert.deepEqual(await provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
  });

  it("calls a page that is not the platform's a format change", async () => {
    const { provider } = shopWith(akimlaProvider, "<html><body>yeni site</body></html>");
    await assert.rejects(provider.search("arduino", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("warns about a price it cannot read", async () => {
    const html = page("akimla-search-arduino.html").replace("1.277,30 TL", "1277.30 USD");
    const { provider } = shopWith(akimlaProvider, html);
    const answer = await provider.search("arduino", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount in TL, written like 1.234,56 TL"]);
  });

  it("get_product: schema.org codes and the first tab; the shop's own brand is no manufacturer", async () => {
    const { provider } = shopWith(akimlaProvider, page("akimla-product.html"));
    const { product } = await provider.getProduct!("https://www.akimla.com/dm-021-sensor-kutusu-siyah-72-x-19-x-20mm");
    ProductDetailsSchema.parse(product);
    assert.equal(product.sku, "AK1M008782");
    assert.equal(product.manufacturer, null);
    assert.match(product.description!, /DM-021 Sensör Kutusu/);
    assert.deepEqual(product.extra.barcodes, ["971547114102"]);
  });

  it("reads every result page, following the pager's next link", async () => {
    const pager = (current: number) =>
      `<ul class="pagination">${[1, 2, 3]
        .map((n) =>
          n === current
            ? `<li class="page-item active "><a class="page-link" href="javascript:;">${n}</a></li>`
            : `<li class="page-item "><a class="page-link" href="https://www.voltaj.net/tumu-c-0?k=arduino&amp;sayfa=${n}">${n}</a></li>`
        )
        .join("")}</ul>`;
    const first = page("voltaj-search-arduino.html");
    // Other products on pages 2 and 3, each also repeating one of page 1's.
    const second = first.replace(/https:\/\/www\.voltaj\.net\/([a-z0-9-]+)/g, "https://www.voltaj.net/p2-$1");
    const third = first.replace(/https:\/\/www\.voltaj\.net\/(?!arduino-usb)([a-z0-9-]+)/g, "https://www.voltaj.net/p3-$1");
    const reply = (html: string) => () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
    const { impl, calls } = fakeFetch(
      reply(first + pager(1)),
      reply(second.replace("https://www.voltaj.net/p2-arduino-usb", "https://www.voltaj.net/arduino-usb") + pager(2)),
      reply(third + pager(3))
    );
    const provider = voltajProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const answer = await provider.search("arduino", { limit: 50 });

    assert.deepEqual(
      calls.map((call) => call.url),
      [
        "https://www.voltaj.net/arama?k=arduino",
        "https://www.voltaj.net/tumu-c-0?k=arduino&sayfa=2",
        "https://www.voltaj.net/tumu-c-0?k=arduino&sayfa=3",
      ]
    );
    assert.deepEqual(answer.warnings, []);
    assert.equal(new Set(answer.offers.map((offer) => offer.url)).size, answer.offers.length);
    assert.equal(answer.offers.length, 3 + 2 + 2);
  });

  it("Akımla's pager: only the next page, its number the last of two pageing", async () => {
    const next = (n: number) =>
      `<ul class="pagination"><li class="page-item active "><a class="page-link" href="javascript:;">${n}</a></li>` +
      `<li class="page-item "><a class="page-link" href="https://www.akimla.com/tumu-c-0?fiyat=hepsi&amp;siralama=en-yeniler&amp;pageing=1&amp;list=0&amp;k=arduino&amp;pageing=${n + 1}">${n + 1}</a></li></ul>`;
    const last =
      '<ul class="pagination"><li class="page-item "><a class="page-link" href="https://www.akimla.com/tumu-c-0?fiyat=hepsi&amp;pageing=1&amp;k=arduino&amp;pageing=1">1</a></li><li class="page-item active "><a class="page-link" href="javascript:;">2</a></li></ul>';
    const first = page("akimla-search-arduino.html");
    const second = first.replace(/https:\/\/www\.akimla\.com\/([a-z0-9.-]+)/g, "https://www.akimla.com/p2-$1");
    const reply = (html: string) => () => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
    const { impl, calls } = fakeFetch(reply(first + next(1)), reply(second + last));
    const provider = akimlaProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const answer = await provider.search("arduino", { limit: 50 });

    assert.equal(calls[1]!.url, "https://www.akimla.com/tumu-c-0?fiyat=hepsi&siralama=en-yeniler&pageing=1&list=0&k=arduino&pageing=2");
    assert.equal(calls.length, 2);
    assert.equal(answer.offers.length, 6);
  });

  it("stops on a page with nothing new, and calls a next link off the shop a format change", async () => {
    const html = page("voltaj-search-arduino.html");
    const loop = `<ul class="pagination"><li class="page-item "><a class="page-link" href="https://www.voltaj.net/tumu-c-0?k=arduino&amp;sayfa=2">2</a></li></ul>`;
    const reply = (body: string) => () => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
    const looping = fakeFetch(reply(html + loop), reply(html + loop.replace("sayfa=2", "sayfa=3")));
    const provider = voltajProvider.create({ http: new HttpClient({ fetch: looping.impl, sleep: noSleep }), credentials: {}, now: NOW });
    assert.equal((await provider.search("arduino", { limit: 50 })).offers.length, 3);
    assert.equal(looping.calls.length, 2);

    const away = fakeFetch(reply(html + loop.replace("www.voltaj.net", "elsewhere.example")));
    const lost = voltajProvider.create({ http: new HttpClient({ fetch: away.impl, sleep: noSleep }), credentials: {}, now: NOW });
    await assert.rejects(lost.search("arduino", { limit: 50 }), (error: { issues?: string[] }) =>
      Boolean(error.issues?.[0]?.startsWith("pagination"))
    );
  });

  it("asks the shop for products in stock only when told to", async () => {
    const { provider, calls } = shopWith(akimlaProvider, page("akimla-search-arduino.html"));
    await provider.search("arduino", { limit: 10, inStockOnly: true });
    assert.equal(calls[0]!.url, "https://www.akimla.com/arama?k=arduino&list=stoktakiler");
  });

  it("names the platform and spaces requests", () => {
    assert.equal(akimlaProvider.meta.platform, "Qukasoft");
    assert.equal(akimlaProvider.meta.capabilities.details, "yes");
    assert.deepEqual(alpgenroboticsProvider.hostIntervals, { "www.alpgenrobotics.com": 1500 });
  });
});
