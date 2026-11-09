# Solar Akü Market

Turkish solar energy shop: batteries, inverters, panels and solar packages, <https://solarakumarket.com>. Id: `solarakumarket`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- Prices are in TL, updated by the shop at the central bank's dollar rate (its product pages say so).
- No page says whether prices include VAT **(verify)**: `priceBasis.vat` is `unknown`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `get_product` reads the description and attributes from the Store API.

## Shipping

Free shipping on every order, as the shop says (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
