# Özdisan

Turkish electronic component distributor, <https://www.ozdisan.com>. Id: `ozdisan`.

## Access

The adapter requests the site's category search (`POST /api/categories/categories` with a search term under `filters.search`). The original category lookup comes from [mert-ozkul/ozdisan-mcp](https://github.com/mert-ozkul/ozdisan-mcp) (MIT). The adapter then reads the [public category listing](https://www.ozdisan.com/ps/programlanabilir-zamanlayici-ve-osilator-entegreleri-211?s=NE555&pageSize=5) for up to three categories, busiest first. Its `s` parameter filters the products. The adapter checks the filter echoed in the page data before accepting any offers. Checked 2026-12-28.

A single match may redirect to a product page. The adapter uses its stock code to select that specific item from a broader category search, for example [CH340](https://www.ozdisan.com/ps/arayuz-kontrolor-entegreleri-227?s=CH340) for CH340G. This costs up to two additional listings per category. Each listing is limited to 50 items. A part absent from these listings is omitted.

Requests use the project User-Agent and are spaced at least 1.5 seconds apart. [robots.txt](https://www.ozdisan.com/robots.txt) disallows indexing the API and search queries. The adapter only makes read-only lookups for user searches. No account is needed.

## Product details

`get_product` reuses technical specifications, the manufacturer, datasheet link and prices from the public table for recently returned products. The adapter keeps up to 500 details for 15 minutes. For an address outside this cache it reads schema.org data from the product page. Direct product page access can return HTTP 403.

## Prices and stock

- Prices are guest list prices **without VAT**, in TRY. Business accounts may see different prices. (Per ozdisan-mcp, which derives it from the site's own price breakdown; checked 2026-11-08.)
- `unitPriceExVat` is the quoted price. The listing gives no VAT rate, so `unitPriceIncVat` uses Turkey's standard 20% and the offer says so with `vat.source: "standard-rate"`.
- Price breaks, stock, minimum order quantity, order multiple, packaging and MPQ come from the product table. When the site hides prices (`availability.isShowPrice: false`, seen on out-of-stock items) the `prices` field is left out of the response and the offer has no price breaks; hidden stock gives `stock: null`. A missing `prices` field on a product whose price is shown is reported as a format change.
- `sku` is Özdisan's product code (the number ending product URLs); `mpn` is the manufacturer part number.
- Lead time and lifecycle are only on product pages and are `null` in search results.

## Shipping

Stock ships from Turkey. Deliveries outside Turkey: not known. Customs model `LOCAL`.

## Not yet

- `byMpn` and `bySku` (product page and price endpoints; see ozdisan-mcp's `getProductPage` and `/api/products/variantPrice`).
- Selecting a currency other than the one the shop displays.
