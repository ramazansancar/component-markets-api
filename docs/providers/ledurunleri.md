# LED Ürünleri

Turkish shop of Öztürk Elektronik for LEDs, LED drivers and power supplies, with some components, <https://www.ledurunleri.com>. Id: `ledurunleri`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` disallows search pages for every crawler; this project reads search pages anyway. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards lead with the price without VAT and show the price with VAT under it; both come from the shop, and the rate is worked out from the two.
- A discount keeps the price before it in `extra.listPrice`, with VAT, as the shop writes it.
- A card marked "Stokta Yok" gives `stock: 0`. Otherwise `stock` is `null` and `extra.inStock` is `true`.
- `sku` is the shop's code (LED.02017) and `manufacturer` the card's brand. `mpn` is `null`.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
