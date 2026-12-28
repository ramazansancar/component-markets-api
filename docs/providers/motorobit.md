# Motorobit

Turkish electronic components, motors and maker shop, <https://www.motorobit.com>. Id: `motorobit`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, which `robots.txt` allows, and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). `ajax.php` is disallowed in `robots.txt`; the JSON service is not used either. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

The adapter uses the displayed result count to request `ps=2` and subsequent pages only when needed to reach the offer limit. Checked 2026-12-28. [Second search page](https://www.motorobit.com/arama?q=arduino&ps=2)

The adapter applies the search limit after prioritizing exact codes, exact titles and titles consisting of the query plus a memory or storage capacity. It then gives priority to titles in [Raspberry Pi Modelleri](https://www.motorobit.com/raspberry-pi-modelleri) that start with the complete multi-word query, such as `raspberry pi pico`. Within each priority, the shop's order is preserved.

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`).
- Stock is the shop's count; 99999 or more is returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
