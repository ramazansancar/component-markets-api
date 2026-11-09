# E2 Online Market

Turkish shop for industrial automation (Schneider Electric, Telemecanique Sensors), by Ekare Kontrol Teknolojileri, <https://www.e2onlinemarket.com>. Id: `e2onlinemarket`. Runs on Ticimax, read through the [Ticimax platform adapter](../../src/platforms/ticimax/api.ts).

## Access

No key. The adapter calls the JSON endpoint the shop's own pages call, `GET /api/product/GetProductList` with the search in `FilterJson`. `robots.txt` does not disallow `/api/`; `/Handlers/`, which it does disallow, is not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

One request per search: the first 40 products in the shop's order, ranked by how much of the query their name and stock code mention, since the platform's search also matches descriptions.

## Prices and stock

- The shop shows prices without VAT ("+ KDV"), so `unitPrice` is the price without VAT here; compare `unitPriceIncVat` or `unitPriceExVat` with other shops.
- Most products are priced in euros: the offer's price is the shop's own TL conversion, and the euro price is in `extra.priceInProductCurrency`.
- Some products are listed at price 0 with a VAT rate of 0. Those give `extra.priceOnRequest: true`, an empty `priceBreaks` and an unknown `vat`.
- Stock codes are usually the manufacturer's part number (XZCPV0666L2) and `extra.barcodes` holds the GTIN, but the brand field is often "Markasız", which gives `manufacturer: null`.
- Both VAT views come from the shop (`vat.source: "provider"`), and `priceBasis.vat` says which one the shop shows, product by product.
- `stock` is the shop's count, over all variants of a product. With variants, `extra.variantCount` is set and the price is the default variant's.
- `moq` and `orderMultiple` are the quantity box's minimum and step, `null` when the shop leaves them at 0.
- `sku` is the shop's stock code. `mpn` is `null`: no field promises a manufacturer part number.
- A discount keeps the price before it in `extra.listPrice` (without VAT, in the product's own currency) and the rate in `extra.discountPercent`.
- `extra.freeShipping` and `extra.fastShipping` mark products the shop flags that way. `extra.cartCampaign` is a price from a cart total on; the field is on every product, none active when checked.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
