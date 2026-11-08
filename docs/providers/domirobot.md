# Domirobot

Turkish maker shop for robotics, Arduino and SparkFun / DFRobot modules, <https://www.domirobot.com>. Id: `domirobot`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway, one page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages, `/ajax/product/` and `/api/` are not used. Checked 2026-11-08.

Only the first result page is read (20 products).

## Prices and stock

- The shop prices products in USD and shows that price without VAT ("15,00 USD + KDV"); it is in `extra.priceInProductCurrency`. The offer's price is the card's TL price with VAT ("909,00 TL"), converted by the shop at its own rate. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- Many products are discounted; the price before the discount is in `extra.listPriceInProductCurrency`.
- No stock count on the cards: search results list products that can be ordered, so `stock` is `null` and `extra.inStock` is `true`. A low-stock badge sets `extra.lowStock`, a same-day shipping badge `extra.sameDayShipping`.
- No stock codes or manufacturer part numbers on the cards: `sku` and `mpn` are `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
