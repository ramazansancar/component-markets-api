# Robotik Devre

Turkish maker shop for Arduino, ESP and sensor modules, <https://robotikdevre.com>. Id: `robotikdevre`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>` ([documentation](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/), checked 2026-11-08): JSON, no key, no session. `robots.txt` does not restrict it. Requests are spaced at least 1 s apart and sent with this project's User-Agent. Checked 2026-11-08.

Only the first result page is read (up to 50 products). The shop's search matches few words (three results for "sensör" on 2026-11-08); a broader query finds more.

## Prices and stock

- One price per product, no quantity breaks, in TRY, with VAT. The shop does not label its prices, but the cart adds no VAT line on top of them (checked by adding a product to the cart, 2026-11-08). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`); a product in stock whose count the shop does not keep has `stock: null` and `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
