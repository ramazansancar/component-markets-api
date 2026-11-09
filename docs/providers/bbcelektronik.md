# BBC Elektronik

Turkish shop for electronic components (ICs, transistors, resistors, capacitors, relays), modules, soldering and measuring tools, <https://bbcelektronik.com>. Id: `bbcelektronik`. Runs on AKINSOFT E-Ticaret, read through the [AKINSOFT platform adapter](../../src/platforms/akinsoft/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `/arama/?src=<query>` (24 products), rendered on the server: each card's name, link, stated price, price label, stock code, brand, and its sold-out and free-shipping labels. A search with one match is redirected to that product's page (`bc547` → BC547B), which is read as the one result. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. The shop has no robots.txt (404). Checked 2026-11-10.

## Prices

- Prices are in TL with VAT: all 196 cards over twelve searches and every product page checked say "KDV Dahil"; product pages also state the rate, "KDV : %20" (`get_product`: `extra.vatRate`). The price without VAT is worked out at that rate.
- Each card states its price twice, in a meta element (`12.12`) and as shown (`12,12 TL`); the two must agree, or the card is reported as a format change.
- A card's price matched its product page on all 10 compared.
- No card had a price before a discount (none of 196).

## Stock

- A sold-out card says "TÜKENDİ" and hides its cart button: `stock: 0`, `extra.inStock: false`. Six such products checked said "TÜKENDİ" and OutOfStock on their pages too. Other cards are `extra.inStock: true`, and their pages said "Stokta Var" (10 of 10). No count.
- `get_product` gives the page's word in `extra.stockText`.

## Codes

`sku` is the shop's stock code (`BBC04251`), on every card. No manufacturer's part number is stated: `mpn` is empty (the part number is often in the name, "LM358"). The brand is "Diğer" or "OEM" on most products and is then no manufacturer; real brands (Bakon, Feray, Helishun, UNI-T) are kept.

## Shipping

Free shipping from 1,500 TL, as the home page says (checked 2026-11-10). The "Ücretsiz Kargo" label on a card (`extra.freeShipping`) was on exactly the products priced at 1,500 TL or more (63 of 63, none below, none unlabelled above), so it says no more than the threshold. Ships from Turkey within Turkey. Deliveries abroad: not known.
