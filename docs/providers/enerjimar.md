# Enerjimar

Turkish solar energy shop: charge controllers, inverters, batteries, panels and accessories, <https://enerjimar.com>. Id: `enerjimar`. Runs on akıllıticaret, read by [the platform adapter](../../src/platforms/akilliticaret/api.ts).

## Access

No key. The adapter reads the search result page, `/search?keyword=<query>`, rendered on the server: its products are in the page's data (`self.__next_f`), with stock code, brand, stock, prices with and without VAT, and the shop's prices in other currencies. (The same page also takes `q`, but then lists the newest products whatever the query.) One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

## Prices and stock

- Each product carries its price with and without VAT, both from the shop; the rate is worked out from the two (20% on the products seen). The page shows the price with VAT.
- `otherCurrencyPrices`: the shop's own USD, EUR and GBP prices, without VAT, with the list price when it is higher.
- `extra.listPrice`: the crossed-out price with VAT, when the product is discounted.
- `stock` is the shop's count. Round counts (99, 100, 999) may be placeholders rather than counted stock (verify).
- `sku` is the shop's stock code (`MC2420`), which on the products seen is the maker's model code.
- `get_product` reads the product page: code, barcode and brand from its schema.org data, and the description from the page's data. Some products describe their specifications in pictures; their addresses are in `extra.descriptionImages`.

## Shipping

Free-shipping threshold: not looked up. The product pages say "Kargo: Aynı gün" (shipped the same day). Ships from Turkey within Turkey. Deliveries abroad: not known.
