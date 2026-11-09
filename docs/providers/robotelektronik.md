# Robot Elektronik

Turkish shop for development boards, sensors and modules, a Keyestudio reseller, <https://robotelektronik.com>. Id: `robotelektronik`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>&wmc-currency=TRY`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

`wmc-currency=TRY` is needed. The shop runs a multi-currency plugin, and without it the Store API answers in **whole US dollars**: a DHT11 module the page sells for 21 TL comes back as $1, about 2.4 times too much. With it the API gives the price on the page.

## Prices and stock

- One price per product, no quantity breaks, in whole TL as the page shows them.
- Prices are without VAT, though the page does not say so: the cart adds VAT as a line of its own (42.509 TL + 8.502 TL, checked in the cart 2026-11-09). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- **Prices are rounded to whole lira, and the real one is not available:** the page, the Store API and the cart line all show whole lira, while the cart total uses the real price. A resistor pack listed at 6 TL comes to 32 TL for 5 and 45 TL for 7, so it costs about 6,40 TL (VAT 6 TL and 9 TL, checked in the cart 2026-11-09). That is 7% more than listed, and matters on cheap parts in quantity. Offers carry `extra.priceRounded: true`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `sku` is the shop's code (`RBEL0293`) or Keyestudio's (`KS0034`). The brand `OEM` gives `manufacturer: null`, with the text in `extra.brand`. `mpn` is `null`.

## Shipping

A flat 275 TL in the cart, the same for Manisa, Istanbul and Hakkari (checked 2026-11-09). Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
