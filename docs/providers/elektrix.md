# Elektrix

Turkish online market for electrical supplies, lighting and switchgear, which also sells sensors and automation parts, <https://www.elektrix.com>. Id: `elektrix`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). `robots.txt` allows it; its header asks agents acting for a user to identify themselves truthfully and leave checkout to the buyer. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

The adapter uses the storefront's next-page link to request `ps=2` and subsequent pages only when needed to reach the offer limit. Checked 2026-12-28. [Second search page](https://www.elektrix.com/arama?q=kablo&ps=2)

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`).
- Stock is the shop's count; 99999 or more is returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
