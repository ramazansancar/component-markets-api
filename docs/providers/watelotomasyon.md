# Watel Otomasyon

Turkish shop for industrial automation, sensors and electronic modules, <https://watelotomasyon.com.tr>. Id: `watelotomasyon`. Runs on WooCommerce, read through the [WooCommerce platform adapter](../../src/platforms/woocommerce/api.ts).

## Access

WooCommerce's public Store API, `GET /wp-json/wc/store/v1/products?search=<query>&per_page=<n>`: JSON, no key, no session. `robots.txt` allows it; what it disallows is filter and sort URLs and the cart. Checked 2026-11-09.

Only the first result page is read (up to 50 products).

## Prices and stock

- One price per product, no quantity breaks, in TRY, with VAT. The page shows the dollar price beside it as "+ KDV" ("1.990,90 ₺ $33,59 + KDV"), which matches 20% VAT at about 49.4 TL to the dollar; that dollar price is in `otherCurrencyPrices`. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discount keeps the price before it in `extra.listPrice`.
- Stock is the shop's count, read from the order limit (`add_to_cart.maximum`).
- The brand is an attribute ("Marka"), which gives `manufacturer`. Some products have no stock code: `sku` can be `null`. `mpn` is `null`, though codes like `E3F1-RP11` are often the part's own.

## Shipping

Ships from Turkey within Turkey. Deliveries abroad: not known.
