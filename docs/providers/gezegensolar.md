# Gezegen Solar

Turkish solar energy shop: panels, inverters, batteries, solar pumps and ready-made packages, <https://www.gezegensolar.com>. Id: `gezegensolar`. Its own storefront, read by [its own adapter](../../src/providers/gezegensolar/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `/arama?q=<query>` (24 products), rendered on the server: each card's name, brand, price, price before a discount and "Tükendi" badge. The search box's own endpoint, `/ajax/arama`, gives eight products at most, without brand or stock, so it is not used. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

## Prices

- Prices are in TL with VAT: all 13 product pages checked say "KDV dahil" beside the price. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`). Not checked in a cart.
- A card's price matched its product page on all 8 products without a starting price, fetched at the same moment.
- "...'den başlayan" on a card is a starting price: `extra.priceFrom: true`. Of 8 such products compared, the product page's figure was the same on 4 and about 0.4 percent higher on 4 (94.202,37 against 94.602,19). `get_product` returns the page's figure.
- A discount's earlier price is in `extra.listPrice`.

## Stock

- A card says only whether a product is sold out. Without "Tükendi": `extra.inStock: true`, and all 13 product pages checked said "Stokta" too.
- With "Tükendi" on a plain product: `stock: 0`, price kept. The 5 pages checked say "Bu ürün şu anda stokta yok."
- With "Tükendi" on a product with a starting price, the card and the page disagree: both pages checked say "✓ Stokta". The offer has `extra.soldOutOnCard: true` and claims neither; `get_product` gives the page's word.
- `get_product` gives the page's stock note in `extra.stockText`, and the count when it states one ("✓ Stokta — son 2 ürün": `extra.stock: 2`).

## Codes

Cards carry no product code: `sku` and `mpn` are empty in search. `get_product` reads the product page's schema.org data: `sku` always on the pages checked, `mpn` on some (`SCPM550-25/6B`).

## Shipping

The shop's [delivery terms](https://www.gezegensolar.com/teslimat-ve-kargo-kosullari) state no threshold: the fee depends on weight, carrier and address and is shown before the order is confirmed, freight is stated on the product page or before the order, and free-shipping campaigns are stated on the product or campaign page. None seen on the pages checked. Ships from Turkey within Turkey. Deliveries abroad: not known.
