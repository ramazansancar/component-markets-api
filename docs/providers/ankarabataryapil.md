# Ankara Batarya Pil

Turkish shop for batteries, cells, LiFePO4 packs, inverters and solar packages, <https://ankarabataryapil.com>. Id: `ankarabataryapil`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` disallows the search route; its comments give a search-engine reason, so this project reads search pages anyway. The shop redirects them to an address of its own (`/arama/<query>`). One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards show the price with VAT and the price without it ("Vergiler Hariç"); both come from the shop.
- No stock count on the cards. A "Tükendi" label gives `stock: 0`, `extra.inStock: false`. Most results carry it (61 of 70 products in two searches), the product page read shows the same label, and the cart button stays on the card. The site's banner also asks people to check stock by phone before coming to the shop ("MUTLAKA STOK SORUNUZ").

## Shipping

The shop mentions discounted shipping; no free-shipping threshold found. Ships from Turkey within Turkey. Deliveries abroad: not known.
