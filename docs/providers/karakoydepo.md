# Karaköy Depo

Turkish shop for industrial electrics, automation and test instruments (UNI-T, Kyoritsu, Entes), by Agan Elektrik Elektronik, <https://www.karakoydepo.com>. Id: `karakoydepo`. Runs on Ticimax, read through the [Ticimax platform adapter](../../src/platforms/ticimax/api.ts).

## Access

No key. The adapter calls the JSON endpoint the shop's own pages call, `GET /api/product/GetProductList` with the search in `FilterJson`. `robots.txt` does not disallow `/api/`; `/Handlers/`, which it does disallow, is not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

One request per search: the first 40 products in the shop's order, ranked by how much of the query their name and stock code mention, since the platform's search also matches descriptions.

## Prices and stock

- Prices are in TL and shown with VAT, with an occasional product shown without it.
- Some products have a minimum order, seen as 5 on LED panels.
- Both VAT views come from the shop (`vat.source: "provider"`), and `priceBasis.vat` says which one the shop shows, product by product.
- `stock` is the shop's count, over all variants of a product. With variants, `extra.variantCount` is set and the price is the default variant's.
- `moq` and `orderMultiple` are the quantity box's minimum and step, `null` when the shop leaves them at 0.
- `sku` is the shop's stock code. `mpn` is `null`: no field promises a manufacturer part number.
- A discount keeps the price before it in `extra.listPrice` (without VAT, in the product's own currency) and the rate in `extra.discountPercent`.
- `extra.freeShipping` and `extra.fastShipping` mark products the shop flags that way. `extra.cartCampaign` is a price from a cart total on; the field is on every product, none active when checked.

## Shipping

The shop's cart script says shipping is free from 4.000 TL (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
