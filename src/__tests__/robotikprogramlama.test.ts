import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { HttpClient } from "@/core/http.js";
import { robotikprogramlamaProvider } from "@/providers/robotikprogramlama/index.js";
import { OfferSchema, ProductDetailsSchema } from "@/providers/types.js";
import { fakeFetch, noSleep } from "./helpers.js";

const NOW = () => new Date("2026-11-10T10:00:00.000Z");
const page = (name: string) => readFileSync(new URL(`./fixtures/robotikprogramlama/${name}`, import.meta.url), "utf8");

const shopWith = (html: string) => {
  const { impl, calls } = fakeFetch(() => new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }));
  return {
    provider: robotikprogramlamaProvider.create({ http: new HttpClient({ fetch: impl, sleep: noSleep }), credentials: {}, now: NOW }),
    calls,
  };
};

describe("Robotik Programlama", () => {
  it("reads the cards: the price split around <sup>, VAT included, a disabled button as sold out", async () => {
    const { provider, calls } = shopWith(page("search-esp32.html"));
    const answer = await provider.search("esp32", { limit: 10 });

    assert.equal(calls[0]!.url, "https://www.robotikprogramlama.com/ara?query=esp32");
    assert.deepEqual(answer.warnings, []);
    assert.equal(answer.offers.length, 3);
    for (const offer of answer.offers) OfferSchema.parse(offer);

    const display = answer.offers.find((offer) => offer.extra.productId === "622")!;
    assert.equal(display.description, "ESP32-S3 1.69'' Dokunmatik Ekran Geliştirme Modülü");
    assert.equal(display.url, "https://www.robotikprogramlama.com/Product/Details/622");
    assert.deepEqual(display.priceBreaks, [
      { quantity: 1, unitPrice: 2000, unitPriceExVat: 1666.666667, unitPriceIncVat: 2000, currency: "TRY" },
    ]);
    assert.equal(display.stock, 0);
    assert.equal(display.extra.inStock, false);

    const hc05 = answer.offers.find((offer) => offer.extra.productId === "806")!;
    assert.equal(hc05.priceBreaks[0]!.unitPrice, 350);
    assert.equal(hc05.extra.inStock, true);
    assert.equal(hc05.stock, null);

    const wroom = answer.offers.find((offer) => offer.extra.productId === "353")!;
    assert.equal(wroom.description, "ESP32 Wi-fi + Bluetooth Soldered 30P - Type C");
    assert.deepEqual(robotikprogramlamaProvider.meta.terms?.freeShippingFrom, { amount: 500, currency: "TRY" });
  });

  it("warns about a price it cannot read, and keeps the other cards", async () => {
    const html = page("search-esp32.html").replace(/350<sup[^>]*>,00<\/sup>/, "350.00 USD");
    const { provider } = shopWith(html);
    const answer = await provider.search("esp32", { limit: 10 });
    assert.equal(answer.offers.length, 2);
    assert.deepEqual(answer.warnings[0]!.issues, ["[].price: expected an amount written like 1.234,56"]);
  });

  it("finds nothing on a page that found nothing; another page is a format change", async () => {
    const empty = shopWith('<main><span class="badge bg-light text-dark border p-2">0 Ürün Bulundu</span></main>');
    assert.deepEqual(await empty.provider.search("zzqqxx", { limit: 5 }), { offers: [], warnings: [] });
    const other = shopWith("<html><body>yeni site</body></html>");
    await assert.rejects(other.provider.search("esp32", { limit: 5 }), (error: { subject?: string }) => error.subject === "search page");
  });

  it("get_product: name, description and the model it names; a sold-out page", async () => {
    const { provider } = shopWith(page("product-827.html"));
    const { product } = await provider.getProduct!("https://www.robotikprogramlama.com/Product/Details/827");
    ProductDetailsSchema.parse(product);
    assert.match(product.name!, /^TTP223 Dokunmatik Buton Sensörü/);
    assert.match(product.description!, /Kapasitif dokunmatik/);
    assert.equal(product.extra.inStock, true);

    const sold = shopWith(page("product-353.html"));
    const gone = await sold.provider.getProduct!("https://www.robotikprogramlama.com/Product/Details/353");
    assert.equal(gone.product.extra.inStock, false);
  });
});
