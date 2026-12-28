# Tunç Enerji

Turkish solar energy distributor, <https://tuncenerji.com>. Id: `tuncenerji`. The shop now identifies [Cube Entegre](https://cubeentegre.com) in its footer. The [adapter](../../src/platforms/cubeentegre/index.ts) uses the canonical domain without `www`.

## Access

The adapter reads all pages of the public search, following the next page number for the same query. [Inverter](https://tuncenerji.com/arama?k=inverter) returned 95 products on four pages and [panel](https://tuncenerji.com/arama?k=panel) listed 97 on five pages. Results are ranked before applying the requested limit. Requests use this project's User-Agent at least 1.5 seconds apart. [Robots file](https://tuncenerji.com/robots.txt). Checked 2026-12-28.

## Prices and stock

- Prices are in TRY. The VAT basis is unknown (verify). Both VAT-specific amounts are null.
- The card shows a category followed by the shop's SKU. The stock label reports availability without a count. A sold-out product can have no price.
- `get_product` reads the first description tab and the product's structured data. The SKU and price matched the cards for the [125 kW inverter](https://tuncenerji.com/tommatech-trio-hybrid-maxi-serisi-uc-faz-hv-125kw-hibrit-inverter) and the [610 Wp panel pallet](https://tuncenerji.com/tommatech-platin-plus-610wp-topcon-half-cut-gunes-paneli-31-adet-1-palet) on 2026-12-28.

## Shipping

Free shipping from 2,000 TL according to the [home page](https://tuncenerji.com) on 2026-12-28. Ships within Turkey. Deliveries abroad: not known.
