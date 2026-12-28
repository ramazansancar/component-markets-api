# Samm Market

Turkish distributor of single-board computers and modules, <https://market.samm.com>. Id: `samm`. The storefront moved from ikas to [T-Soft](../../src/platforms/tsoft/api.ts).

## Access

The adapter reads the public [search page](https://market.samm.com/arama?q=raspberry+pi) and its embedded `PRODUCT_DATA` entries. It requests the next `pg` page as needed to fill the offer limit. The shop returned 16 products per full page. For stock-only searches it adds `stock=1`. Requests use the project's User-Agent and are spaced at least 1.5 seconds apart. [Robots file](https://market.samm.com/robots.txt). Checked 2026-12-28.

For `raspberry pi 5` alone, the first two pages contained no standalone boards. The adapter first checks [the capacity search](https://market.samm.com/arama?q=raspberry+pi+5+gb) for exact matches and plain capacity variants, then fills any remaining places from the original search, without duplicates. More specific queries go straight to the shop. Both [8GB](https://market.samm.com/arama?q=raspberry+pi+5+8gb) and [8 GB](https://market.samm.com/arama?q=raspberry+pi+5+8+gb) matched the board on 2026-12-28.

## Prices and stock

- The shop quotes TRY before and after VAT. `unitPrice` and `unitPriceExVat` use `sale_price`, `unitPriceIncVat` uses `total_sale_price`, and the VAT rate comes from the shop. The previous ikas adapter used a VAT-inclusive `unitPrice` and an assumed rate.
- The price before a discount, when present, is in `extra.listPriceWithVat`. Sold-out products may still have a price. The availability flag and non-negative stock count are independent of the price.
- `sku` is the shop's product code. Supplier codes and internal barcode labels are not used as manufacturer part numbers. `get_product` reads the product's structured data and description tab. Checked against the [8 GB board](https://market.samm.com/raspberry-pi-5-8-gb) and [Pi 500 kit](https://market.samm.com/raspberry-pi-500-masaustu-set) on 2026-12-28.

## Shipping

Ships within Turkey. Free shipping from 1,500 TL according to the [storefront banner](https://market.samm.com) on 2026-12-28. Deliveries abroad: not known.
