# Robotistan

Turkish maker and robotics shop, <https://www.robotistan.com>. Id: `robotistan`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, which `robots.txt` allows, and takes the product data the page embeds for its own analytics (`PRODUCT_DATA.push(...)`). The storefront's JSON service (`/srv/service/`) and `ajax.php` are disallowed in `robots.txt` and are not used. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

The adapter uses the storefront's displayed result count to request `ps=2` and subsequent result pages when it needs more offers for the requested limit. Checked 2026-12-07. [Second search page](https://www.robotistan.com/arama?q=esp32&ps=2)

Exact SKU or model matches come first, followed by exact titles and titles consisting of the query plus a memory or storage capacity (such as `16 GB`). The search limit applies after this ordering. Products with the same match priority stay in the shop's order.

## Prices and stock

- One price per product, no quantity breaks, in TRY. Both views come from the page itself: `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price` (what the page shows), and `vat.rate` is the shop's own rate (`source: "provider"`). `unitPrice` is the price without VAT, matching `priceBasis.vat: "excluded"`.
- Prices are converted by the shop from each product's own base currency (`USD`, `EUR`) to TRY.
- Products out of stock come without a price and are returned with none. A product in stock without one is one the shop has not priced: on 2026-11-15 "Raspberry Pi 4 Uyumlu Güç Adaptörü" had stock 1, its card showed no price and no cart button, and its page said "0 TL". Such products are left out. Only a page where no product in stock has a price is taken as a format change.
- Stock is the shop's count. A count of 99999 or more is the shop's way of saying "in stock" and is returned as `stock: null` with `extra.inStock: true`.
- No manufacturer part numbers: `mpn` is `null`; search by product name.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
