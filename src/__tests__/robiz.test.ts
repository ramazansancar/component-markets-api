import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { robizProvider } from "@/providers/robiz/index.js";
import { OfferSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const FILE = readFileSync(new URL("./fixtures/robiz/urunler.json", import.meta.url), "utf8");
const MINUTE = 60_000;

const fileWith = (body: string) =>
  new Response(body, {
    headers: { "content-type": "application/json; charset=utf-8", etag: '"v1"', "last-modified": "Mon, 09 Nov 2026 07:42:03 GMT" },
  });
const file = () => fileWith(FILE);

/** A provider with a clock the test moves, answering from the given queue. */
const shopWith = (...responders: (() => Response)[]) => {
  const { impl, calls } = fakeFetch(...responders);
  const clock = { time: Date.parse("2026-11-09T10:00:00.000Z") };
  const provider = robizProvider.create({
    http: new HttpClient({ fetch: impl, sleep: noSleep }),
    credentials: {},
    now: () => new Date(clock.time),
  });
  return { provider, calls, clock };
};

const headersOf = (call: { init: RequestInit }) => call.init.headers as Record<string, string>;

describe("Robiz", () => {
  it("reads the shop's file: both VAT views, its code, what it says about stock", async () => {
    const { provider, calls } = shopWith(file);
    const answer = await provider.search("arduino lcd", { limit: 10 });

    assert.equal(calls[0]!.url, "https://robiz.net/veri/urunler.json");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 1);
    OfferSchema.parse(answer.offers[0]);

    const [shield] = answer.offers;
    assert.equal(shield!.description, "Arduino LCD Keypad Shield");
    assert.equal(shield!.url, "https://robiz.net/lcdkeypadshield");
    assert.equal(shield!.sku, "RBZ.100.838");
    assert.equal(shield!.mpn, null);
    assert.equal(shield!.manufacturer, null, '"OEM" names no manufacturer');
    assert.equal(shield!.stock, null);
    assert.equal(shield!.extra.inStock, true);
    assert.deepEqual(shield!.priceBreaks, [
      { quantity: 1, unitPrice: 216, unitPriceExVat: 180, unitPriceIncVat: 216, currency: "TRY" },
      { quantity: 10, unitPrice: 183.6, unitPriceExVat: 153, unitPriceIncVat: 183.6, currency: "TRY" },
    ]);
    assert.deepEqual(shield!.vat, { rate: 20, source: "provider" });
    assert.equal(shield!.extra.barcodes, undefined, "codes repeating the shop's own say nothing");
    assert.equal(shield!.extra.model, "Lcd Keypad Shield", "the shop's own name in its accounts");
  });

  it("gives the price for one piece only where the shop has no quantity price", async () => {
    const { provider } = shopWith(file);
    const [chip] = (await provider.search("DSPIC33FJ16GP101", { limit: 1 })).offers;
    assert.deepEqual(
      chip!.priceBreaks.map((tier) => tier.quantity),
      [1]
    );
  });

  it("leaves out a model that only repeats the name, and finds a product by its model", async () => {
    const { provider } = shopWith(file);
    const [board] = (await provider.search("EXM1", { limit: 1 })).offers;
    assert.equal(board!.extra.model, undefined);

    const [uno] = (await provider.search("uno r3 smd", { limit: 1 })).offers;
    assert.equal(uno!.description, "Arduino UNO R3 Klon Atmega328p SMD CH340");
    assert.equal(uno!.mpn, null, "the model is no maker's part number");
  });

  it("reads a file of the earlier format, without model or quantity prices", async () => {
    const list = JSON.parse(FILE) as { urunler: Record<string, unknown>[] };
    for (const product of list.urunler) {
      delete product.model;
      delete product.adet_indirimi;
    }
    const { provider } = shopWith(() => fileWith(JSON.stringify(list)));
    const { offers, warnings } = await provider.search("keypad", { limit: 1 });
    assert.deepEqual(warnings, []);
    assert.equal(offers[0]!.priceBreaks.length, 1);
    assert.equal(offers[0]!.extra.model, undefined);
  });

  it("skips a product whose quantity price changed format and warns", async () => {
    const list = JSON.parse(FILE) as { urunler: { rbz_kodu: string; adet_indirimi: unknown }[] };
    list.urunler.find((product) => product.rbz_kodu === "RBZ.100.838")!.adet_indirimi = [{ adet: 10, fiyat: 183.6 }];
    const { provider } = shopWith(() => fileWith(JSON.stringify(list)));
    const { offers, warnings } = await provider.search("keypad", { limit: 1 });
    assert.equal(offers.length, 0);
    assert.equal(warnings[0]!.code, "provider_schema_changed");
  });

  it("identifies itself the way the shop's rules ask", async () => {
    const { provider, calls } = shopWith(file);
    await provider.search("arduino", { limit: 1 });
    assert.match(headersOf(calls[0]!)["user-agent"]!, /^component-markets-api-Bot \(\+https:\/\/github\.com\/[^)]+\)$/);
  });

  it("finds a product by part number, brand or category, and needs every word", async () => {
    const { provider } = shopWith(file);
    const descriptions = async (query: string) => (await provider.search(query, { limit: 10 })).offers.map((offer) => offer.description);

    assert.deepEqual(await descriptions("dspic33fj16gp101"), ["DSPIC33FJ16GP101-I/P"]);
    assert.deepEqual(await descriptions("microchip"), ["DSPIC33FJ16GP101-I/P"]);
    assert.deepEqual(await descriptions("lojik analizör"), ["USB Lojik Analizör"]);
    assert.deepEqual(await descriptions("arduino zzqq"), []);
  });

  it("leaves discontinued products out", async () => {
    const { provider } = shopWith(file);
    assert.deepEqual((await provider.search("EX33DS", { limit: 5 })).offers, []);
  });

  it("ranks what is on sale first", async () => {
    const { provider } = shopWith(file);
    const { offers } = await provider.search("expkits", { limit: 5 });
    assert.deepEqual(
      offers.map((offer) => offer.description),
      ["EXM1", "EX8L2 + 18F4520 + LCD"]
    );
  });

  it("reads how long a product out of stock takes", async () => {
    const { provider } = shopWith(file);
    const [analyzer] = (await provider.search("lojik", { limit: 1 })).offers;
    assert.equal(analyzer!.stock, 0);
    assert.equal(analyzer!.leadTimeDays, 15);
    assert.equal(analyzer!.extra.stockText, "10-15 Gün");
    assert.equal(analyzer!.extra.preorder, undefined);

    const [jack] = (await provider.search("DC002", { limit: 1 })).offers;
    assert.equal(jack!.leadTimeDays, 15);
    assert.equal(jack!.extra.preorder, true);

    const [soldOut] = (await provider.search("18F4520", { limit: 1 })).offers;
    assert.equal(soldOut!.leadTimeDays, null);
  });

  it("takes a code that differs from the shop's own as a part number or a barcode", async () => {
    const list = JSON.parse(FILE) as { urunler: { rbz_kodu: string; barkodlar: { tur: string; deger: string }[] }[] };
    const shield = list.urunler.find((product) => product.rbz_kodu === "RBZ.100.838")!;
    shield.barkodlar = [
      { tur: "EAN", deger: "8690000000001" },
      { tur: "MPN", deger: "DFR0009" },
      { tur: "SKU", deger: "RBZ.100.838" },
    ];
    const { provider } = shopWith(() => fileWith(JSON.stringify(list)));
    const [offer] = (await provider.search("keypad", { limit: 1 })).offers;
    assert.equal(offer!.mpn, "DFR0009");
    assert.deepEqual(offer!.extra.barcodes, ["8690000000001"]);
  });

  it("asks for the file no more than once in 15 minutes, then only if it changed", async () => {
    const { provider, calls, clock } = shopWith(file, () => new Response(null, { status: 304 }));

    await provider.search("arduino", { limit: 1 });
    clock.time += 14 * MINUTE;
    await provider.search("keypad", { limit: 1 });
    assert.equal(calls.length, 1);

    clock.time += 2 * MINUTE;
    const answer = await provider.search("arduino", { limit: 1 });
    assert.equal(calls.length, 2);
    assert.equal(headersOf(calls[1]!)["if-none-match"], '"v1"');
    assert.equal(headersOf(calls[1]!)["if-modified-since"], "Mon, 09 Nov 2026 07:42:03 GMT");
    assert.equal(answer.offers.length, 1, "a 304 keeps the copy");
    assert.equal(answer.offers[0]!.fetchedAt, "2026-11-09T10:16:00.000Z");
  });

  it("asks once for searches running together", async () => {
    const { provider, calls } = shopWith(file);
    await Promise.all([provider.search("arduino", { limit: 1 }), provider.search("keypad", { limit: 1 })]);
    assert.equal(calls.length, 1);
  });

  it("keeps answering from its copy for a while when the shop fails, waiting longer each time", async () => {
    const failing = () => new Response("down", { status: 500 });
    // One retry each round.
    const { provider, calls, clock } = shopWith(file, failing, failing, failing, failing);

    await provider.search("arduino", { limit: 1 });
    clock.time += 16 * MINUTE;
    assert.equal((await provider.search("arduino", { limit: 1 })).offers.length, 1);
    assert.equal(calls.length, 3);

    clock.time += 16 * MINUTE;
    assert.equal((await provider.search("arduino", { limit: 1 })).offers.length, 1);
    assert.equal(calls.length, 5);

    clock.time += 16 * MINUTE;
    await provider.search("arduino", { limit: 1 });
    assert.equal(calls.length, 5, "the second failure doubled the wait to 30 minutes");
  });

  it("stops quoting prices from a copy that has grown old", async () => {
    const failing = () => new Response("down", { status: 500 });
    const { provider, clock } = shopWith(file, ...Array.from({ length: 20 }, () => failing));
    await provider.search("arduino", { limit: 1 });
    clock.time += 7 * 60 * MINUTE;
    await assert.rejects(provider.search("arduino", { limit: 1 }));
  });

  it("does not ask again at once after a first request failed", async () => {
    const failing = () => new Response("down", { status: 500 });
    const { provider, calls } = shopWith(failing, failing);
    await assert.rejects(provider.search("arduino", { limit: 1 }));
    assert.equal(calls.length, 2);
    await assert.rejects(provider.search("arduino", { limit: 1 }));
    assert.equal(calls.length, 2);
  });

  it("skips a product whose price changed format and warns, on every search", async () => {
    const list = JSON.parse(FILE) as { urunler: { rbz_kodu: string; fiyat: unknown }[] };
    list.urunler.find((product) => product.rbz_kodu === "RBZ.100.838")!.fiyat = { tutar: 213.84 };
    const { provider } = shopWith(() => fileWith(JSON.stringify(list)));
    for (const query of ["arduino", "expkits"]) {
      const answer = await provider.search(query, { limit: 10 });
      assert.equal(answer.warnings[0]!.code, "provider_schema_changed");
      assert.equal(answer.warnings[0]!.skipped, 1);
    }
  });

  it("calls a product on sale without a price a format change", async () => {
    const list = JSON.parse(FILE) as { urunler: { rbz_kodu: string; fiyat: unknown }[] };
    list.urunler.find((product) => product.rbz_kodu === "RBZ.100.838")!.fiyat = null;
    const { provider } = shopWith(() => fileWith(JSON.stringify(list)));
    const { warnings } = await provider.search("arduino", { limit: 10 });
    assert.deepEqual(warnings[0]!.issues, ["[].fiyat: expected a price on a product on sale"]);
  });

  it("does not hide a new file format behind its old copy", async () => {
    const { provider, clock } = shopWith(file, () => fileWith(JSON.stringify({ products: [] })));
    await provider.search("arduino", { limit: 1 });
    clock.time += 16 * MINUTE;
    await assert.rejects(provider.search("arduino", { limit: 1 }), (error: { subject?: string }) => error.subject === "product file");
  });

  it("spaces its requests as the shop's robots.txt asks", () => {
    assert.deepEqual(robizProvider.hostIntervals, { "robiz.net": 1000 });
    assert.equal(robizProvider.meta.platform, "OpenCart");
  });
});
