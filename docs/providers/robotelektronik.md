# Robot Elektronik

Turkish shop for development boards, sensors and modules, a Keyestudio reseller, <https://robotelektronik.com>. Id: `robotelektronik`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>&wmc-currency=TRY`: JSON, no key, no session. `robots.txt` allows it. Checked 2026-11-09.

`wmc-currency=TRY` is needed. The shop runs a multi-currency plugin, and without it the Store API answers in **whole US dollars**: a DHT11 module the page sells for 21 TL comes back as $1, about 2.4 times too much. With it the API gives the price on the page.

## Prices and stock

- One price per product, no quantity breaks, in whole TL as the page shows them.
- **VAT is not known (verify):** no page or cart notice was checked that says whether prices include it, and the page's structured data says `valueAddedTaxIncluded: false`. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- `sku` is the shop's code (`RBEL0293`) or Keyestudio's (`KS0034`). The brand `OEM` gives `manufacturer: null`, with the text in `extra.brand`. `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: **(verify)**.
