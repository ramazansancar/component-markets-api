# ALPGEN Robotics

Turkish shop for Arduino starter kits, children's coding sets and robotics parts, <https://www.alpgenrobotics.com>. Id: `alpgenrobotics`. Runs on superKET, read through the [superKET platform adapter](../../src/platforms/superket/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. `robots.txt` disallows `/arama` for every crawler; this project reads search pages anyway. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read (24 products).

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- The cards have no cart button and say nothing about stock: `stock` is `null`.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data (stock code, barcode, brand).

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
