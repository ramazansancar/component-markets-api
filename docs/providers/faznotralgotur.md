# Faz Nötr

Turkish shop for industrial electrics and automation (Siemens, Gemo), <https://www.faznotralgotur.net>. Id: `faznotralgotur`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

**Not listed yet.** The shop's Cloudflare answers requests from this project's Docker image (Node 26) with 403 "Attention Required", while the same request from Node 22 on the same machine gets through (2026-11-09). The adapter is tested on saved pages; it is one line in `src/providers/registry.ts` away from being listed.

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL and shown without VAT ("+ KDV"). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discount keeps the price before it in `extra.listPrice`, also without VAT.
- Cards have no cart button and say nothing about stock: `stock` is `null`.
- `sku` is the product's model code, `manufacturer` the card's brand. `mpn` is `null`, though model codes are often the manufacturer's (3RU1116-0HB0).

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
