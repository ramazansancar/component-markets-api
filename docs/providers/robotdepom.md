# RobotDepom

Turkish shop for Arduino, robotics parts, sensors, 3D printers and drone parts, <https://www.robotdepom.com>. Id: `robotdepom`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and price. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read (24 products; more are on `&sayfa=2` and on). The catalogue had 63 products then.

The shop draws its cards with its own template (`product-card`, not the platform's `card-product`), each followed by its own style sheet; the adapter reads both kinds.

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- On 2026-11-09 every card's price was the product page's schema.org price (63 of 63), and no card had a price before a discount. Its style sheet names one (`old-price`), never seen on a card, so it is not read: a card showing two amounts gets a format-change warning instead of a wrong price.
- The cart button says whether it is in stock: "Sepete Ekle" is in stock, a disabled button is `stock: 0`, any other label says nothing. No count. All 63 products were in stock then, so no sold-out card has been seen.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data. Its `sku` is the shop's own code (`30X8SFDYQ9`), its `mpn` is empty, and a brand is given on some products (eSUN, Filamix).

## Shipping

Free shipping from 1,000 TL, as the home page says (checked 2026-11-09). One product page (of 63) also had a "Ücretsiz Kargo" badge of its own; it is not on the card and not read. Ships from Turkey within Turkey. Deliveries abroad: not known.
