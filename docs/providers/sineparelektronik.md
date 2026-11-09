# Sinepar Elektronik

Turkish shop for electronic components, modules, sensors, development boards, cables and tools, <https://www.sineparelektronik.com>. Id: `sineparelektronik`. Its own storefront, read by [its own adapter](../../src/providers/sineparelektronik/api.ts).

## Access

No API. The adapter reads the first page of the search result page, `/arama-sonuclari?s=<query>` (24 products; more on `&sayfa=2` and on), rendered on the server: each card's name, link, price and price before a discount. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09. The sitemap listed 826 product addresses then.

The shop's search matches letters exactly: "direnc" finds nothing where "direnç" finds 35 pages. Search in Turkish spelling.

## Prices

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it, the sales contract included. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A card's price matched its product page on all 17 products compared.
- The price shown is rounded to the kuruş: the page's instalment table is asked for 116.905 where it shows 116,91 ₺.
- A discount's earlier price (`old-price`) is kept in `extra.listPrice`. One discounted product was listed on 2026-11-09, at 0,00 ₺.

## Stock

- Cards say nothing about stock: every card's button reads "Sepete Ekle" and leads to the sign-in page. `stock` is `null` and there is no `extra.inStock`.
- `get_product` gives the product page's word in `extra.stockText` and `extra.inStock` ("Stokta Var"). Of 80 sitemap products read, the 34 real pages said "Stokta Var"; the other 46 said "Stok Yok" on an empty page (no name, no code, 0,00 ₺), products no search returned.

## Codes

Cards carry no code: `sku` and `mpn` are empty in search. `get_product` reads the page's "Stok Kodu" into `sku` (`AA-A003`). Some codes are followed by a number in brackets ("AA-A003 (3)", 14 of 34 pages); the page does not say what it is, so the code as written is in `extra.stockCodeText` and the number is not read as a count. Some codes are the product's name ("1/2W Direnç 15K"). Most product pages have no description (76 of 80).

## Shipping

Free shipping from 2,000 TL, as the home page says (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
