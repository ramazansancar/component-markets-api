import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { priceBreak, TR_STANDARD_VAT, UNKNOWN_VAT } from "../core/vat.js";

const standard = { rate: TR_STANDARD_VAT, source: "standard-rate" as const };

describe("priceBreak", () => {
  it("adds VAT to a price quoted without it", () => {
    assert.deepEqual(priceBreak(10, 100, "TRY", { vat: "excluded", duties: "n/a" }, standard), {
      quantity: 10,
      unitPrice: 100,
      unitPriceExVat: 100,
      unitPriceIncVat: 120,
      currency: "TRY",
    });
  });

  it("takes VAT out of a price quoted with it", () => {
    const price = priceBreak(1, 120, "TRY", { vat: "included", duties: "n/a" }, standard);
    assert.equal(price.unitPriceExVat, 100);
    assert.equal(price.unitPriceIncVat, 120);
  });

  it("knows only the quoted view without a rate, and neither on an unknown basis", () => {
    const noRate = priceBreak(1, 50, "USD", { vat: "excluded", duties: "included" }, UNKNOWN_VAT);
    assert.equal(noRate.unitPriceExVat, 50);
    assert.equal(noRate.unitPriceIncVat, null);
    const unknown = priceBreak(1, 50, "USD", { vat: "unknown", duties: "n/a" }, standard);
    assert.equal(unknown.unitPriceExVat, null);
    assert.equal(unknown.unitPriceIncVat, null);
  });
});
