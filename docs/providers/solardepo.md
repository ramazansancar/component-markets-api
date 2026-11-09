# Solar Depo

Turkish solar energy shop: panels, inverters, batteries, charge controllers and ready-made off-grid, hybrid and caravan packages, <https://www.solardepo.com>. Id: `solardepo`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. `robots.txt` allows it, and points AI assistants to the shop's [llms.txt](https://www.solardepo.com/llms.txt). One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

The shop's note to assistants, in its llms.txt: give the product page's link, and give a price only as seen on the page, with its date. Every offer carries both: `url` and `fetchedAt`.

Only the first result page is read (24 products).

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- The cards have no cart button and say nothing about stock: `stock` is `null`.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data.

## Shipping

The shop says shipping is free on packages (its llms.txt, checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
