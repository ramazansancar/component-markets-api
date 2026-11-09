# Spindlemotoru.com

Turkish shop for CNC spindle motors, inverters and spindle accessories (Hertz, Arel and others), <https://spindlemotoru.com>. Id: `spindlemotoru`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices.  One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards show the price with VAT and the price without it ("KDV Hariç"); both come from the shop.
- Cards carry the brand and the maker's product code.
- An "Ücretsiz Kargo" (free shipping) label gives `extra.freeShipping: true`: 55 of 81 products in five searches. It goes by product, not by price: products without it go up to 9.648,63 TL, and labelled ones start at 4.305,70 TL.
- No stock count on the cards.

## Shipping

Free-shipping threshold: not found; some products ship free, as their label says. Ships from Turkey within Turkey. Deliveries abroad: not known.
