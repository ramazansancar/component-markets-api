# SolarFırsat

Turkish solar energy shop: inverters, panels, batteries and charge controllers, <https://www.solarfirsat.com>. Id: `solarfirsat`. Runs on PlatinMarket, read through the [PlatinMarket platform adapter](../../src/platforms/platinmarket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?tip=1&kat=0&word=<query>` (ISO-8859-9), and takes each product card's name, link and prices. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read.

## Prices and stock

- Products are priced in USD and shown without VAT ("11.232,25 USD + KDV"), in `otherCurrencyPrices`. The offer's price is the card's TL price with VAT, converted by the shop at its own rate. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- No stock count on the cards: `stock` is `null`, and `extra.inStock` is `true` where the cart button is there.

## Product details

`get_product` reads the product page, and `GET /ajax/product/<id>`, the endpoint that page calls, for the stock count (`extra.stock`) and the product's own price.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
