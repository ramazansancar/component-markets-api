# Direnç.net

Turkish electronic components and maker shop, <https://www.direnc.net>. Id: `direnc`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, which `robots.txt` allows, and takes the product data the page embeds for its own analytics (`PRODUCT_DATA.push(...)`). The storefront's JSON service (`/srv/service/`) and `ajax.php` are disallowed in `robots.txt` and are not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

The adapter uses the storefront's next-page link to request `ps=2` and subsequent pages only when needed to reach the offer limit. Checked 2026-12-28. [Second search page](https://www.direnc.net/arama?q=esp32&ps=2)

## Prices and stock

- One price per product, no quantity breaks, in TRY. Both views come from the page itself: `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), and `vat.rate` is the shop's own rate (`source: "provider"`). `unitPrice` is the price without VAT, matching `priceBasis.vat: "excluded"`.
- Prices are converted by the shop from each product's own base currency (`USD`, `EUR`) to TRY.
- Stock is the shop's count. A count of 99999 or more is the shop's way of saying "in stock" (common here: most ICs show it) and is returned as `stock: null` with `extra.inStock: true`; `extra.inStock` follows the page's own `available` flag.
- No manufacturer part numbers: `mpn` is `null`; search by product name.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
