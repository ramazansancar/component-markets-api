import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { decodeEntities } from "@/core/html.js";
import { HttpClient } from "@/core/http.js";
import { elementMatching, elementsMatching, htmlToText, specsFromText, structuredProduct } from "@/core/product-page.js";
import { createWooProvider } from "@/platforms/woocommerce/index.js";
import { createIkasProvider } from "@/platforms/ikas/index.js";
import { acilkomponentProvider } from "@/providers/acilkomponent/index.js";
import { devremarktProvider } from "@/providers/devremarkt/index.js";
import { direncProvider } from "@/providers/direnc/index.js";
import { e2onlinemarketProvider } from "@/providers/e2onlinemarket/index.js";
import { enerjipaneliProvider } from "@/providers/enerjipaneli/index.js";
import { entegreciProvider } from "@/providers/entegreci/index.js";
import { faznotralgoturProvider } from "@/providers/faznotralgotur/index.js";
import { hatfonelektronikProvider } from "@/providers/hatfonelektronik/index.js";
import { komponentciProvider } from "@/providers/komponentci/index.js";
import { ledurunleriProvider } from "@/providers/ledurunleri/index.js";
import { motorobitProvider } from "@/providers/motorobit/index.js";
import { robocomboProvider } from "@/providers/robocombo/index.js";
import { ozdisanProvider } from "@/providers/ozdisan/index.js";
import { robizProvider } from "@/providers/robiz/index.js";
import { sammProvider } from "@/providers/samm/index.js";
import { tlsrobotikProvider } from "@/providers/tlsrobotik/index.js";
import { ProductDetailsSchema, type ProviderModule } from "@/providers/types.js";
import { createService } from "@/service/service.js";
import { configFor, fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-09T10:00:00.000Z");
const entegreciStoreApiFixture = createWooProvider({ meta: entegreciProvider.meta, baseUrl: entegreciProvider.meta.homepage });
const page = (name: string) => readFileSync(new URL(`./fixtures/details/${name}`, import.meta.url), "utf8");

const read = async (module: ProviderModule, fixture: string, url: string) => {
  const { impl, calls } = fakeFetch(() => new Response(page(fixture), { headers: { "content-type": "text/html; charset=utf-8" } }));
  const provider = module.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
  const { product } = await provider.getProduct!(url);
  ProductDetailsSchema.parse(product);
  assert.equal(calls[0]!.url, url);
  return { product, calls };
};

const spec = (product: { specs: { name: string; value: string }[] }, name: string) =>
  product.specs.find((entry) => entry.name === name)?.value;

describe("Product page reader", () => {
  it("finds an element by class or id, up to its own closing tag", () => {
    const html = '<div class="a b"><div>one</div><div>two</div></div><div>after</div><p id="tab-features-166">three</p>';
    assert.equal(elementMatching(html, "b"), "<div>one</div><div>two</div>");
    assert.equal(elementMatching(html, /^tab-features-\d+$/), "three");
    assert.equal(elementMatching(html, "a b"), "<div>one</div><div>two</div>", "every class named");
    assert.equal(elementMatching(html, "a c"), null);
    assert.equal(elementMatching(html, "missing"), null);
  });

  it("finds every element with a repeated class, not the ones nested in them", () => {
    const html = '<div class="x">1<div class="x">inner</div></div><div class="x">2</div>';
    assert.deepEqual(elementsMatching(html, "x"), ['1<div class="x">inner</div>', "2"]);
  });

  it("turns markup into lines, tables into name and value, lists into items", () => {
    const html =
      '<h2>Başlık</h2><p>Bir&nbsp;satır<br style="x">İki</p><ul><li>Madde</li></ul><table><tr><td>Boyut</td><td>4 mm</td></tr></table><script>no()</script>';
    assert.equal(htmlToText(html), "Başlık\nBir satır\nİki\n- Madde\nBoyut: 4 mm");
  });

  it("removes markup a shop stored escaped", () => {
    assert.equal(htmlToText("<p>Voltaj: 5V&lt;BR style=&quot;x&quot;&gt;Ağırlık: 2g</p>"), "Voltaj: 5V\nAğırlık: 2g");
  });

  it("takes short facts as specs, and leaves links and sentences", () => {
    const text = [
      "Boyutları: 44mm x 62mm",
      "- Renk: Siyah",
      "https://wiki.dfrobot.com/x",
      "Bu ürün hakkında şunu da bilmelisiniz ki çok uzun bir: cümle",
      `Uyum: ${"çok ".repeat(40)}`,
      "Boyutları: ikinci",
    ].join("\n");
    assert.deepEqual(specsFromText(text), [
      { name: "Boyutları", value: "44mm x 62mm" },
      { name: "Renk", value: "Siyah" },
    ]);
  });

  it("joins a table's value that ended up on its own line", () => {
    assert.deepEqual(specsFromText("GPIO\n: 40 pin\nEthernet\n: Yes"), [
      { name: "GPIO", value: "40 pin" },
      { name: "Ethernet", value: "Yes" },
    ]);
  });

  it("reads a schema.org product from a list or a graph, and ignores what it cannot read", () => {
    const script = (value: string) => `<script type="application/ld+json">${value}</script>`;
    assert.equal(structuredProduct(script('[{"@type":"BreadcrumbList"},{"@type":"Product","name":"A&amp;B"}]'))?.name, "A&B");
    assert.equal(structuredProduct(script('{"@graph":[{"@type":"Product","mpn":"X1","brand":{"name":"Acme"}}]}'))?.brand, "Acme");
    assert.equal(structuredProduct(script("{broken") + script('{"@type":"Product","sku":123}'))?.sku, "123");
    assert.equal(structuredProduct(script('{"@type":"WebSite"}')), null);
  });

  it("decodes the character references Turkish shops write, in both cases", () => {
    assert.equal(decodeEntities("&Uuml;r&uuml;n &Ccedil;&ouml;z&uuml;m &Ouml;l&ccedil;&uuml;"), "Ürün Çözüm Ölçü");
  });
});

describe("get_product by platform", () => {
  it("T-Soft: description by id, technical table, datasheet (Direnç.net)", async () => {
    const { product } = await read(direncProvider, "direnc--ne555g.html", "https://www.direnc.net/ne555g-sop8-zamanlayici-entegresi");
    assert.equal(product.provider, "direnc");
    assert.equal(product.name, "NE555G SMD SOP8 Zamanlayıcı Entegresi");
    assert.equal(product.sku, "T21760");
    assert.equal(product.manufacturer, "UTC");
    assert.equal(product.datasheetUrl, "http://pdf.direnc.net/upload/502896-7244492-dataheet.pdf");
    assert.equal(spec(product, "Paket Tipi"), "SOP-8");
    assert.equal(spec(product, "Besleme Gerilimi"), "4,5V - 16V");
    assert.equal(spec(product, "Ürün Kategorisi"), undefined, "says nothing about the part");
    assert.match(product.description!, /^NE555G SOP8 Zamanlayıcı Entegresi\n/);
  });

  it("T-Soft: another theme's features block, in lines, not schema.org's single run of text (Motorobit)", async () => {
    const { product } = await read(motorobitProvider, "motorobit--shield.html", "https://www.motorobit.com/arduino-esp8266-wifi-shield");
    assert.ok(product.description!.includes("\n"));
    assert.equal(product.sku, "ARD.ASH.01.000049");
    assert.deepEqual(product.extra.barcodes, ["0781326287633"]);
  });

  it("ikas: another theme's tab, not the page's sales sentence (Robocombo)", async () => {
    const { product } = await read(robocomboProvider, "robocombo--book.html", "https://robocombo.com/usengecler-icin-arduino-4986");
    assert.match(product.description!, /eğitim kitabıdır/);
    assert.doesNotMatch(product.description!, /aynı gün kargoda/);
  });

  it("Özdisan: the parametric table from schema.org, and no brochure as a datasheet", async () => {
    const { product } = await read(
      ozdisanProvider,
      "ozdisan--ne555.html",
      "https://www.ozdisan.com/p/programlanabilir-zamanlayici-ve-osilator-entegreleri-211/utc-ne555g-s08-r-502896"
    );
    assert.equal(product.mpn, "NE555G-S08-R");
    assert.equal(product.manufacturer, "UTC");
    assert.equal(product.description, "IC-555 SINGLE TIMER SMD SOP8 UTC");
    assert.equal(spec(product, "Kılıf / Kasa"), "SOP8");
    assert.equal(spec(product, "Besleme Voltajı"), "4.5 to 16 V");
    assert.equal(spec(product, "Frekans"), undefined, '"N/A" says nothing');
    assert.equal(product.datasheetUrl, null);
  });

  it("IdeaSoft: a description stored with escaped markup, size and weight (Hatfon)", async () => {
    const { product } = await read(hatfonelektronikProvider, "hatfonelektronik--ky039.html", "https://www.hatfon.com/urun/x");
    assert.deepEqual(product.specs, [
      { name: "Çalışma Voltajı", value: "5V" },
      { name: "Boyutları", value: "25 x 22 x 17mm" },
      { name: "Ağırlık", value: "2g" },
    ]);
  });

  it("PlatinMarket: the manufacturer's part number, and technical data beside the description (Enerji Paneli)", async () => {
    const { product } = await read(enerjipaneliProvider, "enerjipaneli--battery.html", "https://www.enerjipaneli.com/x");
    assert.equal(product.mpn, "ORB-12-100AH-1280");
    assert.equal(product.sku, "ST00864");
    assert.equal(product.manufacturer, "ORBUS");
    assert.equal(spec(product, "Volt"), "12 Volt");
    assert.equal(spec(product, "Amper"), "100 Amper");
    assert.equal(spec(product, "Stok Durumu"), undefined);
  });

  it("PlatinMarket: stock and the product's own price from the shop's product endpoint", async () => {
    const ajax = JSON.stringify({
      pro_ID: 280,
      pro_STOCK_CODE: "ST00864",
      pro_MARKA: "ORBUS",
      pro_PRICE: 283.5,
      pro_STOCK: 2,
      pro_CURRENCY: "USD",
      pro_KDV: 20,
      pro_BARCODE: "ORB-12-100AH-1280",
      pro_VARIANTS: [],
    });
    const { impl, calls } = fakeFetch(
      () => new Response(page("enerjipaneli--battery.html"), { headers: { "content-type": "text/html; charset=utf-8" } }),
      () => new Response(ajax, { headers: { "content-type": "application/json; charset=iso-8859-9" } })
    );
    const provider = enerjipaneliProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const { product, warnings } = await provider.getProduct!("https://www.enerjipaneli.com/128-v-volt-pmu280");
    ProductDetailsSchema.parse(product);

    assert.equal(calls[1]!.url, "https://www.enerjipaneli.com/ajax/product/280");
    assert.deepEqual(warnings, []);
    assert.equal(product.extra.stock, 2);
    assert.deepEqual(product.otherCurrencyPrices, [{ amount: 283.5, currency: "USD", vat: "excluded", listAmount: null }]);
    assert.equal(product.extra.barcodes, undefined, "a part number in the barcode field is not a barcode");
    assert.equal(product.mpn, "ORB-12-100AH-1280");
  });

  it("PlatinMarket: keeps what the page gave when the product endpoint changes, and warns", async () => {
    const { impl } = fakeFetch(
      () => new Response(page("enerjipaneli--battery.html"), { headers: { "content-type": "text/html; charset=utf-8" } }),
      () => new Response(JSON.stringify({ fiyat: 1 }), { headers: { "content-type": "application/json" } })
    );
    const provider = enerjipaneliProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const { product, warnings } = await provider.getProduct!("https://www.enerjipaneli.com/x-pmu280");
    assert.equal(product.mpn, "ORB-12-100AH-1280");
    assert.equal(warnings[0]!.subject, "product endpoint");
  });

  it("does not take the shop's own name for a manufacturer (Komponentci)", async () => {
    const { product } = await read(komponentciProvider, "komponentci--ardumoto.html", "https://www.komponentci.net/ardumoto");
    assert.equal(product.manufacturer, null);
    assert.equal(spec(product, "Sürücü entegresi"), "L298 H köprüsü");
    assert.equal(spec(product, "Çalışma gerilimi"), "6 - 35V");
    assert.match(product.description!, /Paket İçeriği:\n1 Adet ArduMoto/);
  });

  it("Ticimax: a long description, kept to a length, without sentences as specs (TLS Robotik)", async () => {
    const { product } = await read(tlsrobotikProvider, "tlsrobotik--xbee.html", "https://www.tlsrobotik.com/arduino-xbee-shield");
    assert.ok(product.description!.length <= 8001);
    assert.ok(product.description!.endsWith("…"));
    assert.ok(product.specs.every((entry) => entry.value.length <= 100));
  });

  it("Ticimax: no description is normal; the part number comes from schema.org (E2 Online Market)", async () => {
    const { product } = await read(e2onlinemarketProvider, "e2onlinemarket--no-description.html", "https://www.e2onlinemarket.com/x-445");
    assert.equal(product.description, null);
    assert.equal(product.mpn, "XZCPV0666L2");
    assert.equal(product.manufacturer, "TELEMECANIQUE SENSORS");
  });

  it("OpenCart: the theme's description, or the core's tab with the facts beside it", async () => {
    const led = (await read(ledurunleriProvider, "ledurunleri--socket.html", "https://www.ledurunleri.com/x")).product;
    assert.match(led.description!, /^2li Tek Renk 10mm COB/);
    assert.equal(led.extra.model, "LED.02017");
    assert.equal(led.manufacturer, "LEDLEN");

    const acil = (
      await read(
        acilkomponentProvider,
        "acilkomponent--ntc.html",
        "https://www.acilkomponent.com/index.php?route=product/product&product_id=46045"
      )
    ).product;
    assert.equal(acil.sku, "ACKRDN000224");
    assert.equal(acil.description, "100K NTC Sensör / Termistör Arduino");
  });

  it("OpenCart: a product with no text of its own still gives its brand and code (Faz Nötr)", async () => {
    const { product } = await read(faznotralgoturProvider, "faznotralgotur--relay.html", "https://www.faznotralgotur.net/x");
    assert.equal(product.manufacturer, "SIEMENS");
    assert.equal(product.extra.model, "3RU1116-0HB0");
  });

  it("T-Soft: Samm Market lists the stock code in the graph and the description in its features tab", async () => {
    const { product } = await read(sammProvider, "samm--pi5.html", "https://market.samm.com/raspberry-pi-5-8-gb");
    assert.equal(product.sku, "MP02570");
    assert.equal(product.name, "Raspberry Pi 5 - 8 GB");
    assert.match(product.description!, /Arm Cortex-A76/);
  });

  it("ikas: the longest of the theme's text blocks, not the short one before it (former Samm storefront)", async () => {
    const oldShop = createIkasProvider({ meta: sammProvider.meta, baseUrl: sammProvider.meta.homepage });
    const { product } = await read(oldShop, "samm--pi500.html", "https://market.samm.com/raspberry-pi-500");
    assert.equal(product.manufacturer, "Raspberry Pi");
    assert.notEqual(product.description, "SC1230");
    assert.match(product.description!, /286mm x 122mm x 23mm/);
    assert.equal(product.datasheetUrl, "https://datasheets.raspberrypi.com/pi500/raspberry-pi-500-product-brief.pdf");
  });

  it("Devremarkt: the description tab, decoded, and its stock code", async () => {
    const { product } = await read(devremarktProvider, "devremarkt--kit.html", "https://www.devremarkt.com/x-P3");
    assert.match(product.description!, /^Ürün Nedir\?\n/);
    assert.equal(product.sku, "Arduino Başlangıç Seti 1");
    assert.equal(product.manufacturer, null, "the shop's own name");
    assert.equal(spec(product, "Toplam Parça Sayısı"), "70 Parça");
  });

  it("Robiz: description, model, and the quantity price the file does not have", async () => {
    const { product, calls } = await read(robizProvider, "robiz--akh80.html", "https://robiz.net/akh80");
    assert.match((calls[0]!.init.headers as Record<string, string>)["user-agent"]!, /^component-markets-api-Bot /);
    assert.equal(spec(product, "Boyutları"), "44mm x 62mm x 15mm");
    assert.equal(spec(product, "Ağırlık"), "12gr");
    assert.equal(product.extra.model, "AK-H-80");
    assert.equal(product.sku, "RBZ.101.148");
    assert.equal(product.manufacturer, null, '"OEM" names no manufacturer');
    assert.deepEqual(product.priceBreaks, [
      { quantity: 10, unitPrice: 126.23, unitPriceExVat: 105.191667, unitPriceIncVat: 126.23, currency: "TRY" },
    ]);
    assert.match(product.description!, /Çeşitli sensör uygulamaları/);
  });

  it("Robiz: a product without a quantity price has none", async () => {
    const { product } = await read(robizProvider, "robiz--dspic.html", "https://robiz.net/DSPIC33FJ16GP101-I-P");
    assert.deepEqual(product.priceBreaks, []);
    assert.equal(product.manufacturer, "Microchip");
    assert.equal(product.mpn, "DSPIC33FJ16GP101-I/P");
  });

  it("WooCommerce: from the Store API by the address's last part, attributes as specs", async () => {
    const body = [
      {
        id: 1,
        name: "E3F1 Sens&#246;r",
        sku: "E3F1-RP11",
        description: "<p>Fotoelektrik sens&ouml;r.</p><p>Menzil: 3 m</p>",
        short_description: "<p>Kısa</p>",
        attributes: [
          { name: "Marka", terms: [{ name: "OMRON" }] },
          { name: "Çıkış", terms: [{ name: "PNP" }, { name: "NPN" }] },
        ],
      },
    ];
    const { impl, calls } = fakeFetch(() => Response.json(body));
    const provider = entegreciStoreApiFixture.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    const { product } = await provider.getProduct!("https://www.entegreci.com/urun/e3f1-sens%C3%B6r/");
    ProductDetailsSchema.parse(product);

    assert.equal(calls[0]!.url, "https://www.entegreci.com/wp-json/wc/store/v1/products?slug=e3f1-sens%C3%B6r");
    assert.equal(product.description, "Fotoelektrik sensör.\nMenzil: 3 m");
    assert.equal(product.name, "E3F1 Sensör");
    assert.equal(product.sku, "E3F1-RP11");
    assert.equal(product.manufacturer, "OMRON");
    assert.deepEqual(product.specs, [
      { name: "Çıkış", value: "PNP, NPN" },
      { name: "Menzil", value: "3 m" },
    ]);
  });

  it("WooCommerce: says so when the address matches no product", async () => {
    const { impl } = fakeFetch(() => Response.json([]));
    const provider = entegreciStoreApiFixture.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW });
    await assert.rejects(provider.getProduct!("https://www.entegreci.com/urun/yok/"), /No product at/);
  });

  it("every listed platform says it can read details", () => {
    for (const module of [
      direncProvider,
      hatfonelektronikProvider,
      komponentciProvider,
      tlsrobotikProvider,
      acilkomponentProvider,
      sammProvider,
      entegreciProvider,
      robizProvider,
      devremarktProvider,
    ]) {
      assert.equal(module.meta.capabilities.details, "yes", module.meta.id);
    }
  });
});

