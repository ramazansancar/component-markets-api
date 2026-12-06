# Samm Market

Turkish distributor of single-board computers and modules (an approved Raspberry Pi reseller in Turkey), <https://market.samm.com>. Id: `samm`. Runs on ikas, read through the [ikas platform adapter](../../src/platforms/ikas/api.ts).

## Access

No API of its own. The shop's pages load products in the browser from the ikas storefront API (`https://api.myikas.com/api/sf/graphql`), and the adapter asks it the same way: it reads the storefront's public client settings from a page of the shop (`__NEXT_DATA__`, kept for 12 hours), then sends `searchProducts` with the public storefront key every visitor's browser sends. `robots.txt` (the ikas template) disallows admin, cart, checkout and account pages and `/_next/data/`, none of which is used. Requests are sent with this project's User-Agent. Checked 2026-11-08.

The adapter reads up to 50 products from the first result page in one request. It promotes exact stock codes, exact titles and plain capacity variants before applying the requested offer limit. Equal matches keep the API's order.

For a standalone Raspberry Pi 5 capacity search, the adapter sends `8 GB` when the query says `8GB`. Samm's storefront indexes those boards with a space before the unit. It uses joined spellings for some kits and SSDs. Checked 2026-12-07.

## Prices and stock

- One price per variant, no quantity breaks, in TRY, with VAT: what the shop shows. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`); the product page shows the same figure ("+ KDV").
- Samm sells at a price list of its Turkish storefront; the adapter reads the price at that list. The base prices underneath are labelled TRY but are dollar amounts and are never used.
- A discounted product carries its price before the discount in `extra.listPriceWithVat`.
- Stock is the count at the storefront's stock locations. Barcodes (EAN) are in `extra.barcodes`.
- No manufacturer part numbers in search results: `mpn` is `null`.

## Shipping

Ships from Turkey within Turkey; free shipping from 1500 TL (shop's banner, 2026-11-08). Deliveries abroad: not known.
