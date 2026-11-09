# Güneş Dükkan

Turkish solar energy shop: panels, inverters, batteries and solar packages, <https://www.gunesdukkan.com>. Id: `gunesdukkan`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL. Cards show the price with VAT and the price without it ("Vergiler Hariç"); both come from the shop.
- A discount keeps the price before it in `extra.listPrice`.
- An "Out Of Stock" label gives `stock: 0`, `extra.inStock: false`, and the one product page compared says "Stok: Out Of Stock". The cart button stays on the card. Without the label, `extra.inStock: true`, and the 3 pages compared say "Stok: Stokta".
- The search page also lists product modules beside the results; only the results are read.

## Shipping

The shop says shipping is free on every order (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
