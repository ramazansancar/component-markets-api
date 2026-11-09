# Acil Komponent

Turkish shop for electronic components, sensors and modules, <https://www.acilkomponent.com>. Id: `acilkomponent`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are shown in **US dollars**, so they cannot be compared with TL prices as they stand.
- Cards show the price with VAT and no other figure. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`), which matches the shop's product pages ($0,55 and $0,46 without VAT).
- `moq` is the minimum the card's cart button orders (2 on some products).
- No stock count on the cards: `stock` is `null`, and `extra.inStock` is `true` where the cart button is there.
- No stock codes or brands on the cards: `sku`, `mpn` and `manufacturer` are `null`.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
