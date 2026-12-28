# Görsu Elektronik

Electronic components and robotics shop in Istanbul, <https://gorsuelektronik.com>. Id: `gorsuelektronik`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). `robots.txt` disallows `ajax.php` for crawlers. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

The adapter uses the storefront's next-page link to request `pg=2` and subsequent pages only when needed to reach the offer limit. Checked 2026-12-28. [Second search page](https://gorsuelektronik.com/arama?q=arduino&pg=2)

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`).
- Stock is the shop's count, except that 9999 and 10000 are its placeholders for "in stock" (seen 2026-11-08); those are returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
