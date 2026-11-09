# Pil Paketi

Turkish shop for lithium-ion and LiFePO4 cells, BMS boards, chargers and battery-building materials, <https://www.pilpaketi.com>. Id: `pilpaketi`. Runs on Qukasoft, read through the [Qukasoft platform adapter](../../src/platforms/qukasoft/api.ts).

## Access

No API. The adapter reads the search result page, `/arama?k=<query>`, and takes each product card's name, link and prices. One page per user search, spaced at least 1.5 s apart and sent with this project's User-Agent. Checked 2026-11-09.

Only the first result page is read (24 products).

## Prices and stock

- Prices are in TL. **VAT is not known (verify):** no page says whether prices include it. So `priceBasis.vat` is `unknown`, `vat` is unknown, and `unitPriceExVat` and `unitPriceIncVat` are `null`. Do not compare `unitPrice` with other shops' prices as it stands.
- A discount keeps the price before it in `extra.listPrice`.
- Some products are priced per unit other than a piece (nickel strip per kilogram): the unit is in `extra.salesUnit`.
- A card's cart button says whether it is in stock: `stock: 0` when it is disabled. No count.
- `get_product` reads the product page: the first tab's description, and the page's schema.org data.

## Shipping

Free-shipping threshold: not stated on the home page. Ships from Turkey within Turkey. Deliveries abroad: not known.
