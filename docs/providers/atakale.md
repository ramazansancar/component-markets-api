# Atakale

Turkish shop for solar energy and electrical supplies: inverters, panels, batteries and charge controllers, <https://www.atakale.com>. Id: `atakale`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL, as the card shows them; the price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`), as the card does not show it.
- No stock count on the cards.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
