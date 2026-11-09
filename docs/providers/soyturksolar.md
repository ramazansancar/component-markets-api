# Soytürk Solar

Turkish solar energy shop: gel batteries, inverters, panels and charge controllers, <https://soyturksolar.com>. Id: `soyturksolar`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- Prices are in TL. No page says whether they include VAT **(verify)**: `priceBasis.vat` is `unknown`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `get_product` reads the description and attributes from the Store API.

## Shipping

The shop says shipping is free, except for air conditioners (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
