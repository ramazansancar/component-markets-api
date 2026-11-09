# Radikal Solar

Turkish solar energy shop: panels, inverters, charge controllers, batteries and packages, <https://market.radikalsolar.com> (radikalsolar.com is the company's own site, without a shop). Id: `radikalsolar`. Its own storefront, read by [its own adapter](../../src/providers/radikalsolar/api.ts).

## Access

No key. `robots.txt` disallows the search page (`/arama`) and `/api/`, lists every product in the sitemap and leaves product pages open. So a search matches the query against the product addresses in the sitemap, kept for 12 hours, and reads the product pages of the best five matches. Every word of the query has to appear in the address, which holds the brand, model and stock code. Requests are spaced at least 1 s apart and sent with this project's User-Agent. Checked 2026-11-09.

`robots.txt` also allows `/api/merchant-feed/`, a product feed whose address was not found. Should it turn up, it would be the better source.

## Prices and stock

- Prices come from the product page's schema.org data, in TL with VAT. The page itself shows them without VAT ("₺3.492,11 + KDV"), which matches at 20%. The price without VAT is worked out at that rate (`vat.source: "standard-rate"`).
- `extra.inStock` from schema.org availability; no count.
- `sku` is the shop's stock code (`ELZ-1411001`).
- `get_product` reads the same page's description and its technical table (schema.org `additionalProperty`).

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
