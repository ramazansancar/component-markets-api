# Power Enerji

Turkish solar energy shop: lithium batteries, inverters, panels and packages, <https://satis.powerenerji.com>. Id: `powerenerji`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- Prices are in whole TL (`extra.priceRounded`). No page says whether they include VAT **(verify)**: `priceBasis.vat` is `unknown`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `get_product` reads the description and attributes from the Store API.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
