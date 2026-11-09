# Global Enerji Marketim

Turkish solar energy shop: panels, inverters, batteries and charge controllers, <https://www.globalenerjimarketim.com>. Id: `globalenerjimarketim`. Runs on IdeaSoft, read through the [IdeaSoft platform adapter](../../src/platforms/ideasoft/api.ts).

## Access

No API. A search reads the search box's suggestion list, `/catalog/search?q=<query>` (JSON, up to ten products with their stock), then the product pages of the best matching ones, which declare the product's prices for the shop's own scripts (`pageParams`). `robots.txt` (the IdeaSoft template) disallows only account, cart and checkout pages. Up to five product pages are read per search, spaced at least 1 s apart and sent with this project's User-Agent. Checked 2026-11-08.

## Prices and stock

- One price per product, no quantity breaks, in TRY. `unitPriceExVat` is `priceWithCurrency - discountWithCurrency`, `unitPriceIncVat` is `salePrice` (what the page shows), `vat.rate` is the shop's own rate (`source: "provider"`). The adapter checks that the three agree. A discounted product carries its price before the discount in `extra.listPriceWithVat`.
- Stock is the shop's count from the suggestion list.
- No manufacturer part numbers: `mpn` is `null`; search by product name.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
