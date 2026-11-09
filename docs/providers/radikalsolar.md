# Radikal Solar

Turkish solar energy shop: panels, inverters, charge controllers, batteries and packages, <https://market.radikalsolar.com> (radikalsolar.com is the company's own site, without a shop). Id: `radikalsolar`. Its own Next.js storefront, read by [its own adapter](../../src/providers/radikalsolar/api.ts).

## Access

No key. The adapter reads the search result page, `/arama?q=<query>`, rendered on the server: its products are in the page's data (`self.__next_f`), with code, brand, category, price and stock. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

## Prices and stock

- The shop keeps prices in **US dollars**, and each product states its VAT rate and whether the price includes it (on the products seen: 20%, included). Offers are in USD as the shop keeps them; the product page shows the shop's TL conversion.
- `extra.inStock` from the product's stock flag; no count. Some products leave the flag out, and then `stock` is `null`.
- `sku` is the shop's stock code (`ELZ-1411001`).
- `get_product` reads the product page: description, and its technical table (schema.org `additionalProperty`).

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
