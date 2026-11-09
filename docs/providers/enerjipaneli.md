# Enerji Paneli

Turkish shop for solar panels, inverters, batteries and related products, for off-grid systems, <https://www.enerjipaneli.com>. Id: `enerjipaneli`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read.

## Prices and stock

- Cards show TL prices with VAT only. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discount keeps the price before it in `extra.listPriceWithVat`.
- No stock count on the cards: `stock` is `null`, and `extra.inStock` is `true` where the cart button is there. A card marked "Stokta Yok" shows no price: `stock` is `0` and `priceBreaks` is empty.
- `extra.freeShipping` marks products with the shop's free-shipping badge.
- No stock codes or manufacturer part numbers on the cards: `sku` and `mpn` are `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
