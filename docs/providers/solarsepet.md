# Solar Sepet

Turkish solar energy shop: panels, inverters, gel and lithium batteries, MPPT controllers and packages, <https://solarsepet.com>. Id: `solarsepet`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- The Store API gives prices in **US dollars**, while the pages show TL at the shop's rate. Offers are in USD as the shop prices them.
- No page says whether prices include VAT **(verify)**: `priceBasis.vat` is `unknown`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `get_product` reads the description and attributes from the Store API.

## Shipping

The shop says delivery is free across Turkey (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
