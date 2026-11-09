# Komponentci

Turkish electronic components and modules shop, <https://www.komponentci.net>. Id: `komponentci`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. `/api/` is not used. Checked 2026-11-08.

Only the first result page is read (20 products).

## Prices and stock

- The shop prices products in their own currency, mostly USD, and shows that price without VAT ("13,09 USD + KDV"); it is in `extra.priceInProductCurrency`. The offer's price is the card's TL price with VAT ("790,16 TL"), converted by the shop at its own rate. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`); on the cards seen it matches the shop's own figures.
- A discount keeps the price before it in `extra.listPriceInProductCurrency`.
- No stock count on the cards: search results list products that can be ordered, so `stock` is `null` and `extra.inStock` is `true`. A low-stock badge sets `extra.lowStock`, a same-day shipping badge `extra.sameDayShipping`.
- No stock codes or manufacturer part numbers on the cards: `sku` and `mpn` are `null`.

## Product details

`get_product` reads the product page, and `GET /ajax/product/<id>`, the endpoint that page calls, for what no page shows: the stock count (`extra.stock`) and the product's own price without VAT (`extra.priceInProductCurrency`). `robots.txt` disallows `/ajax/product/`; this project reads it anyway, when asked, for one product.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
