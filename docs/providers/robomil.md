# Robomil

Turkish shop for 3D printers, filament, resin, 3D scanners and printer parts, <https://www.robomil.com.tr>. Id: `robomil`. Runs on softtr, read through the [softtr platform adapter](../../src/platforms/softtr/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `index.php?pagename=search&q=<query>` (100 products; more on `&pages=2` and on: "filament" had 298, in three pages), and takes each product card's name, link, prices and badges. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. robots.txt allows everything. `robomil.com.tr` redirects to `www.robomil.com.tr`. Checked 2026-11-10.

## Prices

- Prices are in TL. **VAT is not known (verify):** neither the home page, nor the cards, nor the product pages checked say whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- Amounts are written the English way: "1,346.78 TL".
- A card's price matched its product page's schema.org price on all 7 products fetched (2026-11-10).
- Many cards show a price before a discount (92 of 255 over five searches, with a "%N" badge): `extra.listPrice`.

## Stock

- A sold-out card has a "Tükendi" badge and keeps its "Sepete Ekle" button: `stock: 0`, `extra.inStock: false`. All 3 sold-out cards checked were "OutOfStock" on their pages. 100 of 255 cards were sold out.
- Other cards are `extra.inStock: true`, no count. Product pages state no count.

## Codes

The product code ("Ürün Kodu", RM00835) ends each product's address and is written as both sku and mpn in the page's schema.org data. It is the shop's own code, not a manufacturer's part number: one filament has the same code in every colour (FMX0001). `get_product` gives it as `sku` and leaves `mpn` empty. The brand (Esun, Filamix, Creality) is the manufacturer's.

## Shipping

- Free shipping from 2,500 TL, as the home page says (checked 2026-11-10).
- Some products have an "Ücretsiz Kargo" badge: `extra.freeShipping`. It does not follow the threshold: on 2026-11-10 it was on 25 of 179 cards, all priced from 12,945.92 TL, while 47 cards above 2,500 TL had none.
- Ships from Turkey within Turkey. Deliveries abroad: not known.
