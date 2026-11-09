# Pil Dünyası

Turkish shop for batteries, cells, accumulators and BMS boards, <https://www.pildunyasi.net>. Id: `pildunyasi`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read (24 products).

## Prices and stock

- Prices are in TL, written in English number format ("1,249.52 TL": comma for thousands, dot for decimals; set with `numberFormat: "en"`). **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- A card's cart button says whether it is in stock: `stock: 0` when it is disabled. No count.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data.

## Shipping

Free shipping from 2,000 TL, as the home page says (checked 2026-11-09). Ships from Turkey within Turkey. Deliveries abroad: not known.
