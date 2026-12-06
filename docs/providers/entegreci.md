# Entegreci

Turkish electronic components shop (integrated circuits, passives, development boards). Id `entegreci`. Runs on WooCommerce with a custom catalogue. [Storefront](https://www.entegreci.com/) · [Adapter](../../src/providers/entegreci/index.ts)

## Access

The adapter starts with the shop's public search form, `GET /?s=<query>&post_type=product`. Searches can lead straight to a product list, or show matching categories with `ara=<query>` links. The adapter follows matching category and pager links up to the requested limit. The former WooCommerce Store API returned 404 on 2026-12-07. Public catalogue requests use the project's User-Agent and at least 1.5 seconds of spacing. The search URLs and REST routes are disallowed for indexing. [Search example](https://www.entegreci.com/?s=lm358&post_type=product) · [robots.txt](https://www.entegreci.com/robots.txt)

## Prices and stock

- Catalogue prices and quantity breaks use the displayed TRY prices including VAT. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`). An item showing "Fiyat için teklif alın" has `extra.priceOnRequest`.
- The stock column gives the available count. An item marked "Terminli" has zero available stock and retains the stated fulfillment note.
- The catalogue shows the manufacturer's part number, the brand and the shop's stock code. Product details read the shop's technical properties, datasheet link and quantity table. [Product example](https://www.entegreci.com/urun/ds1339c-33tr/)

## Shipping

The Turkish storefront states free shipping from 2,500 TL and a flat 168 TL delivery fee below that threshold. Checked 2026-12-07. [Storefront](https://www.entegreci.com/)
