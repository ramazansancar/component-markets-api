# Enerji Paneli

Turkish shop for solar panels, inverters, batteries and related products, for off-grid systems, <https://www.enerjipaneli.com>. Id: `enerjipaneli`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read.

## Prices and stock

- Cards show TL prices with VAT only. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discount keeps the price before it in `extra.listPriceWithVat`.
- No stock count on the cards: `stock` is `null`, and `extra.inStock` is `true` where the cart button is there. A card marked "Stokta Yok" shows no price, but its tracking data (`data-price`) keeps the same figure the shop works out for a product in stock: its USD price, with VAT, at its own rate (125 USD gives 7.650 TL at 51; the April 2026 copy of the page gave 6.750 TL at 45). That is what the offer gives, with `stock: 0` and `extra.priceNotShown: true`: the shop is not selling it at that price right now.
- `extra.freeShipping` marks products with the shop's free-shipping badge.
- No stock codes or manufacturer part numbers on the cards: `sku` and `mpn` are `null`.

## Product details

`get_product` reads the product page, and `GET /ajax/product/<id>`, the endpoint that page calls, for what no page shows: the stock count (`extra.stock`) and the product's own price without VAT (`extra.priceInProductCurrency`). `robots.txt` disallows `/ajax/product/`; this project reads it anyway, when asked, for one product.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
