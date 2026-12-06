# Robolink Market

Turkish maker, robotics and 3D printing shop, <https://www.robolinkmarket.com>. Id: `robolinkmarket`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads `/arama?q=<query>` and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). It follows the storefront's `pg` next-page link when it needs more offers for the requested limit. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-12-07. [Second search page](https://www.robolinkmarket.com/arama?q=esp32&pg=2)

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`).
- Stock is the shop's count; 99999 or more is returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
