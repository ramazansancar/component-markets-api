# Faz Nötr

Turkish shop for industrial electrics and automation (Siemens, Gemo), <https://www.faznotralgotur.net>. Id: `faznotralgotur`. Runs on OpenCart, read through the [OpenCart platform adapter](../../src/platforms/opencart/api.ts).

On 2026-12-28 the same [relay search](https://www.faznotralgotur.net/index.php?route=product%2Fsearch&search=role&limit=40) returned a Cloudflare HTTP 403 in Linux Docker and worked with native Node.js on Windows. Both used this project's User-Agent. The cause is unknown. The adapter reports the denial to callers. For a local check on Windows, run `pnpm contract faznotralgotur` directly.

## Access

No API. The adapter reads the search result page, `index.php?route=product/search&search=<query>&limit=40`, and takes each product card's name, link and prices. `robots.txt` allows search pages. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Only an explicit detail lookup reads the product page. Checked on Windows, 2026-12-28.

Only the first 40 results are read, ranked by how much of the query their name and code mention.

## Prices and stock

- Prices are in TL and shown without VAT ("+ KDV"). The price with VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`), which matches the product pages ("563,40TL + KDV", "KDV Dahil: 676,08TL").
- Undiscounted cards can use a single price. A discount keeps the price before it in `extra.listPrice`, also without VAT.
- Cards have no cart button and say nothing about stock: `stock` is `null`.
- `sku` is the product's model code, `manufacturer` the card's brand. `mpn` is `null`, though model codes are often the manufacturer's (3RU1116-0HB0).
- `get_product` reads the brand and product code from the page. Many products have no description of their own: the page's schema.org text is then a generic sentence about the product's name, not technical data.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
