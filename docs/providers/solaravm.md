# SolarAVM

Turkish solar energy shop: inverters, panels, batteries, lighting and off-grid packages, <https://solaravm.com>. Id: `solaravm`. Runs on nopCommerce, read through the [nopCommerce platform adapter](../../src/platforms/nopcommerce/api.ts).

## Access

No key. The adapter calls the JSON endpoint behind the shop's search box, `GET /instantSearchFor?q=<query>`: ten products an answer, best matches first. `robots.txt` disallows the search result page (`/search?`), which is not used, and leaves this endpoint open. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Search terms can occur only in the technical description. For example, the first ten [MPPT results](https://solaravm.com/instantSearchFor?q=mppt) on 2026-12-28 mentioned MPPT in the description but omitted it from the title. The relevance check accepts a complete phrase in the visible text of a returned product's description. The response keeps the short product title.

## Prices and stock

- Prices are in TL, as the shop writes them. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`. A product whose buy button the shop disables has `extra.buyable: false`.
- The search says nothing about stock: `stock` is `null`. The product page states it ("Stok durumu: Stokta var").
- `sku` is the shop's code (`ep-SRT-1.5K-MPPT`), often with the maker's model in it.
- `get_product` reads the product page's full description, with its technical table.

## Shipping

Free-shipping threshold: not looked up. Ships from Turkey within Turkey. Deliveries abroad: not known.
