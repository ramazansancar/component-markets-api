# Robot Elektronik

Turkish shop for development boards, sensors and modules, a Keyestudio reseller, <https://robotelektronik.com>. Id: `robotelektronik`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>&wmc-currency=TRY`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

`wmc-currency=TRY` is needed. The shop runs a multi-currency plugin, and without it the Store API answers in **whole US dollars**: a DHT11 module the page sells for 21 TL comes back as $1, about 2.4 times too much. With it the API gives the price on the page.

## Prices and stock

- One price per product, no quantity breaks, in whole TL as the page shows them.
- Prices are without VAT, though the page does not say so: the cart adds VAT as a line of its own (42.509 TL + 8.502 TL, checked in the cart 2026-11-09). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- The shop rounds to whole lira, which matters on cheap parts: 6 TL + 1 TL VAT shows as 7 TL in the cart where this project says 7,20 TL.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `sku` is the shop's code (`RBEL0293`) or Keyestudio's (`KS0034`). The brand `OEM` gives `manufacturer: null`, with the text in `extra.brand`. `mpn` is `null`.

## Shipping

A flat 275 TL in the cart, the same for Manisa, Istanbul and Hakkari (checked 2026-11-09). Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
