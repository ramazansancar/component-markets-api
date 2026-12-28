# e-komponent

Turkish electronic components shop, <https://www.e-komponent.com>, which describes itself as DigiKey's sole authorised partner in Turkey. Id: `e-komponent`. Runs on T-Soft, read through the [T-Soft platform adapter](../../src/platforms/tsoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?q=<query>`, which `robots.txt` allows, and takes the product data the page embeds (`PRODUCT_DATA.push(...)`). `ajax.php` is disallowed in `robots.txt`; the JSON service is not used either. Requests are spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-08.

The adapter uses the storefront's next-page link to request `pg=2` and subsequent pages only when needed to reach the offer limit. Checked 2026-12-28. [Second search page](https://www.e-komponent.com/arama?q=led&pg=2)

## Prices and stock

- One price per product, no quantity breaks, in TRY, converted by the shop from USD. `unitPriceExVat` is `sale_price`, `unitPriceIncVat` is `total_sale_price`, `vat.rate` is the shop's own rate (`source: "provider"`).
- The shop sends a quantity of 1 for every product (all 20 results of a search, 2026-11-08): it is an availability flag, not a count. The adapter returns `stock: null` and `extra.inStock`.
- Product names are long descriptions; `mpn` is `null`, though the manufacturer part number often appears in the name.

## Shipping

Sold in Turkey. Where the stock ships from (Turkey, or the US through DigiKey) and delivery times: not known.
