# Robolink Market

Turkish maker, robotics and 3D printing shop, <https://www.robolinkmarket.com>. Id: `robolinkmarket`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, which `robots.txt` allows, and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). `/srv/`, `/srv/service/`, `ajax.php` and pagination (`&pg=`) are disallowed in `robots.txt`, so only the first result page is read and the JSON service is not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`).
- Stock is the shop's count; 99999 or more is returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
