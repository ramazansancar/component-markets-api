# Özdisan

Turkish electronic component distributor, <https://www.ozdisan.com>. Id: `ozdisan`.

## Access

No documented public API. The adapter calls the same JSON endpoints the site's own web app uses, without a login or key:

| Endpoint | Used for |
| --- | --- |
| `POST /api/categories/categories` with `{ "filters": { "search": "<query>" } }` | Categories holding matches, with product counts |
| `POST /api/ps` with `{ "type": "GetListData", "catSequenceId": "<id>", "search": "<query>", "pagination": {...}, "currencyCode": "TRY" }` | Products in one category with price breaks and stock. `catSequenceId` is required |

A search costs one category request plus one list request for each of the busiest categories until enough offers are found, at most three. When a query names one product exactly ("raspberry pi 5 8gb", checked 2026-11-15), the category request answers with no counts and no categories, only `redirectVariantUrl` (`<category slug>-<catSequenceId>/<product slug>-<code>`, the page the site's own search jumps to); the list request then runs on that category. Requests to `www.ozdisan.com` are spaced at least 500 ms apart and sent with this project's User-Agent.

`robots.txt` disallows `/api/` and `/*search=` for crawlers, which keeps these endpoints out of search engine indexes; there is no other way to search the site, whose own search page calls them. This adapter only calls them when a user searches, a few requests per search, spaced and cached, and never touches account, cart or order paths.

The endpoints were found by [mert-ozkul/ozdisan-mcp](https://github.com/mert-ozkul/ozdisan-mcp) (MIT); this adapter relies on that work for where to look, and was checked against the live site on 2026-11-08. Being undocumented, they can change at any time: the adapter's schemas then report a `provider_schema_changed` warning.

## Product details

`get_product` reads the product page's schema.org data: part number, brand and the parametric table (package, supply voltage, temperature range and so on). `robots.txt` allows product pages. The datasheet link is on the search offer.

## Prices and stock

- Prices are guest list prices **without VAT**, in TRY. Business accounts may see different prices. (Per ozdisan-mcp, which derives it from the site's own price breakdown; checked 2026-11-08.)
- `unitPriceExVat` is the quoted price. The list endpoint gives no VAT rate, so `unitPriceIncVat` uses Turkey's standard 20% and the offer says so with `vat.source: "standard-rate"`.
- Price breaks, stock, minimum order quantity, order multiple, packaging and MPQ come from the list endpoint. When the site hides prices (`availability.isShowPrice: false`, seen on out-of-stock items) the `prices` field is left out of the response and the offer has no price breaks; hidden stock gives `stock: null`. A missing `prices` field on a product whose price is shown is reported as a format change.
- `sku` is Özdisan's product code (the number ending product URLs); `mpn` is the manufacturer part number.
- Lead time and lifecycle are only on product pages and are `null` in search results.

## Shipping

Stock ships from Turkey. Deliveries outside Turkey: not known. Customs model `LOCAL`.

## Not yet

- `byMpn` and `bySku` (product page and price endpoints; see ozdisan-mcp's `getProductPage` and `/api/products/variantPrice`).
- USD and EUR prices, which the list endpoint also offers through `currencyCode`.
