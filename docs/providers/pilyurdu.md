# Pil Yurdu

Turkish shop for cells, batteries, LiFePO4 packs, BMS boards, adapters and chargers, <https://pilyurdu.com>. Id: `pilyurdu`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- Prices are in TL with VAT ("KDV Dahil"). The price without VAT is worked out at Turkey's standard rate.
- The stock code is often the barcode.
- Its `robots.txt` welcomes search and conversational assistants and blocks training crawlers.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `get_product` reads the description and attributes from the Store API.

## Shipping

Free shipping from 3000 TL (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
