# Robocombo

Turkish maker shop for drones, Raspberry Pi, Arduino and robotics parts, <https://robocombo.com>. Id: `robocombo`. Runs on ikas, read through the [ikas platform adapter](../../src/platforms/ikas/api.ts).

## Access

No API of its own. The shop's pages load products in the browser from the ikas storefront API (`https://api.myikas.com/api/sf/graphql`), and the adapter asks it the same way: it reads the storefront's public client settings from a page of the shop (`__NEXT_DATA__`, kept for 12 hours), then sends `searchProducts` with the public storefront key every visitor's browser sends. `robots.txt` (the ikas template) disallows admin, cart, checkout and account pages and `/_next/data/`, none of which is used. Requests are sent with this project's User-Agent. Checked 2026-11-08.

Only the first result page is read (up to 50 results), in the API's relevance order.

## Prices and stock

- One price per variant, no quantity breaks, in TRY, with VAT ("Fiyatlarımıza KDV dahildir" on product pages). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- A discounted product carries its price before the discount in `extra.listPriceWithVat`.
- Stock is the count at the storefront's stock locations; a product with no stock entry is out of stock. Barcodes are in `extra.barcodes`.
- Some products carry the shop's own brand (`manufacturer: "Robocombo"`).
- No manufacturer part numbers in search results: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey; free shipping from 2000 TL (product pages, 2026-11-08). Deliveries abroad: **(verify)**.
