# MKS Elektro Market

Turkish shop for electrics and industrial automation: relays, optocouplers, motor panels, switchgear, lighting and electrical supplies, <https://mkselektromarket.com>. Id: `mkselektromarket`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices.  One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards show the price with VAT and the price without it ("KDV Hariç"); both come from the shop.
- No stock count on the cards.

## Shipping

Free-shipping threshold: not found. Ships from Turkey within Turkey. Deliveries abroad: not known.
