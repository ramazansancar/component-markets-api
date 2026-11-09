# Faz Nötr

Turkish shop for industrial electrics and automation (Siemens, Gemo), <https://www.faznotralgotur.net>. Id: `faznotralgotur`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

**Not listed yet.** The shop's Cloudflare answers requests from Docker containers with 403 "Attention Required" (`node:22-alpine`, `node:24-alpine`, `node:24-slim`, `node:26-alpine`), while the same request from Node 22 on the Windows host gets through (2026-11-09). `curl` with the same User-Agent gives the same split, from the same public address: so it is neither the Node version nor the network. The two differ in how they connect (TLS 1.3 and HTTP/2 from the container, TLS 1.2 and HTTP/1.1 from the host); The User-Agent counts too: from the host, this project's gets 200 while curl's default and an empty one get 403. So the rule weighs both. No attempt is made to get around it. The adapter is tested on saved pages; it is one line in `src/providers/registry.ts` away from being listed. The shop is being asked whether it prefers to publish a product file, as Robiz does, or to allow this project's requests; it will be listed according to its answer.

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Product pages are not read. Checked from the Windows host, 2026-11-09.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL and shown without VAT ("+ KDV"). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`), which matches the product pages ("563,40TL + KDV", "KDV Dahil: 676,08TL").
- A discount keeps the price before it in `extra.listPrice`, also without VAT.
- Cards have no cart button and say nothing about stock: `stock` is `null`.
- `sku` is the product's model code, `manufacturer` the card's brand. `mpn` is `null`, though model codes are often the manufacturer's (3RU1116-0HB0).
- `get_product` reads the brand and product code from the page. Many products have no description of their own: the page's schema.org text is then a generic sentence about the product's name, not technical data.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