describe("Service getProduct", () => {
  const serviceWith = (responders: (() => Response)[], overrides = {}) => {
    const { impl, calls } = fakeFetch(...responders);
    const http = new HttpClient({ fetch: impl, sleep: noSleep });
    const warnings: unknown[] = [];
    const service = createService(configFor({ cacheTtlMs: 60_000, ...overrides }), {
      http,
      providers: [komponentciProvider],
      onWarning: (warning) => warnings.push(warning),
    });
    return { service, calls, warnings };
  };
  const html = () => new Response(page("komponentci--ardumoto.html"), { headers: { "content-type": "text/html" } });
  const URL_OK = "https://www.komponentci.net/ardumoto";

  it("takes an empty description element as a product without text, not as a format change", async () => {
    const { service, warnings } = serviceWith([
      () => new Response('<html><body><div class="urun_aciklama"> </div></body></html>', { headers: { "content-type": "text/html" } }),
    ]);
    const answer = await service.getProduct({ provider: "komponentci", url: URL_OK });
    assert.deepEqual(answer.warnings, []);
    assert.equal(warnings.length, 0);
    assert.equal(answer.product!.description, null);
    assert.deepEqual(answer.product!.specs, []);
  });

  it("gives the images of a description written as a picture (seen on Entegre Dünyası)", async () => {
    const { service } = serviceWith([
      () =>
        new Response('<div class="urun_aciklama"><img src="/uploads/a3144.jpeg" /></div>', { headers: { "content-type": "text/html" } }),
    ]);
    const answer = await service.getProduct({ provider: "komponentci", url: URL_OK });
    assert.equal(answer.product!.description, null);
    assert.deepEqual(answer.product!.extra.descriptionImages, ["https://www.komponentci.net/uploads/a3144.jpeg"]);
  });

  for (const [label, mpn, expected, barcodes] of [
    ["a barcode", "5056561804248", null, ["5056561804248"]],
    ["the shop's own number", "37634", null, undefined],
    ["a part number", "ORB-12-100AH-1280", "ORB-12-100AH-1280", undefined],
  ] as const) {
    it(`tells ${label} in the part number field`, async () => {
      const ld = JSON.stringify({ "@type": "Product", name: "X", mpn });
      const { service } = serviceWith([
        () => new Response(`<script type="application/ld+json">${ld}</script>`, { headers: { "content-type": "text/html" } }),
      ]);
      const { product } = await service.getProduct({ provider: "komponentci", url: URL_OK });
      assert.equal(product!.mpn, expected);
      assert.deepEqual(product!.extra.barcodes, barcodes);
    });
  }

  it("reads a product once, then from its copy", async () => {
    const { service, calls } = serviceWith([html]);
    const first = await service.getProduct({ provider: "komponentci", url: URL_OK });
    assert.equal(first.cached, false);
    assert.equal(first.product!.sku, "MTR-30393");
    const second = await service.getProduct({ provider: "komponentci", url: URL_OK });
    assert.equal(second.cached, true);
    assert.equal(calls.length, 1);
  });

  it("accepts the shop's address with or without www", async () => {
    const { service } = serviceWith([html]);
    const answer = await service.getProduct({ provider: "komponentci", url: "https://komponentci.net/ardumoto" });
    assert.ok(answer.product);
  });

  for (const [label, url] of [
    ["another site", "https://evil.example/x"],
    ["a local address", "http://127.0.0.1:8792/health"],
    ["a look-alike host", "https://www.komponentci.net.evil.example/x"],
    ["a file", "file:///etc/passwd"],
    ["credentials in the address", "https://user:pass@www.komponentci.net/x"],
    ["not an address", "ardumoto"],
  ] as const) {
    it(`refuses ${label}, without a request`, async () => {
      const { service, calls } = serviceWith([]);
      await assert.rejects(
        service.getProduct({ provider: "komponentci", url }),
        (error: { code?: string }) => error.code === "validation_error"
      );
      assert.equal(calls.length, 0);
    });
  }

  it("refuses an unknown provider", async () => {
    const { service } = serviceWith([]);
    await assert.rejects(service.getProduct({ provider: "nope", url: URL_OK }), /Unknown provider/);
  });

  it("says when a provider cannot read details", async () => {
    const plain: ProviderModule = {
      meta: komponentciProvider.meta,
      create: () => ({ meta: komponentciProvider.meta, search: async () => ({ offers: [], warnings: [] }) }),
    };
    const service = createService(configFor(), { http: new HttpClient({ sleep: noSleep }), providers: [plain] });
    await assert.rejects(
      service.getProduct({ provider: "komponentci", url: URL_OK }),
      (error: { code?: string }) => error.code === "not_supported"
    );
  });

  it("turns a page it no longer recognises into a format-change warning", async () => {
    const { service, warnings } = serviceWith([() => new Response("<html><body>yeni tema</body></html>")]);
    const answer = await service.getProduct({ provider: "komponentci", url: URL_OK });
    assert.equal(answer.product, null);
    assert.equal(answer.warnings[0]!.code, "provider_schema_changed");
    assert.equal(answer.warnings[0]!.subject, "product page");
    assert.equal(warnings.length, 1);
  });
});
