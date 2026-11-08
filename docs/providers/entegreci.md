# Entegreci

Turkish electronic components shop (integrated circuits, passives, development boards), <https://www.entegreci.com>. Id: `entegreci`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>` ([documentation](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/), checked 2026-11-08): JSON, no key, no session. `robots.txt` has rules only for some named crawlers. Requests are spaced at least 1 s apart and sent with this project's User-Agent. Checked 2026-11-08.

Only the first result page is read (up to 50 products).

## Prices and stock

- One price per product, no quantity breaks, in TRY, with VAT: the shop shows "KDV Dahil". The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`); a product in stock whose count the shop does not keep has `stock: null` and `extra.inStock: true`.
- Many products carry the brand "Made In China", which is an origin, not a manufacturer: `manufacturer` is then `null` and the text is in `extra.brand`.
- Product names are often the manufacturer part number (`DS1339C-33#T&R`), but there is no separate field for it: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
