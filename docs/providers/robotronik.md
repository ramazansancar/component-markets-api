# Robotronik

Turkish shop for Arduino, sensors, modules, development boards, motors and components, run by Atıl Elektronik, <https://www.robotronik.com.tr>. Id: `robotronik`. Runs on softtr, read through the [softtr platform adapter](../../src/platforms/softtr/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `index.php?pagename=search&q=<query>` (28 products; more on `&pages=2` and on), and takes each product card's name, link, price and sold-out badge. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. robots.txt allows everything. Checked 2026-11-10.

## Prices

- Prices are in TL with VAT: every product page checked (12) says "(KDV Dahil)" beside the price. The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`). Not checked in a cart.
- Amounts are written the English way, sign first: "₺ 1,038.68".
- A card's price matched its product page on all 10 products fetched at the same moment. Prices change from day to day (236.34 on 2026-11-09, 236.84 the next day).
- No card had a price before a discount (233 cards over ten searches).

## Stock

- A sold-out card has a "Tükendi" badge and keeps its "Sepete Ekle" button: `stock: 0`, `extra.inStock: false`. Both sold-out cards seen were "OutOfStock" with "Kalan Stok Miktarı: 0" on their pages. Sold-out cards come last in the results.
- Other cards are `extra.inStock: true`, no count.
- `get_product` reads the count the product page states, "Kalan Stok Miktarı: 9", into `extra.stock` (on all 30 pages checked).

## Codes

The product code ("Ürün Kodu", A0819) ends each product's address and is written as both sku and mpn in the page's schema.org data. It is the shop's own code, not a manufacturer's part number: `get_product` gives it as `sku` and leaves `mpn` empty. The brand is "Diğer" on the pages checked, so no manufacturer.

## Shipping

Free shipping from 2,000 TL, as the home page says (checked 2026-11-10). Ships from Turkey within Turkey. Deliveries abroad: not known.
