# CKS Enerji

Turkish solar energy shop: panels, inverters, lithium batteries and charge controllers, <https://cksenerji.com>. Id: `cksenerji`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages; the shop redirects them to an address of its own (`/ara/<query>`). One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards show the price with VAT and the price without it ("Vergiler Hariç"); both come from the shop.
- No stock count on the cards. An "Ön sipariş" (pre-order) label is passed on in `extra.stockText`, with no claim either way.
- An "Ücretsiz Kargo" label gives `extra.freeShipping: true`: 92 of 98 products in six searches. Labelled products cost 1.621,19 TL and up, the 6 without it 979,20 TL at most. The shop's own 750 TL threshold is in `terms`; how the label relates to it is not known.

## Shipping

Free shipping from 750 TL (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
