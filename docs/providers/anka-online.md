# Anka Online

Turkish shop for industrial electrics and automation (Phoenix Contact, Siemens, ABB, Omron, Finder), by Anka Elektrik Elektronik, <https://www.anka-online.com>. Id: `anka-online`. Runs on Ticimax, read through the [Ticimax platform adapter](../../src/platforms/ticimax/api.ts).

## Access

No key. The adapter calls the JSON endpoint the shop's own pages call, `GET /api/product/GetProductList` with the search in `FilterJson`. `robots.txt` does not disallow `/api/`; `/Handlers/`, which it does disallow, is not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

One request per search: the first 40 products in the shop's order, ranked by how much of the query their name and stock code mention, since the platform's search also matches descriptions.

## Prices and stock

- Prices are in TL and shown with VAT.
- Many products are listed at price 0 (50 of the first 100 for "sensör"): their page shows 0,00 ₺ and a "Fiyat Teklifi İste" (request a quote) link. Those give an empty `priceBreaks` and an unknown `vat`; results with a price and in stock are ranked first.
- The stock count may differ from the product page: one product read 3 in the list and 1 on its page (2026-11-09) **(verify)**.
- Both VAT views come from the shop (`vat.source: "provider"`), and `priceBasis.vat` says which one the shop shows, product by product.
- `stock` is the shop's count, over all variants of a product. With variants, `extra.variantCount` is set and the price is the default variant's.
- `moq` and `orderMultiple` are the quantity box's minimum and step, `null` when the shop leaves them at 0.
- `sku` is the shop's stock code. `mpn` is `null`: no field promises a manufacturer part number.
- A discount keeps the price before it in `extra.listPrice` (without VAT, in the product's own currency) and the rate in `extra.discountPercent`.
- `extra.freeShipping` and `extra.fastShipping` mark products the shop flags that way. `extra.cartCampaign` is a price from a cart total on; the field is on every product, none active when checked.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
