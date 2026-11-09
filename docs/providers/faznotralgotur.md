# Faz Nötr

Turkish shop for industrial electrics and automation (Siemens, Gemo), <https://www.faznotralgotur.net>. Id: `faznotralgotur`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

**Does not answer from Docker.** The adapter sends this project's usual request. The shop's Cloudflare answers it with 403 "Attention Required" from Docker containers, and lets it through from Node on Windows (checked 2026-11-09). The cause is not known: the public address is the same, and the Node version makes no difference. From Docker, this provider therefore shows as an error in every search, the other providers answer as usual, and `pnpm contract` reports it as failed. To leave it out there, set `DISABLED_PROVIDERS=faznotralgotur`. The shop has been asked whether it prefers to publish a product file or to allow these requests.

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
