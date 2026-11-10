# RobotDepom

Turkish shop for Arduino, robotics parts, sensors, 3D printers and drone parts, <https://www.robotdepom.com>. Id: `robotdepom`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and price. It reads every result page of a search (24 products each), spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Every result page is read, newest first, by following the pager's link to the next page (`&sayfa=2` and on; Akımla writes `&pageing=2`), so a broad word costs one request per page: on 2026-11-10 "sensör" was 41 pages on Voltaj and "pil" 72 on Pil Paketi, about a minute or more at 1.5 s a page. The shop has no relevance order, and its best-seller order is no closer to the query. The catalogue had 63 products then.

The shop draws its cards with its own template (`product-card`, not the platform's `card-product`), each followed by its own style sheet; the adapter reads both kinds.

## Prices and stock

- Prices are in TL with VAT. No product or search page says so, but the cart does (checked by hand, 2026-11-10). The price without VAT is worked out at Turkey's standard rate (`vat.source: "standard-rate"`).
- On 2026-11-09 every card's price was the product page's schema.org price (63 of 63), and no card had a price before a discount. Its style sheet names one (`old-price`), never seen on a card, so it is not read: a card showing two amounts gets a format-change warning instead of a wrong price.
- The cart button says whether it is in stock: "Sepete Ekle" is in stock, a disabled button is `stock: 0`, any other label says nothing. No count. All 63 products were in stock then, so no sold-out card has been seen.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data. Its `sku` is the shop's own code (`30X8SFDYQ9`), its `mpn` is empty, and a brand is given on some products (eSUN, Filamix).

## Shipping

Free shipping from 1,000 TL, as the home page says (checked 2026-11-09). One product page (of 63) also had a "Ücretsiz Kargo" badge of its own; it is not on the card and not read. Ships from Turkey within Turkey. Deliveries abroad: not known.
