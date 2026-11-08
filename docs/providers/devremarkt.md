# Devremarkt

Turkish shop for Arduino, ESP32, STM32, sensors, modules and components, <https://www.devremarkt.com>. Id: `devremarkt`. Its own PHP storefront; the adapter is in [src/providers/devremarkt](../../src/providers/devremarkt/api.ts).

## Access

No API. The adapter reads the search result page, `/arama/?s=1&q=<query>`, rendered on the server, and takes each product card's name, link and prices. `robots.txt` disallows `/*?s=` for crawlers, to keep search pages out of search engines' indexes; this project reads them anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. The live search (`POST /includes/template/helper/live_search.php`) gives names and links but no prices and is not used. Checked 2026-11-08.

Only the first result page is read (10 to 12 products). The shop's search is fuzzy: a query that matches nothing can still return a product.

## Prices and stock

- Card prices are in TRY **without VAT**: the product page shows the same figure as "İndirimli Fiyatı" and the price with 20 % VAT in its table headed "(KDV Dahil)". `unitPriceIncVat` is the card price plus 20 %, rounded to the kuruş like the shop's table (`vat.source: "standard-rate"`).
- Quantity breaks at 10, 50 and 100 units (7 %, 10 %, 15 % off): the "TOPTAN AVANTAJI" table on product pages, the same on every product checked (2026-11-08). They are applied to every offer and marked `extra.quantityBreaks: "shop-wide table"`; a product with different breaks on its own page would not be noticed.
- A discount keeps the price before it, without VAT, in `extra.listPrice`.
- No stock count on the cards: a product in stock has `stock: null` and `extra.inStock: true`; "Stokta Yok" gives `stock: 0` and no price.
- Stock codes and manufacturer part numbers are on product pages only: `sku` and `mpn` are `null`.

## Shipping

Ships from Turkey within Turkey; free shipping from 1500 TL (product pages, 2026-11-08). Deliveries abroad: **(verify)**.
